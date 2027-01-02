import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerApi } from '@/apps/modern/features/session/utils/serverApi';
import { ServerConnections } from '@/lib/jellyfin-apiclient';

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: {
        getApi: vi.fn(),
        getLastUsedServer: vi.fn()
    }
}));

const API = { basePath: 'https://jellyfin.example' };

describe('getServerApi', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected errors */ });
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: 'last-used' } as never);
    });

    it('resolves the server with the shared resolution', () => {
        vi.mocked(ServerConnections.getApi).mockReturnValue(API as never);

        expect(getServerApi('requested')).toEqual({ api: API, serverId: 'requested' });
    });

    it('logs only the fields of an error that are safe to log', () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(serverId => {
            if (serverId) throw Object.assign(new Error('unknown'), { config: { data: 'password' } });
            return API as never;
        });

        expect(getServerApi('unknown')).toEqual({ api: API, serverId: 'last-used' });
        expect(console.error).toHaveBeenCalledOnce();
        expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('password');
    });

    it('returns nothing when no server can be resolved', () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(() => {
            throw new Error('No connection');
        });

        expect(getServerApi('unknown')).toBeUndefined();
        expect(console.error).toHaveBeenCalledTimes(2);
    });
});
