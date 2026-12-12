import globalize from 'lib/globalize';

import { LEASE_MS } from './constants';
import type { OfflineResumeRecord } from './types';

// Local partial bytes only; never persist access tokens. Server expiry is authoritative.
let database: Promise<IDBDatabase> | null = null;
const TOMBSTONE_PREFIX = 'jellyfin-offline-released:';
const pagehideCleanups = new Map<string, () => void>();

interface OfflineResumeChunk {
    key: string;
    offset: number;
    bytes: Uint8Array;
}

interface OfflineResumeLease {
    key: string;
    owner: string;
    expiresAt: number;
}

function readTombstone(key: string): string | null {
    try {
        return localStorage.getItem(TOMBSTONE_PREFIX + key);
    } catch {
        return null;
    }
}

function writeTombstone(key: string, owner: string): void {
    try {
        localStorage.setItem(TOMBSTONE_PREFIX + key, owner);
    } catch {
        // Ignore storage errors (e.g. private browsing restrictions).
    }
}

function removeTombstone(key: string, expectedOwner?: string): void {
    try {
        const storageKey = TOMBSTONE_PREFIX + key;
        if (expectedOwner && localStorage.getItem(storageKey) !== expectedOwner) {
            return;
        }
        localStorage.removeItem(storageKey);
    } catch {
        // Ignore storage errors.
    }
}

function cleanupKey(key: string, owner: string): string {
    return `${key}:${owner}`;
}

function unregisterPagehide(key: string, owner: string): void {
    const id = cleanupKey(key, owner);
    const cleanup = pagehideCleanups.get(id);
    if (cleanup) {
        cleanup();
        pagehideCleanups.delete(id);
    }
}

function registerPagehide(key: string, owner: string): void {
    unregisterPagehide(key, owner);
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
        return;
    }
    const onPagehide = () => {
        writeTombstone(key, owner);
        void release(key, owner, { preserveTombstone: true }).catch(() => undefined);
    };
    window.addEventListener('pagehide', onPagehide, { once: true });
    pagehideCleanups.set(cleanupKey(key, owner), () => {
        window.removeEventListener('pagehide', onPagehide);
    });
}

function db(): Promise<IDBDatabase> {
    if (!database) {
        const opened = new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('jellyfin-offline-resume-v2', 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('records', { keyPath: 'key' });
                request.result.createObjectStore('chunks', { keyPath: ['key', 'offset'] });
                request.result.createObjectStore('leases', { keyPath: 'key' });
            };
            request.onsuccess = () => {
                const connection = request.result;
                connection.onversionchange = () => {
                    connection.close();
                    if (database === opened) database = null;
                };
                connection.onclose = () => {
                    if (database === opened) database = null;
                };
                resolve(connection);
            };
            request.onerror = () => {
                if (database === opened) database = null;
                reject(new Error('Browser storage is unavailable; resumable downloads need IndexedDB.'));
            };
            request.onblocked = () => {
                if (database === opened) database = null;
                reject(new Error('Close other Jellyfin tabs and retry browser storage.'));
            };
        });
        database = opened;
    }
    return database;
}

async function run<T = void>(
    stores: string[],
    mode: IDBTransactionMode,
    action: (tx: IDBTransaction, done: (value: T) => void, fail: (message: string) => void) => void
): Promise<T> {
    const connection = await db();
    return new Promise<T>((resolve, reject) => {
        const transaction = connection.transaction(stores, mode);
        let result!: T;
        let failure: Error | undefined;
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = transaction.onabort = () => reject(
            failure || new Error('Browser storage failed or its quota was reached. Your last saved partial download is retained.')
        );
        const fail = (message: string) => {
            failure = new Error(message);
            transaction.abort();
        };
        action(transaction, (value: T) => {
            result = value;
        }, fail);
    });
}

const range = (key: string) => IDBKeyRange.bound([key, 0], [key, Number.MAX_SAFE_INTEGER]);

export async function acquire(key: string, owner: string): Promise<boolean> {
    const acquired = await run<boolean>(['leases'], 'readwrite', (tx, done, fail) => {
        const store = tx.objectStore('leases');
        const request = store.get(key) as IDBRequest<OfflineResumeLease | undefined>;
        request.onsuccess = () => {
            const existing = request.result;
            const now = Date.now();
            if (existing && existing.owner !== owner && existing.expiresAt > now) {
                const tombstoneOwner = readTombstone(key);
                if (tombstoneOwner !== existing.owner) {
                    fail(globalize.translate('OfflineDownloadActiveInOtherTab'));
                    return;
                }
                removeTombstone(key, existing.owner);
            }
            store.put({ key, owner, expiresAt: now + LEASE_MS });
            done(true);
        };
    });
    removeTombstone(key);
    registerPagehide(key, owner);
    return acquired;
}

