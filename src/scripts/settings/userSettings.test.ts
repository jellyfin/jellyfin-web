import type { Api } from '@jellyfin/sdk';
import type { ApiClient } from 'jellyfin-apiclient';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { query, getDisplayPreferencesQuery, updateDisplayPreferences, getDisplayPreferenceApi } = vi.hoisted(() => {
    const update = vi.fn();
    return {
        query: vi.fn(),
        getDisplayPreferencesQuery: vi.fn((api: unknown, params: unknown) => ({ api, params })),
        updateDisplayPreferences: update,
        getDisplayPreferenceApi: vi.fn(() => ({ updateDisplayPreferences: update }))
    };
});

vi.mock('@jellyfin/sdk/lib/utils/api/display-preference-api', () => ({ getDisplayPreferenceApi }));
vi.mock('@/utils/query/queryClient', () => ({ queryClient: { query } }));
vi.mock('@/hooks/api/getDisplayPreferencesQuery', () => ({ getDisplayPreferencesQuery }));
vi.mock('@/plugins/stillWatching/constants', () => ({ StillWatchingOptions: {} }));
vi.mock('@/scripts/browser', () => ({ default: {} }));
vi.mock('@/scripts/settings/appSettings', () => ({ default: { get: vi.fn(), set: vi.fn() } }));

const API = { id: 'api' } as unknown as Api;

describe('userSettings API provider', () => {
    let userSettings: typeof import('@/scripts/settings/userSettings');

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        query.mockResolvedValue({});
        userSettings = await import('@/scripts/settings/userSettings');
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('rejects when no provider is registered', async () => {
        await expect(userSettings.setUserInfo('user', 'server')).rejects.toThrow(/No API provider/);
    });

    it('does not use the provider when signing out', async () => {
        const getApi = vi.fn(() => API);
        userSettings.setApiProvider(getApi);

        await userSettings.setUserInfo(null, null);

        expect(getApi).not.toHaveBeenCalled();
        expect(query).not.toHaveBeenCalled();
    });

    it('loads the display preferences with the Api for a server ID', async () => {
        const getApi = vi.fn(() => API);
        userSettings.setApiProvider(getApi);

        await userSettings.setUserInfo('user', 'server-1');

        expect(getApi).toHaveBeenCalledWith('server-1');
        expect(getDisplayPreferencesQuery).toHaveBeenCalledWith(API, {
            displayPreferencesId: 'usersettings',
            client: 'emby',
            userId: 'user'
        });
        expect(query).toHaveBeenCalledWith(getDisplayPreferencesQuery.mock.results[0].value);
    });

    it('resolves the Api from an ApiClient', async () => {
        const getApi = vi.fn(() => API);
        userSettings.setApiProvider(getApi);

        await userSettings.setUserInfo('user', { serverId: () => 'server-2' } as unknown as ApiClient);

        expect(getApi).toHaveBeenCalledWith('server-2');
        expect(getDisplayPreferencesQuery).toHaveBeenCalledWith(API, expect.objectContaining({ userId: 'user' }));
    });

    it('saves changed settings with the Api for the current server', async () => {
        vi.useFakeTimers();
        const getApi = vi.fn(() => API);
        userSettings.setApiProvider(getApi);
        await userSettings.setUserInfo('user', 'server-1');
        getApi.mockClear();

        userSettings.set('foo', 'bar');
        expect(updateDisplayPreferences).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(50);

        expect(getApi).toHaveBeenCalledWith('server-1');
        expect(getDisplayPreferenceApi).toHaveBeenCalledWith(API);
        expect(updateDisplayPreferences).toHaveBeenCalledWith({
            client: 'emby',
            userId: 'user',
            displayPreferencesId: 'usersettings',
            displayPreferencesDto: { CustomPrefs: { foo: 'bar' } }
        });
    });
});
