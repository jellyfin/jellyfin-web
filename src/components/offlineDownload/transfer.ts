import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import globalize from 'lib/globalize';
import shell from 'scripts/shell';

import {
    discardOfflineDownload,
    fetchOfflineDownloadFileRange,
    getOfflineDownloadFileUrl
} from './api';
import {
    LEASE_RENEW_MS,
    MAX_BUFFERED_BYTES,
    SAVE_PICKER_CHECKPOINT_BYTES
} from './constants';
import * as store from './store';
import type {
    OfflineDownloadJob,
    OfflineResumeRecord,
    PartialWritableStream,
    ResumableDownloadResult,
    SaveFileHandle,
    WindowWithSavePicker
} from './types';
import { isAbortError, makeOfflineFilename, validateGuid, validateTransferHeaders } from './utils';

export interface TransferProgress {
    bytesDownloaded: number;
    totalBytes: number;
}

export interface TransferReadyOptions {
    api: Api;
    item: BaseItemDto;
    job: OfflineDownloadJob;
    signal: AbortSignal;
    onProgress?: (progress: TransferProgress) => void;
    checkpointBytes?: number;
    requestSaveHandle?: (filename: string, existingHandle?: SaveFileHandle) => Promise<SaveFileHandle | null>;
}

interface ActiveTransferState {
    record: OfflineResumeRecord;
    offset: number;
    handle?: SaveFileHandle;
    writable?: PartialWritableStream;
    bytesSinceCheckpoint: number;
    writeFailed: boolean;
    ownershipLost: boolean;
}

function randomOwner(): string {
    const bytes = new Uint8Array(16);
    // eslint-disable-next-line compat/compat -- Resumable downloads require Web Crypto for collision-free tab lease IDs.
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

function isDirectSaveSupported(): boolean {
    const pickerWindow = window as WindowWithSavePicker;
    // eslint-disable-next-line compat/compat -- File System Access API requires checking window.isSecureContext.
    return Boolean(window.isSecureContext && typeof pickerWindow.showSaveFilePicker === 'function');
}

export function tryNativeShellDownload(api: Api, item: BaseItemDto, job: OfflineDownloadJob): boolean {
    const itemId = item.Id;
    if (!itemId) {
        return false;
    }
    const filename = job.Filename || makeOfflineFilename(item, job.Quality);
    const url = getOfflineDownloadFileUrl(api, itemId, job.Id);
    return shell.downloadFiles([{
        url,
        filename,
        item,
        itemId,
        serverId: item.ServerId || '',
        title: item.Name || filename
    }]);
}

function buildResumeKey(api: Api, jobId: string): string {
    return `${api.basePath}|${jobId}`;
}

function parseJobMetadata(job: OfflineDownloadJob): { size: number; etag: string; expiresAt: number } {
    const size = job.Size;
    const etag = job.ETag;
    const expiresAt = Date.parse(job.ExpiresAt);
    if (
        typeof size !== 'number'
        || !Number.isSafeInteger(size)
        || size <= 0
        || typeof etag !== 'string'
        || !/^"[a-f0-9]{64}"$/i.test(etag)
    ) {
        throw new Error('Invalid completed file metadata.');
    }
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        throw new Error('This temporary file expired. Discard it and prepare a new one.');
    }
    return { size, etag, expiresAt };
}

async function ensureWritePermission(handle: SaveFileHandle): Promise<boolean> {
    if (typeof handle.queryPermission === 'function') {
        const current = await handle.queryPermission({ mode: 'readwrite' });
        if (current === 'granted') {
            return true;
        }
    }
    const requested = await handle.requestPermission({ mode: 'readwrite' });
    return requested === 'granted';
}

async function defaultRequestSaveHandle(
    filename: string,
    existingHandle?: SaveFileHandle
): Promise<SaveFileHandle | null> {
    if (existingHandle && await ensureWritePermission(existingHandle)) {
        return existingHandle;
    }
    const pickerWindow = window as WindowWithSavePicker;
    if (!pickerWindow.showSaveFilePicker) {
        return null;
    }
    const accept: Record<string, string[]> = {};
    accept['video/mp4'] = ['.mp4'];
    try {
        return await pickerWindow.showSaveFilePicker({
            suggestedName: filename,
            types: [{ description: globalize.translate('OfflineDownloadMp4Video'), accept }]
        });
    } catch (error) {
        if (isAbortError(error)) {
            return null;
        }
        throw error;
    }
}

