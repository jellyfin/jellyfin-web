import { useState } from 'react';

import { getServerApi, type ServerApi } from '@/apps/modern/features/session/utils/serverApi';

interface Resolution {
    /** The id that was requested when the server was resolved */
    requestedId?: string
    server?: ServerApi
    /** The id of the server the current page belongs to, which stays when a retry loses the server */
    pageServerId?: string
    /** Changes whenever the server is a different one, which gives it a page of its own */
    pageKey: number
}

const resolve = (requestedId: string | undefined, previous: Resolution | undefined, isRetry: boolean): Resolution => {
    const server = getServerApi(requestedId);
    if (!previous) return { requestedId, server, pageServerId: server?.serverId, pageKey: 0 };

    // A retry that can not find the server keeps the page, and one that finds a server for a page without
    // any adopts it. Otherwise a page belongs to the server it was started for
    const isDifferent = isRetry ?
        !!server && !!previous.pageServerId && server.serverId !== previous.pageServerId :
        server?.serverId !== previous.pageServerId;
    return {
        requestedId,
        server,
        pageServerId: isDifferent ? server?.serverId : previous.pageServerId ?? server?.serverId,
        pageKey: isDifferent ? previous.pageKey + 1 : previous.pageKey
    };
};

/**
 * Resolves the requested server. Servers are told apart by their resolved id: a missing id that falls back to the
 * last used server, or a request that resolves to the same server, is not a change.
 * @param requestedId The id of the requested server, if any.
 */
export const useResolvedServer = (requestedId: string | undefined) => {
    const [ resolution, setResolution ] = useState(() => resolve(requestedId, undefined, false));

    let current = resolution;
    if (resolution.requestedId !== requestedId) {
        // The request changed. Updating the state while rendering discards this render, so the page is never
        // rendered for the previous server
        current = resolve(requestedId, resolution, false);
        setResolution(current);
    }

    return {
        server: current.server,
        /** Identifies the page of the server. A different key means a different server, which needs a page of its own */
        pageKey: current.pageKey,
        /**
         * Resolves the requested server again, in case it changed since (such as a connection that was restored).
         * Returns the server, and whether it has a page of its own, which replaces the current page.
         */
        resolveAgain: () => {
            const next = resolve(requestedId, current, true);
            setResolution(next);
            return { server: next.server, hasOwnPage: next.pageKey !== current.pageKey };
        }
    };
};
