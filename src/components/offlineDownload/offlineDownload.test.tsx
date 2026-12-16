/* eslint-disable compat/compat -- Unit tests run in modern Node/jsdom with AbortController. */
import type { Api } from '@jellyfin/sdk';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { showMock, downloadFilesMock, layoutManagerMock } = vi.hoisted(() => ({
    showMock: vi.fn(),
    downloadFilesMock: vi.fn(),
    layoutManagerMock: { tv: false }
}));

vi.mock('components/actionSheet/actionSheet', () => ({
    default: {
        show: showMock
    }
}));

vi.mock('scripts/shell', () => ({
    default: {
        downloadFiles: downloadFilesMock
    }
}));

vi.mock('components/layoutManager', () => ({
    default: layoutManagerMock
}));

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) => (args.length ? `${key}:${args.join(',')}` : key)
    }
}));

vi.mock('utils/reactUtils', () => ({
    renderComponent: vi.fn()
}));

import {
    createOfflineDownload,
    discardOfflineDownload,
    getOfflineDownloadFileUrl,
    getOfflineDownloadOptions,
    getOfflineDownloadStatus,
    isOfflineDownloadsSupported,
    listOfflineDownloads,
    prepareOfflineDownload,
    resetOfflineSupportCache
} from './api';
import { MAX_BUFFERED_BYTES } from './constants';
import { chooseOfflineTracks, showActionSheetOrCancel, showOfflineDownload } from './index';
import { OfflineDownloadDialog } from './OfflineDownloadDialog';
import * as store from './store';
import { discardLocalAndServerDownload, transferReadyDownload, tryNativeShellDownload } from './transfer';
import type { OfflineDownloadJob, PartialWritableStream, SaveFileHandle } from './types';
import { formatBytesMb, isAbortError, makeOfflineFilename, validateGuid, validateTransferHeaders } from './utils';

const ITEM_ID = '0123456789abcdef0123456789abcdef';
const JOB_ID = 'abcdef0123456789abcdef0123456789';
const VALID_ETAG = '"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"';

interface MockApiBundle {
    api: Api;
    getMock: ReturnType<typeof vi.fn>;
    postMock: ReturnType<typeof vi.fn>;
    deleteMock: ReturnType<typeof vi.fn>;
}

function createMockApi(basePath = 'https://example.test'): MockApiBundle {
    const getMock = vi.fn();
    const postMock = vi.fn();
    const deleteMock = vi.fn();

    const api = {
        basePath,
        accessToken: 'sdk-token-123',
        authorizationHeader: 'MediaBrowser Token="sdk-token-123"',
        axiosInstance: {
            get: getMock,
            post: postMock,
            delete: deleteMock
        },
        getUri: (url: string, params?: Record<string, string>) => {
            const normalized = url.startsWith('/') ? url : `/${url}`;
            if (!params) {
                return `${basePath}${normalized}`;
            }
            const qs = new URLSearchParams(params).toString();
            return qs ? `${basePath}${normalized}?${qs}` : `${basePath}${normalized}`;
        }
    } as unknown as Api;

    return { api, getMock, postMock, deleteMock };
}

function createItem(overrides: Partial<BaseItemDto> = {}): BaseItemDto {
    return {
        Id: ITEM_ID,
        Name: 'Sample Movie',
        ServerId: 'server-1',
        ...overrides
    };
}

function createJob(overrides: Partial<OfflineDownloadJob> = {}): OfflineDownloadJob {
    return {
        Id: JOB_ID,
        Quality: '720p',
        SubtitleMode: 'none',
        Status: 'Ready',
        Size: 16,
        ETag: VALID_ETAG,
        ExpiresAt: new Date(Date.now() + 600_000).toISOString(),
        ...overrides
    };
}

function createStreamResponse(
    chunks: Uint8Array[],
    options: { status?: number; headers?: Record<string, string> } = {}
): Response {
    const status = options.status ?? 200;
    const headerMap = new Map<string, string>();
    for (const [ k, v ] of Object.entries(options.headers ?? {})) {
        headerMap.set(k.toLowerCase(), v);
    }
    let idx = 0;
    const reader = {
        read: vi.fn(async () => {
            if (idx < chunks.length) {
                const value = chunks[idx];
                idx += 1;
                return { done: false, value };
            }
            return { done: true, value: undefined };
        }),
        cancel: vi.fn(async () => undefined)
    };
    return {
        status,
        ok: status >= 200 && status < 300,
        headers: {
            get: (name: string) => headerMap.get(name.toLowerCase()) ?? null
        },
        body: {
            getReader: () => reader
        }
    } as unknown as Response;
}