async function loadOrInitRecord(
    key: string,
    meta: { size: number; etag: string; expiresAt: number },
    directSave: boolean
): Promise<OfflineResumeRecord> {
    const existing = await store.get(key);
    if (existing && (existing.etag !== meta.etag || existing.size !== meta.size)) {
        throw new Error('The cached partial file no longer matches. Discard it before retrying.');
    }
    if (existing?.fileHandle && !directSave) {
        throw new Error('Resume this partial file in the same direct-to-disk capable browser, or discard and choose a smaller preset.');
    }
    if (!directSave && meta.size > MAX_BUFFERED_BYTES) {
        throw new Error(globalize.translate('OfflineDownloadTooLargeForBrowser'));
    }
    const record = existing || {
        key,
        etag: meta.etag,
        size: meta.size,
        offset: 0,
        expiresAt: meta.expiresAt
    };
    if (!Number.isSafeInteger(record.offset) || record.offset < 0 || record.offset > meta.size) {
        throw new Error('Invalid saved partial-download metadata. Discard it before retrying.');
    }
    return record;
}

async function openDirectSaveStream(
    record: OfflineResumeRecord,
    filename: string,
    etag: string,
    requestSaveHandle: (name: string, existing?: SaveFileHandle) => Promise<SaveFileHandle | null>
): Promise<{ handle: SaveFileHandle; writable: PartialWritableStream; resumeOffset: number; fileModified: number } | null> {
    const handle = await requestSaveHandle(filename, record.fileHandle);
    if (!handle) {
        return null;
    }
    const file = await handle.getFile();
    const diskOffset = file.size;
    const isSameHandle = Boolean(record.fileHandle && handle === record.fileHandle);
    const hasMatchingModified = record.fileModified !== undefined && file.lastModified === record.fileModified;
    const canResumeDiskFile = record.etag === etag && (isSameHandle || hasMatchingModified);
    const resumeOffset = canResumeDiskFile ? Math.min(record.offset, diskOffset) : 0;
    const writable = await handle.createWritable({ keepExistingData: resumeOffset > 0 });
    await writable.seek(resumeOffset);
    return {
        handle,
        writable,
        resumeOffset,
        fileModified: file.lastModified
    };
}

async function commitCheckpoint(
    state: ActiveTransferState,
    owner: string,
    reopen: boolean
): Promise<void> {
    if (!state.writable || !state.handle) {
        return;
    }
    const activeWritable = state.writable;
    state.writable = undefined;
    await store.renew(state.record.key, owner);
    await activeWritable.close();
    const file = await state.handle.getFile();
    state.record = {
        ...state.record,
        fileHandle: state.handle,
        offset: state.offset,
        fileModified: file.lastModified
    };
    await store.put(state.record, owner);
    state.bytesSinceCheckpoint = 0;

    if (reopen) {
        const reopened = await state.handle.createWritable({ keepExistingData: true });
        await reopened.seek(state.offset);
        state.writable = reopened;
    }
}

