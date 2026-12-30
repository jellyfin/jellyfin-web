import { toLoggableError } from '@/apps/modern/features/session/utils/loggableError';
import { resolveServerApi, type ResolvedServerApi } from '@/lib/jellyfin-apiclient/resolveServerApi';

export type ServerApi = ResolvedServerApi;

/** Returns the api of the requested server, falling back to the last used server if it is unknown. */
export const getServerApi = (serverId?: string): ServerApi | undefined => resolveServerApi(serverId, {
    onError: (message, error) => {
        console.error(`[LoginPage] ${message}`, toLoggableError(error));
    }
});
