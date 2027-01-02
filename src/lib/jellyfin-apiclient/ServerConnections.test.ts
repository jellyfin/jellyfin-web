import type { Api } from '@jellyfin/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getApi, query } = vi.hoisted(() => ({
    getApi: vi.fn(),
    query: vi.fn()
}));

vi.mock('jellyfin-apiclient', () => ({ Credentials: class {} }));
vi.mock('@/components/apphost', () => ({ appHost: {} }));
vi.mock('@/utils/bitrateTest', () => ({ detectBitrate: vi.fn() }));
vi.mock('@/utils/dashboard', () => ({ default: { capabilities: () => ({}) } }));
vi.mock('@/lib/jellyfin-apiclient/utils/createApiClient', () => ({ createApiClient: vi.fn() }));
vi.mock('@/lib/jellyfin-apiclient/connectionManager', () => ({
    default: class {
        getApi(serverId: string) {
            return getApi(serverId);
        }
    }
}));

// userSettings itself is not mocked: these tests check the real wiring between the two modules
vi.mock('@/utils/query/queryClient', () => ({ queryClient: { query } }));
vi.mock('@/hooks/api/getDisplayPreferencesQuery', () => ({
    getDisplayPreferencesQuery: (api: unknown) => ({ api })
}));
vi.mock('@/plugins/stillWatching/constants', () => ({ StillWatchingOptions: {} }));
vi.mock('@/scripts/browser', () => ({ default: {} }));
vi.mock('@/scripts/settings/appSettings', () => ({ default: { get: vi.fn(), set: vi.fn() } }));

describe('ServerConnections', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        query.mockResolvedValue({});
    });

    it('registers itself as the userSettings API provider', async () => {
        const api = { id: 'api' } as unknown as Api;
        getApi.mockReturnValue(api);

        await import('@/lib/jellyfin-apiclient/ServerConnections');
        const userSettings = await import('@/scripts/settings/userSettings');

        await userSettings.setUserInfo('user', 'server-1');

        expect(getApi).toHaveBeenCalledWith('server-1');
        expect(query).toHaveBeenCalledWith({ api });
    });
});
