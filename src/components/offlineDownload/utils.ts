import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';

import { OFFLINE_QUALITIES } from './constants';
import type { OfflineDownloadJob, OfflineQuality, OfflineTrackSelection } from './types';

const GUID_PATTERN = /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i;
const ETAG_PATTERN = /^"[a-f0-9]{64}"$/i;
const MP4_MIME_PATTERN = /^video\/mp4(?:;|$)/i;
const FORBIDDEN_FILENAME_CHARS = String.raw`<>:"/\|?*`;

export function isOfflineQuality(value: unknown): value is OfflineQuality {
    return typeof value === 'string' && (OFFLINE_QUALITIES as readonly string[]).includes(value);
}

export function validateGuid(value: string): string {
    if (typeof value !== 'string' || !GUID_PATTERN.test(value)) {
        throw new Error('Invalid offline download identifier.');
    }
    return value;
}

export function validateTrackSelection(selection: OfflineTrackSelection = {}): void {
    const indices = [selection.audioStreamIndex, selection.subtitleStreamIndex];
    for (const value of indices) {
        if (value != null && (!Number.isSafeInteger(value) || value < 0)) {
            throw new Error('Invalid track selection.');
        }
    }
    if (selection.subtitleMode != null && selection.subtitleMode !== 'none') {
        if ((selection.subtitleMode !== 'embed' && selection.subtitleMode !== 'burn') || selection.subtitleStreamIndex == null) {
            throw new Error('Invalid subtitle selection.');
        }
    } else if (selection.subtitleStreamIndex != null) {
        throw new Error('Choose a subtitle mode.');
    }
}

export function isAbortError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError';
}

export function makeOfflineFilename(item: Pick<BaseItemDto, 'Name'>, quality: OfflineQuality): string {
    if (!isOfflineQuality(quality)) {
        throw new Error('Unknown quality.');
    }
    let stem = Array.from(String(item.Name || 'video').slice(0, 120), (character) => {
        const code = character.codePointAt(0) ?? 0;
        return code < 32 || code === 127 || FORBIDDEN_FILENAME_CHARS.includes(character) ? '_' : character;
    }).join('');
    while (stem.endsWith('.') || stem.endsWith(' ')) {
        stem = stem.slice(0, -1);
    }
    return `${stem || 'video'} - ${quality}.mp4`;
}

export function formatBytesMb(bytes: number): string {
    const safeBytes = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
    return (safeBytes / (1024 * 1024)).toFixed(1);
}

function validateJobIdentity(job: Pick<OfflineDownloadJob, 'Size' | 'ETag'>): { size: number; etag: string } {
    const size = job.Size;
    const etag = job.ETag || '';
    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0 || !ETAG_PATTERN.test(etag)) {
        throw new Error('Invalid offline file identity.');
    }
    return { size, etag };
}

function validateResponseIdentity(response: Response, etag: string, offset: number): void {
    const expectedStatus = offset > 0 ? 206 : 200;
    const responseEtag = response.headers.get('ETag') ?? '';
    if (response.status !== expectedStatus || responseEtag !== etag) {
        throw new Error('The saved file identity changed; no new bytes were appended. Discard and restart.');
    }
}

function validateResponseRange(response: Response, size: number, offset: number): void {
    const expectedLength = size - offset;
    if (Number(response.headers.get('Content-Length')) !== expectedLength) {
        throw new Error('The server returned an unexpected file length.');
    }
    if (!MP4_MIME_PATTERN.test(response.headers.get('Content-Type') || '')) {
        throw new Error('The server did not return MP4 bytes.');
    }
    if (offset > 0 && response.headers.get('Content-Range') !== `bytes ${offset}-${size - 1}/${size}`) {
        throw new Error('The server did not return the exact requested byte range.');
    }
}

export function validateTransferHeaders(
    response: Response,
    job: Pick<OfflineDownloadJob, 'Size' | 'ETag'>,
    offset: number
): void {
    const { size, etag } = validateJobIdentity(job);
    validateResponseIdentity(response, etag, offset);
    validateResponseRange(response, size, offset);
}