export async function renew(key: string, owner: string): Promise<boolean> {
    return run<boolean>(['leases'], 'readwrite', (tx, done, fail) => {
        const store = tx.objectStore('leases');
        const request = store.get(key) as IDBRequest<OfflineResumeLease | undefined>;
        request.onsuccess = () => {
            if (request.result?.owner !== owner) {
                fail(globalize.translate('OfflineDownloadActiveInOtherTab'));
                return;
            }
            store.put({ key, owner, expiresAt: Date.now() + LEASE_MS });
            done(true);
        };
    });
}

export async function release(
    key: string,
    owner: string,
    options: { preserveTombstone?: boolean } = {}
): Promise<void> {
    unregisterPagehide(key, owner);
    await run<void>(['leases'], 'readwrite', (tx) => {
        const store = tx.objectStore('leases');
        const request = store.get(key) as IDBRequest<OfflineResumeLease | undefined>;
        request.onsuccess = () => {
            if (request.result?.owner === owner) {
                store.delete(key);
            }
        };
    });
    if (!options.preserveTombstone) {
        removeTombstone(key, owner);
    }
}

export async function get(key: string): Promise<OfflineResumeRecord | undefined> {
    return run<OfflineResumeRecord | undefined>(['records'], 'readonly', (tx, done) => {
        const request = tx.objectStore('records').get(key) as IDBRequest<OfflineResumeRecord | undefined>;
        request.onsuccess = () => done(request.result);
    });
}

export async function put(record: OfflineResumeRecord, owner: string): Promise<boolean> {
    return run<boolean>(['records', 'leases'], 'readwrite', (tx, done, fail) => {
        const lease = tx.objectStore('leases').get(record.key) as IDBRequest<OfflineResumeLease | undefined>;
        lease.onsuccess = () => {
            if (lease.result?.owner !== owner) {
                fail(globalize.translate('OfflineDownloadActiveInOtherTab'));
                return;
            }
            tx.objectStore('records').put(record);
            done(true);
        };
    });
}

export async function append(record: OfflineResumeRecord, bytes: Uint8Array, owner: string): Promise<OfflineResumeRecord> {
    return run<OfflineResumeRecord>(['records', 'chunks', 'leases'], 'readwrite', (tx, done, fail) => {
        const lease = tx.objectStore('leases').get(record.key) as IDBRequest<OfflineResumeLease | undefined>;
        lease.onsuccess = () => {
            if (lease.result?.owner !== owner) {
                fail(globalize.translate('OfflineDownloadActiveInOtherTab'));
                return;
            }
            const request = tx.objectStore('records').get(record.key) as IDBRequest<OfflineResumeRecord | undefined>;
            request.onsuccess = () => {
                const current = request.result;
                if (current?.offset !== record.offset || current?.etag !== record.etag) {
                    fail('The partial download changed. Resume it from its current tab.');
                    return;
                }
                const next: OfflineResumeRecord = { ...current, offset: current.offset + bytes.byteLength };
                const chunk: OfflineResumeChunk = { key: record.key, offset: current.offset, bytes };
                tx.objectStore('chunks').put(chunk);
                tx.objectStore('records').put(next);
                done(next);
            };
        };
    });
}

export async function blob(record: OfflineResumeRecord): Promise<Blob> {
    return run<Blob>(['chunks'], 'readonly', (tx, done, fail) => {
        const request = tx.objectStore('chunks').getAll(range(record.key)) as IDBRequest<OfflineResumeChunk[]>;
        request.onsuccess = () => {
            let offset = 0;
            const buffers: BlobPart[] = [];
            for (const chunk of request.result) {
                if (chunk.offset !== offset) {
                    fail('The saved partial download has a gap; discard it before retrying.');
                    return;
                }
                offset += chunk.bytes.byteLength;
                buffers.push(chunk.bytes as unknown as BlobPart);
            }
            if (offset !== record.size) {
                fail('The saved download is incomplete.');
                return;
            }
            done(new Blob(buffers, { type: 'video/mp4' }));
        };
    });
}

export async function drop(key: string): Promise<void> {
    return run<void>(['records', 'chunks'], 'readwrite', (tx) => {
        tx.objectStore('records').delete(key);
        tx.objectStore('chunks').delete(range(key));
    });
}

export async function prune(): Promise<void> {
    const records = await run<OfflineResumeRecord[]>(['records'], 'readonly', (tx, done) => {
        const request = tx.objectStore('records').getAll() as IDBRequest<OfflineResumeRecord[]>;
        request.onsuccess = () => done(request.result);
    });
    for (const record of records) {
        if (record.expiresAt <= Date.now()) {
            await drop(record.key);
        }
    }
}
