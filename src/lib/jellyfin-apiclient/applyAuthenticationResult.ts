import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';

import ServerConnections from '@/lib/jellyfin-apiclient/ServerConnections';

/**
 * Updates the state of the legacy ApiClient of the server in the authentication result. Shared by the login pages
 * of both layouts, so signing in behaves the same in either.
 * @param result The authentication result.
 */
export const applyAuthenticationResult = async (result: AuthenticationResult) => {
    const serverId = result.ServerId;
    if (!serverId) throw new Error('serverId is required');

    const apiClient = ServerConnections.getOrCreateApiClient(serverId);
    await apiClient.onAuthenticated(apiClient, result);
    ServerConnections.setLocalApiClient(apiClient);
};
