import type { Api } from '@jellyfin/sdk/lib/api';

import { ServerConnections } from '@/lib/jellyfin-apiclient';

export interface ResolvedServerApi {
    api: Api
    /** The id of the server the api is for, used to verify authentication results */
    serverId: string
}

export interface ResolveServerApiOptions {
    /** Called with a description and the error when a server can not be resolved. Failures are silent without it. */
    onError?: (message: string, error: unknown) => void
}

/** Returns the api of the last used server, which getApi uses when no server is requested. */
export const getLastUsedServerApi = (): ResolvedServerApi | undefined => {
    const serverId = ServerConnections.getLastUsedServer()?.Id;
    const api = ServerConnections.getApi();
    return api && serverId ? { api, serverId } : undefined;
};

/** Returns the api of the requested server only, which is nothing when the server is unknown. */
export const getRequestedServerApi = (
    serverId: string,
    { onError }: ResolveServerApiOptions = {}
): ResolvedServerApi | undefined => {
    try {
        const api = ServerConnections.getApi(serverId);
        if (api) return { api, serverId };
    } catch (error) {
        onError?.('unknown server, falling back to the last used server', error);
    }

    return undefined;
};

/** Returns the api of the requested server, falling back to the last used server if it is unknown. */
export const resolveServerApi = (
    serverId?: string,
    options: ResolveServerApiOptions = {}
): ResolvedServerApi | undefined => {
    const requested = serverId ? getRequestedServerApi(serverId, options) : undefined;
    if (requested) return requested;

    try {
        return getLastUsedServerApi();
    } catch (error) {
        options.onError?.('unable to get the last used server', error);
        return undefined;
    }
};
