import type { DisplayPreferenceApiGetDisplayPreferencesRequest } from '@jellyfin/sdk/lib/generated-client/api/display-preference-api';
import { useQuery } from '@tanstack/react-query';

import { getDisplayPreferencesQuery } from '@/hooks/api/getDisplayPreferencesQuery';
import { useApi } from '@/hooks/useApi';

export const useDisplayPreferences = (
    params: DisplayPreferenceApiGetDisplayPreferencesRequest
) => {
    const { api, user } = useApi();
    return useQuery(getDisplayPreferencesQuery(api, {
        ...params,
        userId: params?.userId || user?.Id
    }));
};