function createInMemoryIndexedDB() {
    const records = new Map<string, unknown>();
    const chunks = new Map<string, { key: string; offset: number; bytes: Uint8Array }>();
    const leases = new Map<string, unknown>();

    const keyToString = (key: unknown) => Array.isArray(key) ? `${key[0]}:${key[1]}` : String(key);

    const makeRequest = <T, >(executor: () => T) => {
        const req: Record<string, unknown> = {
            result: undefined,
            onsuccess: null,
            onerror: null
        };
        void Promise.resolve().then(() => {
            req.result = executor();
            (req.onsuccess as (() => void) | null)?.();
        });
        return req;
    };

    const getStoreMap = (name: string) => {
        if (name === 'records') return records;
        if (name === 'leases') return leases;
        return chunks;
    };

    const listChunksByKey = (targetKey: string) => Array.from(chunks.values())
        .filter(entry => entry.key === targetKey)
        .sort((a, b) => a.offset - b.offset);

    const deleteChunksByKey = (targetKey: string) => {
        for (const [ ck, entry ] of chunks.entries()) {
            if (entry.key === targetKey) {
                chunks.delete(ck);
            }
        }
    };

    const createObjectStore = (storeName: string) => {
        const map = getStoreMap(storeName);
        return {
            get: (k: unknown) => makeRequest(() => map.get(keyToString(k))),
            getAll: (rangeArg?: { lower?: [string, number]; upper?: [string, number] }) => makeRequest(() => {
                if (storeName === 'chunks' && rangeArg?.lower) {
                    return listChunksByKey(rangeArg.lower[0]);
                }
                return Array.from(map.values());
            }),
            put: (value: Record<string, unknown>) => {
                if (storeName === 'chunks') {
                    chunks.set(`${String(value.key)}:${String(value.offset)}`, value as { key: string; offset: number; bytes: Uint8Array });
                } else {
                    map.set(String(value.key), value);
                }
            },
            delete: (k: unknown) => {
                if (storeName === 'chunks' && typeof k === 'object' && k !== null && 'lower' in k) {
                    deleteChunksByKey((k as { lower: [string, number] }).lower[0]);
                } else {
                    map.delete(keyToString(k));
                }
            }
        };
    };

    const fakeDb = {
        onversionchange: null as (() => void) | null,
        onclose: null as (() => void) | null,
        close: vi.fn(),
        transaction: vi.fn(() => {
            let aborted = false;
            const tx: Record<string, unknown> = {
                oncomplete: null,
                onerror: null,
                onabort: null,
                abort: vi.fn(() => {
                    aborted = true;
                    void Promise.resolve().then(() => {
                        (tx.onabort as (() => void) | null)?.();
                    });
                }),
                objectStore: createObjectStore
            };
            void Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => {
                if (!aborted) {
                    (tx.oncomplete as (() => void) | null)?.();
                }
            });
            return tx;
        })
    };

    const open = vi.fn(() => {
        const req: Record<string, unknown> = {
            result: fakeDb,
            onupgradeneeded: null,
            onsuccess: null,
            onerror: null,
            onblocked: null
        };
        void Promise.resolve().then(() => {
            (req.onsuccess as (() => void) | null)?.();
        });
        return req;
    });

    vi.stubGlobal('IDBKeyRange', {
        bound: (lower: unknown, upper: unknown) => ({ lower, upper })
    });
    vi.stubGlobal('indexedDB', { open });

    return { records, chunks, leases, fakeDb, open };
}

function createFakeFileHandle(initialBytes: Uint8Array = new Uint8Array(0)) {
    let committed = new Uint8Array(initialBytes);
    let lastModified = 1000;
    const closeCalls: number[] = [];

    const handle: SaveFileHandle = {
        queryPermission: vi.fn(async () => 'granted' as PermissionState),
        requestPermission: vi.fn(async () => 'granted' as PermissionState),
        getFile: vi.fn(async () => ({
            size: committed.byteLength,
            lastModified
        } as unknown as File)),
        createWritable: vi.fn(async (opts?: { keepExistingData?: boolean }): Promise<PartialWritableStream> => {
            let buffer = opts?.keepExistingData ? Array.from(committed) : [];
            let cursor = 0;
            return {
                seek: vi.fn(async (pos: number) => {
                    cursor = pos;
                }),
                write: vi.fn(async (data: Uint8Array) => {
                    for (let i = 0; i < data.byteLength; i += 1) {
                        buffer[cursor + i] = data[i];
                    }
                    cursor += data.byteLength;
                }),
                close: vi.fn(async () => {
                    committed = new Uint8Array(buffer);
                    lastModified += 1;
                    closeCalls.push(committed.byteLength);
                }),
                abort: vi.fn(async () => {
                    buffer = [];
                })
            };
        })
    };

    return {
        handle,
        getCommitted: () => committed,
        closeCalls
    };
}

