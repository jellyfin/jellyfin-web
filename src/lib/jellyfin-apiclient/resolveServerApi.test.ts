import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServerConnections } from '@/lib/jellyfin-apiclient';
import { getLastUsedServerApi, getRequestedServerApi, resolveServerApi } from '@/lib/jellyfin-apiclient/resolveServerApi';

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: {
        getApi: vi.fn(),
        getLastUsedServer: vi.fn()
    }
}));

const API = { basePath: 'https://jellyfin.example' };
const OTHER_API = { basePath: 'https://other.example' };

describe('resolveServerApi', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(ServerConnections.getApi).mockImplementation(serverId => (
            (serverId ? OTHER_API : API) as never
        ));
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: 'last-used' } as never);
    });

    describe('getLastUsedServerApi', () => {
        it('returns the api and id of the last used server', () => {
            expect(getLastUsedServerApi()).toEqual({ api: API, serverId: 'last-used' });
        });

        it('returns nothing without an api or a last used server', () => {
            vi.mocked(ServerConnections.getApi).mockReturnValue(undefined as never);
            expect(getLastUsedServerApi()).toBeUndefined();

            vi.mocked(ServerConnections.getApi).mockReturnValue(API as never);
            vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue(undefined as never);
            expect(getLastUsedServerApi()).toBeUndefined();
        });
    });

    describe('getRequestedServerApi', () => {
        it('returns the api of the requested server', () => {
            expect(getRequestedServerApi('requested')).toEqual({ api: OTHER_API, serverId: 'requested' });
        });

        it('returns nothing, and does not fall back, when the server is unknown', () => {
            const onError = vi.fn();
            const error = new TypeError('Cannot read properties of undefined');
            vi.mocked(ServerConnections.getApi).mockImplementation(() => {
                throw error;
            });

            expect(getRequestedServerApi('unknown', { onError })).toBeUndefined();
            expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(String), error);
            expect(ServerConnections.getLastUsedServer).not.toHaveBeenCalled();
        });

        it('returns nothing when the server has no api', () => {
            vi.mocked(ServerConnections.getApi).mockReturnValue(undefined as never);

            expect(getRequestedServerApi('requested')).toBeUndefined();
        });
    });

    describe('resolveServerApi', () => {
        it('returns the api of the requested server', () => {
            expect(resolveServerApi('requested')).toEqual({ api: OTHER_API, serverId: 'requested' });
            expect(ServerConnections.getApi).toHaveBeenCalledWith('requested');
        });

        it('uses the last used server when no server is requested', () => {
            expect(resolveServerApi()).toEqual({ api: API, serverId: 'last-used' });
        });

        it('falls back to the last used server when the requested server is unknown', () => {
            const onError = vi.fn();
            vi.mocked(ServerConnections.getApi).mockImplementation(serverId => {
                if (serverId) throw new TypeError('Cannot read properties of undefined');
                return API as never;
            });

            expect(resolveServerApi('unknown', { onError })).toEqual({ api: API, serverId: 'last-used' });
            expect(onError).toHaveBeenCalledOnce();
        });

        it('returns nothing when no server can be resolved', () => {
            const onError = vi.fn();
            vi.mocked(ServerConnections.getApi).mockImplementation(() => {
                throw new Error('No connection');
            });

            expect(resolveServerApi('unknown', { onError })).toBeUndefined();
            expect(onError).toHaveBeenCalledTimes(2);
        });

        it('does not need an error handler', () => {
            vi.mocked(ServerConnections.getApi).mockImplementation(() => {
                throw new Error('No connection');
            });

            expect(resolveServerApi('unknown')).toBeUndefined();
        });
    });
});
