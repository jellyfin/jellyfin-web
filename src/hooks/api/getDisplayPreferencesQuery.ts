import type { Api } from '@jellyfin/sdk/lib/api';
import type { DisplayPreferenceApiGetDisplayPreferencesRequest } from '@jellyfin/sdk/lib/generated-client/api/display-preference-api';
import { getDisplayPreferenceApi } from '@jellyfin/sdk/lib/utils/api/display-preference-api';
import { queryOptions } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';

const fetchDisplayPreferences = async (
    api: Api,
    params: DisplayPreferenceApiGetDisplayPreferencesRequest,
    options?: AxiosRequestConfig
) => {
    const response = await getDisplayPreferenceApi(api)
        .getDisplayPreferences(params, options);
    return response.data;
};

/**
 * Query options for a user's display preferences.
 * `api` and `params` are optional so that callers can build the query before they are known;
 * the query stays disabled until both are set.
 *
 * NOTE: Keep this module free of React hooks (such as `useApi`), so that non-React code like
 * userSettings can use it without importing ServerConnections, which would create an import cycle.
 */
export const getDisplayPreferencesQuery = (
    api?: Api,
    params?: DisplayPreferenceApiGetDisplayPreferencesRequest
) => queryOptions({
    queryKey: [ 'User', params?.userId, 'DisplayPreferences', params?.displayPreferencesId, params?.client ],
    queryFn: ({ signal }) => fetchDisplayPreferences(api!, params!, { signal }),
    enabled: !!api && !!params
});