async function writeChunk(
    state: ActiveTransferState,
    chunk: Uint8Array,
    owner: string,
    checkpointBytes: number
): Promise<void> {
    if (state.writable) {
        try {
            await state.writable.write(chunk);
        } catch (writeError) {
            state.writeFailed = true;
            throw writeError;
        }
        state.offset += chunk.byteLength;
        state.bytesSinceCheckpoint += chunk.byteLength;
        if (state.bytesSinceCheckpoint >= checkpointBytes) {
            await commitCheckpoint(state, owner, true);
        }
        return;
    }

    state.record = await store.append(state.record, chunk, owner);
    state.offset += chunk.byteLength;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function streamRemainingBytes(
    options: TransferReadyOptions,
    state: ActiveTransferState,
    owner: string,
    size: number,
    etag: string
): Promise<void> {
    const itemId = validateGuid(options.item.Id || '');
    const checkpointBytes = options.checkpointBytes ?? SAVE_PICKER_CHECKPOINT_BYTES;
    const response = await fetchOfflineDownloadFileRange(
        options.api,
        itemId,
        options.job.Id,
        state.offset,
        etag,
        options.signal
    );
    validateTransferHeaders(response, options.job, state.offset);
    if (!response.body) {
        throw new Error('Streamed downloads are unavailable in this browser.');
    }

    const reader = response.body.getReader();
    try {
        while (true) {
            const part = await reader.read();
            if (part.done) {
                break;
            }
            if (state.ownershipLost) {
                throw new Error(globalize.translate('OfflineDownloadActiveInOtherTab'));
            }
            if (state.offset + part.value.byteLength > size) {
                state.writeFailed = true;
                throw new Error('The response exceeded its promised size. No excess bytes were saved.');
            }
            await writeChunk(state, part.value, owner, checkpointBytes);
            options.onProgress?.({ bytesDownloaded: state.offset, totalBytes: size });
        }
    } finally {
        await reader.cancel().catch(() => undefined);
    }
}

async function finalizeWritableOnInterrupt(state: ActiveTransferState, owner: string): Promise<void> {
    if (!state.writable) {
        return;
    }
    if (state.ownershipLost || state.writeFailed || state.bytesSinceCheckpoint <= 0 || !state.handle) {
        const activeWritable = state.writable;
        state.writable = undefined;
        await activeWritable.abort().catch(() => undefined);
        return;
    }
    try {
        await commitCheckpoint(state, owner, false);
    } catch {
        if (state.writable) {
            await state.writable.abort().catch(() => undefined);
            state.writable = undefined;
        }
    }
}

export async function transferReadyDownload(options: TransferReadyOptions): Promise<ResumableDownloadResult> {
    const itemId = validateGuid(options.item.Id || '');
    const jobId = validateGuid(options.job.Id);

    if (tryNativeShellDownload(options.api, options.item, options.job)) {
        return {
            status: 'completed',
            bytes: options.job.Size,
            nativeHandedOff: true
        };
    }

    if (typeof indexedDB === 'undefined' || !globalThis.crypto?.getRandomValues) {
        throw new Error('Resumable downloads need a current desktop browser with browser storage.');
    }

    await store.prune();
    const meta = parseJobMetadata(options.job);
    const filename = options.job.Filename || makeOfflineFilename(options.item, options.job.Quality);
    const key = buildResumeKey(options.api, jobId);
    const owner = randomOwner();
    await store.acquire(key, owner);

    const directSave = isDirectSaveSupported() || Boolean(options.requestSaveHandle);
    let record: OfflineResumeRecord;
    try {
        record = await loadOrInitRecord(key, meta, directSave);
    } catch (error) {
        await store.release(key, owner).catch(() => undefined);
        throw error;
    }
    const state: ActiveTransferState = {
        record,
        offset: record.offset,
        bytesSinceCheckpoint: 0,
        writeFailed: false,
        ownershipLost: false
    };

    const heartbeat = setInterval(() => {
        store.renew(key, owner).catch(() => {
            state.ownershipLost = true;
        });
    }, LEASE_RENEW_MS);

    try {
        if (directSave) {
            const opened = await openDirectSaveStream(
                state.record,
                filename,
                meta.etag,
                options.requestSaveHandle || defaultRequestSaveHandle
            );
            if (!opened) {
                return { status: 'paused', bytes: state.offset };
            }
            state.handle = opened.handle;
            state.writable = opened.writable;
            state.offset = opened.resumeOffset;
            state.record = {
                ...state.record,
                fileHandle: opened.handle,
                offset: opened.resumeOffset,
                fileModified: opened.fileModified
            };
        }

        await store.renew(key, owner);
        await store.put(state.record, owner);
        options.onProgress?.({ bytesDownloaded: state.offset, totalBytes: meta.size });

        if (state.offset < meta.size) {
            await streamRemainingBytes(options, state, owner, meta.size, meta.etag);
        }
        if (state.offset !== meta.size) {
            throw new Error('The connection ended early. Your last saved bytes are available to resume.');
        }

        await store.renew(key, owner);
        if (state.writable) {
            await state.writable.close();
            state.writable = undefined;
        } else {
            const fileBlob = await store.blob(state.record);
            triggerBlobDownload(fileBlob, filename);
        }

        await store.drop(key);
        await discardOfflineDownload(options.api, itemId, jobId).catch(() => undefined);
        return { status: 'completed', bytes: state.offset };
    } catch (error) {
        await finalizeWritableOnInterrupt(state, owner);
        if (isAbortError(error) && !state.ownershipLost) {
            return { status: 'paused', bytes: state.offset };
        }
        throw error;
    } finally {
        clearInterval(heartbeat);
        await store.release(key, owner).catch(() => undefined);
    }
}

export async function discardLocalAndServerDownload(api: Api, itemId: string, jobId: string): Promise<void> {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    const key = buildResumeKey(api, validJobId);
    await store.drop(key).catch(() => undefined);
    await discardOfflineDownload(api, validItemId, validJobId);
}
