import type { Api } from '@jellyfin/sdk';

import type {
    OfflineDownloadJob,
    OfflineDownloadOptions,
    OfflineQuality,
    OfflineTrackSelection
} from './types';
import { isOfflineQuality, validateGuid, validateTrackSelection } from './utils';

const offlineSupportCache = new Map<string, boolean>();

export function resetOfflineSupportCache(): void {
    offlineSupportCache.clear();
}

export async function isOfflineDownloadsSupported(api: Api, itemId: string): Promise<boolean> {
    const serverKey = api.basePath;
    const cached = offlineSupportCache.get(serverKey);
    if (cached !== undefined) {
        return cached;
    }

    let validItemId: string;
    try {
        validItemId = validateGuid(itemId);
    } catch {
        return false;
    }

    try {
        const response = await api.axiosInstance.get(
            api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloadOptions`),
            { validateStatus: () => true }
        );
        if (response.status === 404) {
            offlineSupportCache.set(serverKey, false);
            return false;
        }
        if (response.status >= 200 && response.status < 500) {
            offlineSupportCache.set(serverKey, true);
            return true;
        }
        return false;
    } catch {
        return false;
    }
}

export async function listOfflineDownloads(api: Api, itemId: string): Promise<OfflineDownloadJob[]> {
    const validItemId = validateGuid(itemId);
    const response = await api.axiosInstance.get<OfflineDownloadJob[]>(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads`)
    );
    return Array.isArray(response.data) ? response.data : [];
}

export async function getOfflineDownloadOptions(api: Api, itemId: string): Promise<OfflineDownloadOptions> {
    const validItemId = validateGuid(itemId);
    const response = await api.axiosInstance.get<OfflineDownloadOptions>(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloadOptions`)
    );
    return response.data || {};
}

export async function createOfflineDownload(
    api: Api,
    itemId: string,
    quality: OfflineQuality,
    selection: OfflineTrackSelection = {}
): Promise<OfflineDownloadJob> {
    const validItemId = validateGuid(itemId);
    if (!isOfflineQuality(quality)) {
        throw new Error('Invalid offline download quality.');
    }
    validateTrackSelection(selection);

    const params: Record<string, string | number> = {
        quality,
        subtitleMode: selection.subtitleMode || 'none'
    };
    if (selection.audioStreamIndex != null) {
        params.audioStreamIndex = selection.audioStreamIndex;
    }
    if (selection.subtitleStreamIndex != null) {
        params.subtitleStreamIndex = selection.subtitleStreamIndex;
    }

    const response = await api.axiosInstance.post<OfflineDownloadJob>(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads`),
        undefined,
        { params }
    );
    return response.data;
}

export async function prepareOfflineDownload(
    api: Api,
    itemId: string,
    jobId: string,
    signal?: AbortSignal
): Promise<void> {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    await api.axiosInstance.post(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads/${encodeURIComponent(validJobId)}/Prepare`),
        undefined,
        { signal }
    );
}

export async function getOfflineDownloadStatus(
    api: Api,
    itemId: string,
    jobId: string,
    signal?: AbortSignal
): Promise<OfflineDownloadJob> {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    const response = await api.axiosInstance.get<OfflineDownloadJob>(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads/${encodeURIComponent(validJobId)}`),
        { signal }
    );
    return response.data;
}

export async function discardOfflineDownload(api: Api, itemId: string, jobId: string): Promise<void> {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    const response = await api.axiosInstance.delete(
        api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads/${encodeURIComponent(validJobId)}`),
        { validateStatus: status => (status >= 200 && status < 300) || status === 404 }
    );
    if (response.status >= 400 && response.status !== 404) {
        throw new Error(`Could not discard temporary download (HTTP ${response.status}).`);
    }
}

export function getOfflineDownloadFileUrl(api: Api, itemId: string, jobId: string): string {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    const params: Record<string, string> | undefined = api.accessToken ?
        { ApiKey: api.accessToken } :
        undefined;
    return api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads/${encodeURIComponent(validJobId)}/File`, params);
}

/**
 * Browser streaming range downloads use `fetch` rather than `api.axiosInstance` because Axios buffers
 * full response payloads in browser environments instead of exposing a `ReadableStream` body.
 */
export async function fetchOfflineDownloadFileRange(
    api: Api,
    itemId: string,
    jobId: string,
    offset: number,
    etag: string,
    signal?: AbortSignal
): Promise<Response> {
    const validItemId = validateGuid(itemId);
    const validJobId = validateGuid(jobId);
    const url = api.getUri(`/Videos/${encodeURIComponent(validItemId)}/OfflineDownloads/${encodeURIComponent(validJobId)}/File`);
    const headers: Record<string, string> = {
        Authorization: api.authorizationHeader
    };
    if (offset > 0) {
        headers.Range = `bytes=${offset}-`;
        headers['If-Range'] = etag;
    }

    return fetch(url, {
        method: 'GET',
        headers,
        signal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error'
    });
}