describe('offlineDownload module', () => {
    let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

    beforeEach(() => {
        Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
        showMock.mockReset();
        downloadFilesMock.mockReset();
        downloadFilesMock.mockReturnValue(false);
        layoutManagerMock.tv = false;
        resetOfflineSupportCache();

        const storageMap = new Map<string, string>();
        vi.stubGlobal('localStorage', {
            getItem: (key: string) => storageMap.get(key) ?? null,
            setItem: (key: string, value: string) => {
                storageMap.set(key, String(value));
            },
            removeItem: (key: string) => {
                storageMap.delete(key);
            },
            clear: () => {
                storageMap.clear();
            }
        });

        fetchMock = vi.fn<typeof fetch>();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('utils', () => {
        it('validates GUIDs cleanly without URL builder abuse', () => {
            expect(validateGuid(ITEM_ID)).toBe(ITEM_ID);
            expect(validateGuid('01234567-89ab-cdef-0123-456789abcdef')).toBe('01234567-89ab-cdef-0123-456789abcdef');
            expect(() => validateGuid('not-a-guid')).toThrow('Invalid offline download identifier.');
        });

        it('sanitizes filenames and formats megabytes', () => {
            expect(makeOfflineFilename({ Name: 'Movie: Part 1 / 2? . ' }, '1080p')).toBe('Movie_ Part 1 _ 2_ - 1080p.mp4');
            expect(makeOfflineFilename({ Name: '' }, '540p')).toBe('video - 540p.mp4');
            expect(makeOfflineFilename({ Name: '...' }, '720p')).toBe('video - 720p.mp4');
            expect(formatBytesMb(5 * 1024 * 1024)).toBe('5.0');
            expect(isAbortError(new DOMException('Aborted', 'AbortError'))).toBe(true);
            expect(isAbortError(new Error('Other'))).toBe(false);
        });

        it('validates full (200) and ranged (206) transfer headers', () => {
            const fullResponse = createStreamResponse([], {
                status: 200,
                headers: {
                    ETag: VALID_ETAG,
                    'Content-Length': '1000',
                    'Content-Type': 'video/mp4'
                }
            });
            expect(() => validateTransferHeaders(fullResponse, { Size: 1000, ETag: VALID_ETAG }, 0)).not.toThrow();

            const rangeResponse = createStreamResponse([], {
                status: 206,
                headers: {
                    ETag: VALID_ETAG,
                    'Content-Length': '600',
                    'Content-Type': 'video/mp4; codecs="avc1"',
                    'Content-Range': 'bytes 400-999/1000'
                }
            });
            expect(() => validateTransferHeaders(rangeResponse, { Size: 1000, ETag: VALID_ETAG }, 400)).not.toThrow();

            expect(() => validateTransferHeaders(createStreamResponse([], {
                status: 200,
                headers: { ETag: '"wrong"', 'Content-Length': '1000', 'Content-Type': 'video/mp4' }
            }), { Size: 1000, ETag: VALID_ETAG }, 0)).toThrow('file identity changed');

            expect(() => validateTransferHeaders(createStreamResponse([], {
                status: 206,
                headers: {
                    ETag: VALID_ETAG,
                    'Content-Length': '600',
                    'Content-Type': 'video/mp4',
                    'Content-Range': 'bytes 0-599/1000'
                }
            }), { Size: 1000, ETag: VALID_ETAG }, 400)).toThrow('exact requested byte range');
        });
    });

    describe('api (SDK Api & server capability detection)', () => {
        it('caches false on HTTP 404, caches true on HTTP 200, and does not poison cache on network error', async () => {
            const serverA = createMockApi('https://server-a.test');
            serverA.getMock.mockResolvedValueOnce({ status: 404 });
            await expect(isOfflineDownloadsSupported(serverA.api, ITEM_ID)).resolves.toBe(false);
            await expect(isOfflineDownloadsSupported(serverA.api, ITEM_ID)).resolves.toBe(false);
            expect(serverA.getMock).toHaveBeenCalledTimes(1);
            expect(serverA.getMock).toHaveBeenCalledWith(
                `https://server-a.test/Videos/${ITEM_ID}/OfflineDownloadOptions`,
                { validateStatus: expect.any(Function) }
            );

            const serverB = createMockApi('https://server-b.test/jellyfin');
            serverB.getMock.mockRejectedValueOnce(new Error('Network down'));
            await expect(isOfflineDownloadsSupported(serverB.api, ITEM_ID)).resolves.toBe(false);

            serverB.getMock.mockResolvedValueOnce({ status: 200 });
            await expect(isOfflineDownloadsSupported(serverB.api, ITEM_ID)).resolves.toBe(true);
            await expect(isOfflineDownloadsSupported(serverB.api, ITEM_ID)).resolves.toBe(true);
            expect(serverB.getMock).toHaveBeenCalledTimes(2);
            expect(serverB.getMock).toHaveBeenLastCalledWith(
                `https://server-b.test/jellyfin/Videos/${ITEM_ID}/OfflineDownloadOptions`,
                { validateStatus: expect.any(Function) }
            );
        });

        it('uses SDK axiosInstance and getUri for all endpoints', async () => {
            const { api, getMock, postMock, deleteMock } = createMockApi('https://example.test/subpath');
            getMock.mockResolvedValueOnce({ data: [] });
            await expect(listOfflineDownloads(api, ITEM_ID)).resolves.toEqual([]);
            expect(getMock).toHaveBeenNthCalledWith(
                1,
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads`
            );

            getMock.mockResolvedValueOnce({ data: { AudioTracks: [], SubtitleTracks: [] } });
            await expect(getOfflineDownloadOptions(api, ITEM_ID)).resolves.toEqual({ AudioTracks: [], SubtitleTracks: [] });
            expect(getMock).toHaveBeenNthCalledWith(
                2,
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloadOptions`
            );

            const job = createJob({ Status: 'Queued' });
            postMock.mockResolvedValueOnce({ data: job });
            await expect(createOfflineDownload(api, ITEM_ID, '720p', {
                audioStreamIndex: 1,
                subtitleStreamIndex: 2,
                subtitleMode: 'embed'
            })).resolves.toEqual(job);
            expect(postMock).toHaveBeenNthCalledWith(
                1,
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads`,
                undefined,
                {
                    params: {
                        quality: '720p',
                        subtitleMode: 'embed',
                        audioStreamIndex: 1,
                        subtitleStreamIndex: 2
                    }
                }
            );

            postMock.mockResolvedValueOnce({ status: 200 });
            await prepareOfflineDownload(api, ITEM_ID, JOB_ID);
            expect(postMock).toHaveBeenNthCalledWith(
                2,
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/Prepare`,
                undefined,
                { signal: undefined }
            );

            getMock.mockResolvedValueOnce({ data: job });
            await expect(getOfflineDownloadStatus(api, ITEM_ID, JOB_ID)).resolves.toEqual(job);
            expect(getMock).toHaveBeenNthCalledWith(
                3,
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}`,
                { signal: undefined }
            );

            deleteMock.mockResolvedValueOnce({ status: 204 });
            await discardOfflineDownload(api, ITEM_ID, JOB_ID);
            expect(deleteMock).toHaveBeenCalledWith(
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}`,
                { validateStatus: expect.any(Function) }
            );

            expect(getOfflineDownloadFileUrl(api, ITEM_ID, JOB_ID)).toBe(
                `https://example.test/subpath/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/File?ApiKey=sdk-token-123`
            );
        });
    });

    describe('store (leases, pagehide tombstone, chunks, poisoned-promise recovery)', () => {
        it('preserves synchronous pagehide tombstone when IDB delete is aborted on tab unload (Issue #1)', async () => {
            const idb = createInMemoryIndexedDB();
            const key = 'https://example.test|job-1';

            await expect(store.acquire(key, 'tab-1')).resolves.toBe(true);
            await expect(store.acquire(key, 'tab-2')).rejects.toThrow('OfflineDownloadActiveInOtherTab');

            // Simulate browser aborting IDB transactions during page teardown so release() cannot complete IDB delete.
            const originalTransaction = idb.fakeDb.transaction;
            idb.fakeDb.transaction = vi.fn(() => {
                throw new Error('Transaction aborted on page unload');
            });

            window.dispatchEvent(new Event('pagehide'));

            // Synchronously after pagehide, tombstone must STILL exist in localStorage.
            expect(localStorage.getItem(`jellyfin-offline-released:${key}`)).toBe('tab-1');

            // Restore IDB for the newly reloaded tab; stale lease is still in IDB, yet acquire succeeds via tombstone.
            idb.fakeDb.transaction = originalTransaction;
            expect(idb.leases.has(key)).toBe(true);
            await expect(store.acquire(key, 'tab-2')).resolves.toBe(true);
            await store.release(key, 'tab-2');
            idb.fakeDb.onclose?.();
        });

        it('appends chunks, builds blob, drops, and prunes expired records', async () => {
            const idb = createInMemoryIndexedDB();
            const key = 'https://example.test|job-2';
            const owner = 'owner-1';

            await store.acquire(key, owner);
            const record = {
                key,
                etag: VALID_ETAG,
                size: 8,
                offset: 0,
                expiresAt: Date.now() + 60_000
            };
            await store.put(record, owner);
            const after1 = await store.append(record, new Uint8Array([ 1, 2, 3, 4 ]), owner);
            const after2 = await store.append(after1, new Uint8Array([ 5, 6, 7, 8 ]), owner);
            expect(after2.offset).toBe(8);

            const assembled = await store.blob(after2);
            expect(assembled.size).toBe(8);

            await store.drop(key);
            await expect(store.get(key)).resolves.toBeUndefined();

            // Put an expired record and verify prune removes it.
            await store.put({ ...record, key: 'expired-key', expiresAt: Date.now() - 1000 }, owner).catch(() => undefined);
            idb.records.set('expired-key', { ...record, key: 'expired-key', expiresAt: Date.now() - 1000 });
            await store.prune();
            await expect(store.get('expired-key')).resolves.toBeUndefined();

            await store.release(key, owner);
            idb.fakeDb.onclose?.();
        });

        it('recovers from poisoned DB open promise', async () => {
            let attempt = 0;
            const fakeDb = {
                onversionchange: null as (() => void) | null,
                onclose: null as (() => void) | null,
                close: vi.fn(),
                transaction: vi.fn(() => {
                    const tx: Record<string, unknown> = {
                        oncomplete: null,
                        onerror: null,
                        onabort: null,
                        abort: vi.fn(),
                        objectStore: () => ({
                            get: () => {
                                const req: Record<string, unknown> = { result: undefined, onsuccess: null };
                                void Promise.resolve().then(() => {
                                    (req.onsuccess as (() => void) | null)?.();
                                    (tx.oncomplete as (() => void) | null)?.();
                                });
                                return req;
                            }
                        })
                    };
                    return tx;
                })
            };

            vi.stubGlobal('indexedDB', {
                open: vi.fn(() => {
                    attempt += 1;
                    const req: Record<string, unknown> = {
                        result: fakeDb,
                        onupgradeneeded: null,
                        onsuccess: null,
                        onerror: null,
                        onblocked: null
                    };
                    void Promise.resolve().then(() => {
                        if (attempt === 1) {
                            (req.onerror as (() => void) | null)?.();
                        } else {
                            (req.onsuccess as (() => void) | null)?.();
                        }
                    });
                    return req;
                })
            });

            await expect(store.get('test-key')).rejects.toThrow('Browser storage is unavailable');
            await expect(store.get('test-key')).resolves.toBeUndefined();
            expect(attempt).toBe(2);

            fakeDb.onclose?.();
            await expect(store.get('test-key')).resolves.toBeUndefined();
            expect(attempt).toBe(3);
            fakeDb.onclose?.();
        });
    });

    describe('transfer (native shell, Chromium save-picker checkpoints, IDB fallback)', () => {
        it('delegates to shell.downloadFiles on native apps and skips browser download (Issue #7)', async () => {
            const { api } = createMockApi();
            const item = createItem();
            const job = createJob({ Filename: 'Sample Movie - 720p.mp4' });
            downloadFilesMock.mockReturnValueOnce(true);

            expect(tryNativeShellDownload(api, item, job)).toBe(true);
            expect(downloadFilesMock).toHaveBeenCalledWith([
                expect.objectContaining({
                    url: `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/File?ApiKey=sdk-token-123`,
                    filename: 'Sample Movie - 720p.mp4',
                    itemId: ITEM_ID,
                    serverId: 'server-1'
                })
            ]);

            downloadFilesMock.mockReturnValueOnce(true);
            const controller = new AbortController();
            const result = await transferReadyDownload({
                api,
                item,
                job,
                signal: controller.signal
            });
            expect(result).toEqual({
                status: 'completed',
                bytes: 16,
                nativeHandedOff: true
            });
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('commits periodic checkpoints in showSaveFilePicker and resumes from disk offset after reload (Issue #2)', async () => {
            const idb = createInMemoryIndexedDB();
            const { api, deleteMock } = createMockApi();
            deleteMock.mockResolvedValue({ status: 204 });
            const item = createItem();
            const job = createJob({ Size: 16 });
            const fakeFile = createFakeFileHandle();

            // First transfer writes 8 bytes (hits checkpointBytes=8 -> closes writable & persists offset=8), then aborts.
            const firstController = new AbortController();
            let firstReadCount = 0;
            const firstReader = {
                read: vi.fn(async () => {
                    firstReadCount += 1;
                    if (firstReadCount === 1) {
                        return { done: false, value: new Uint8Array([ 1, 2, 3, 4, 5, 6, 7, 8 ]) };
                    }
                    firstController.abort();
                    throw new DOMException('Paused', 'AbortError');
                }),
                cancel: vi.fn(async () => undefined)
            };
            fetchMock.mockResolvedValueOnce({
                status: 200,
                ok: true,
                headers: {
                    get: (name: string) => ({
                        etag: VALID_ETAG,
                        'content-length': '16',
                        'content-type': 'video/mp4'
                    }[name.toLowerCase()] ?? null)
                },
                body: { getReader: () => firstReader }
            } as unknown as Response);

            const firstResult = await transferReadyDownload({
                api,
                item,
                job,
                signal: firstController.signal,
                checkpointBytes: 8,
                requestSaveHandle: async () => fakeFile.handle
            });

            expect(firstResult).toEqual({ status: 'paused', bytes: 8 });
            expect(fakeFile.closeCalls).toContain(8);
            expect(fakeFile.getCommitted().byteLength).toBe(8);

            // Second transfer resumes from offset 8 with Range: bytes=8- and If-Range.
            fetchMock.mockResolvedValueOnce(createStreamResponse(
                [ new Uint8Array([ 9, 10, 11, 12, 13, 14, 15, 16 ]) ],
                {
                    status: 206,
                    headers: {
                        ETag: VALID_ETAG,
                        'Content-Length': '8',
                        'Content-Type': 'video/mp4',
                        'Content-Range': 'bytes 8-15/16'
                    }
                }
            ));

            const secondController = new AbortController();
            const secondResult = await transferReadyDownload({
                api,
                item,
                job,
                signal: secondController.signal,
                checkpointBytes: 8,
                requestSaveHandle: async (_filename, existing) => existing || fakeFile.handle
            });

            expect(secondResult).toEqual({ status: 'completed', bytes: 16 });
            expect(fetchMock).toHaveBeenLastCalledWith(
                `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/File`,
                expect.objectContaining({
                    headers: expect.objectContaining({
                        Range: 'bytes=8-',
                        'If-Range': VALID_ETAG
                    })
                })
            );
            expect(Array.from(fakeFile.getCommitted())).toEqual([ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16 ]);
            idb.fakeDb.onclose?.();
        });

        it('does not append to an unrelated non-empty file when user picks a different file on resume', async () => {
            const idb = createInMemoryIndexedDB();
            const { api, deleteMock } = createMockApi();
            deleteMock.mockResolvedValue({ status: 204 });
            const item = createItem();
            const job = createJob({ Size: 8 });

            // Seed an existing partial record with offset 4 and a different handle + lastModified.
            const key = `${api.basePath}|${JOB_ID}`;
            const oldHandle = createFakeFileHandle(new Uint8Array([ 1, 2, 3, 4 ]));
            idb.records.set(key, {
                key,
                etag: VALID_ETAG,
                size: 8,
                offset: 4,
                expiresAt: Date.now() + 60_000,
                fileHandle: oldHandle.handle,
                fileModified: 9999
            });

            // User picks a brand-new unrelated non-empty file (different handle, lastModified=1000 !== 9999).
            const unrelatedFile = createFakeFileHandle(new Uint8Array([ 99, 98, 97, 96, 95 ]));
            fetchMock.mockResolvedValueOnce(createStreamResponse(
                [ new Uint8Array([ 1, 2, 3, 4, 5, 6, 7, 8 ]) ],
                {
                    status: 200,
                    headers: {
                        ETag: VALID_ETAG,
                        'Content-Length': '8',
                        'Content-Type': 'video/mp4'
                    }
                }
            ));

            const result = await transferReadyDownload({
                api,
                item,
                job,
                signal: new AbortController().signal,
                requestSaveHandle: async () => unrelatedFile.handle
            });

            expect(result).toEqual({ status: 'completed', bytes: 8 });
            expect(fetchMock).toHaveBeenCalledWith(
                `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/File`,
                expect.objectContaining({
                    headers: expect.not.objectContaining({ Range: expect.any(String) })
                })
            );
            expect(Array.from(unrelatedFile.getCommitted())).toEqual([ 1, 2, 3, 4, 5, 6, 7, 8 ]);
            idb.fakeDb.onclose?.();
        });

        it('streams via IndexedDB fallback and enforces MAX_BUFFERED_BYTES', async () => {
            const idb = createInMemoryIndexedDB();
            const { api, deleteMock } = createMockApi();
            deleteMock.mockResolvedValue({ status: 204 });
            const item = createItem();

            // Oversized file rejected when showSaveFilePicker is unavailable.
            const hugeJob = createJob({ Size: MAX_BUFFERED_BYTES + 1 });
            await expect(transferReadyDownload({
                api,
                item,
                job: hugeJob,
                signal: new AbortController().signal
            })).rejects.toThrow('OfflineDownloadTooLargeForBrowser');

            // Normal IDB fallback completes and triggers blob download.
            const createObjectUrlMock = vi.fn(() => 'blob:test-mp4');
            const revokeObjectUrlMock = vi.fn();
            vi.stubGlobal('URL', {
                createObjectURL: createObjectUrlMock,
                revokeObjectURL: revokeObjectUrlMock
            });
            const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

            const smallJob = createJob({ Size: 6 });
            fetchMock.mockResolvedValueOnce(createStreamResponse(
                [ new Uint8Array([ 1, 2, 3 ]), new Uint8Array([ 4, 5, 6 ]) ],
                {
                    status: 200,
                    headers: {
                        ETag: VALID_ETAG,
                        'Content-Length': '6',
                        'Content-Type': 'video/mp4'
                    }
                }
            ));

            const result = await transferReadyDownload({
                api,
                item,
                job: smallJob,
                signal: new AbortController().signal
            });
            expect(result).toEqual({ status: 'completed', bytes: 6 });
            expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
            expect(clickSpy).toHaveBeenCalledTimes(1);

            await discardLocalAndServerDownload(api, ITEM_ID, JOB_ID);
            expect(deleteMock).toHaveBeenCalled();
            idb.fakeDb.onclose?.();
        });
    });

    describe('index & ActionSheet cancel handling (Issue #12)', () => {
        it('returns null on any ActionSheet rejection without message string matching', async () => {
            showMock.mockRejectedValueOnce(new Error('Any arbitrary close reason'));
            await expect(showActionSheetOrCancel({ title: 'Test', items: [] })).resolves.toBeNull();

            showMock.mockRejectedValueOnce('cancelled');
            await expect(showActionSheetOrCancel({ title: 'Test', items: [] })).resolves.toBeNull();
        });

        it('handles track selection and discarding failed jobs cleanly', async () => {
            const { api, getMock, deleteMock } = createMockApi();
            getMock.mockResolvedValueOnce({
                data: {
                    AudioTracks: [
                        { Index: 1, DisplayTitle: 'English' },
                        { Index: 2, DisplayTitle: 'French' }
                    ],
                    SubtitleTracks: [
                        { Index: 3, DisplayTitle: 'English CC', CanEmbed: true, CanBurn: true }
                    ]
                }
            });
            showMock.mockResolvedValueOnce('2').mockResolvedValueOnce('embed:3');

            await expect(chooseOfflineTracks(api, ITEM_ID)).resolves.toEqual({
                audioStreamIndex: 2,
                subtitleStreamIndex: 3,
                subtitleMode: 'embed'
            });

            getMock.mockResolvedValueOnce({
                data: [ createJob({ Status: 'Failed', Error: 'ffmpeg failed' }) ]
            });
            deleteMock.mockResolvedValueOnce({ status: 204 });
            showMock.mockResolvedValueOnce(`discard:${JOB_ID}`);

            await expect(showOfflineDownload(api, createItem())).resolves.toBeUndefined();
            expect(deleteMock).toHaveBeenCalledWith(
                `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}`,
                expect.any(Object)
            );
        });
    });

    describe('OfflineDownloadDialog (MUI, TanStack Query polling, TV navigation)', () => {
        it('polls status with TanStack Query, triggers Pause/Discard, and cycles focus with arrow keys in TV mode', async () => {
            layoutManagerMock.tv = true;
            const { api, getMock, postMock, deleteMock } = createMockApi();
            postMock.mockResolvedValue({ status: 200 });
            deleteMock.mockResolvedValue({ status: 204 });
            getMock.mockResolvedValue({
                data: createJob({ Status: 'Preparing', BytesProduced: 4 * 1024 * 1024 })
            });

            const queryClient = new QueryClient({
                defaultOptions: {
                    queries: { retry: false }
                }
            });
            const theme = createTheme();
            const onComplete = vi.fn();
            const onError = vi.fn();
            const onClose = vi.fn();
            const container = document.createElement('div');
            document.body.appendChild(container);
            const root = createRoot(container);

            await act(async () => {
                root.render(
                    <QueryClientProvider client={queryClient}>
                        <ThemeProvider theme={theme}>
                            <OfflineDownloadDialog
                                api={api}
                                item={createItem()}
                                initialJob={createJob({ Status: 'Queued' })}
                                onComplete={onComplete}
                                onError={onError}
                                onClose={onClose}
                            />
                        </ThemeProvider>
                    </QueryClientProvider>
                );
            });

            expect(document.body.textContent).toContain('OfflineDownloadTitle');
            expect(postMock).toHaveBeenCalledWith(
                `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}/Prepare`,
                undefined,
                expect.any(Object)
            );

            // Verify arrow-key navigation between Discard and Pause buttons in DialogActions.
            const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'));
            expect(buttons.length).toBe(2);
            await act(async () => {
                buttons[0].focus();
            });
            expect(document.activeElement).toBe(buttons[0]);

            await act(async () => {
                buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
            });
            expect(document.activeElement).toBe(buttons[1]);

            // Click Pause: dialog stays open showing paused status + ButtonClose until user clicks Close.
            await act(async () => {
                buttons[1].click();
            });
            expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ status: 'paused' }));
            expect(onClose).not.toHaveBeenCalled();
            expect(document.body.textContent).toContain('OfflineDownloadPaused');

            const closeButton = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
                .find(btn => btn.textContent?.includes('ButtonClose'));
            expect(closeButton).toBeDefined();

            await act(async () => {
                closeButton?.click();
            });
            expect(onClose).toHaveBeenCalledWith(expect.objectContaining({ status: 'paused' }));

            await act(async () => {
                root.unmount();
            });
            container.remove();
            queryClient.clear();
        });

        it('handles Discard button click by discarding local & server download', async () => {
            const idb = createInMemoryIndexedDB();
            const { api, getMock, postMock, deleteMock } = createMockApi();
            postMock.mockResolvedValue({ status: 200 });
            deleteMock.mockResolvedValue({ status: 204 });
            getMock.mockResolvedValue({ data: createJob({ Status: 'Preparing' }) });

            const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
            const theme = createTheme();
            const onComplete = vi.fn();
            const onError = vi.fn();
            const container = document.createElement('div');
            document.body.appendChild(container);
            const root = createRoot(container);

            await act(async () => {
                root.render(
                    <QueryClientProvider client={queryClient}>
                        <ThemeProvider theme={theme}>
                            <OfflineDownloadDialog
                                api={api}
                                item={createItem()}
                                initialJob={createJob({ Status: 'Preparing' })}
                                onComplete={onComplete}
                                onError={onError}
                            />
                        </ThemeProvider>
                    </QueryClientProvider>
                );
            });

            const discardBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'))
                .find(btn => btn.textContent?.includes('OfflineDownloadDiscard'));
            expect(discardBtn).toBeDefined();

            await act(async () => {
                discardBtn?.click();
                await Promise.resolve();
            });

            expect(deleteMock).toHaveBeenCalledWith(
                `https://example.test/Videos/${ITEM_ID}/OfflineDownloads/${JOB_ID}`,
                expect.any(Object)
            );
            expect(onComplete).toHaveBeenCalledWith({ status: 'discarded' });

            await act(async () => {
                root.unmount();
            });
            container.remove();
            queryClient.clear();
            idb.fakeDb.onclose?.();
        });
    });
});
/* eslint-enable compat/compat */
