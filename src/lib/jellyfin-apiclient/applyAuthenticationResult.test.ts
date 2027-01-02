import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyAuthenticationResult } from '@/lib/jellyfin-apiclient/applyAuthenticationResult';
import ServerConnections from '@/lib/jellyfin-apiclient/ServerConnections';

/** A stand-in for the legacy ApiClient, which keeps the credentials it is given. */
interface FakeApiClient {
    serverId: string
    accessToken?: string
    userId?: string
    onAuthenticated: (client: FakeApiClient, result: AuthenticationResult) => Promise<void>
}

const fake = vi.hoisted(() => ({
    clients: new Map<string, unknown>(),
    localApiClient: undefined as unknown,
    created: [] as string[],
    failAuthentication: undefined as Error | undefined
}));

// The fake keeps state like the real one: a client per server, and one of them the local one
vi.mock('@/lib/jellyfin-apiclient/ServerConnections', () => ({
    default: {
        getOrCreateApiClient: (serverId: string): FakeApiClient => {
            if (!fake.clients.has(serverId)) {
                fake.created.push(serverId);
                const client: FakeApiClient = {
                    serverId,
                    onAuthenticated: (apiClient, result) => {
                        if (fake.failAuthentication) return Promise.reject(fake.failAuthentication);
                        apiClient.accessToken = result.AccessToken ?? undefined;
                        apiClient.userId = result.User?.Id;
                        return Promise.resolve();
                    }
                };
                fake.clients.set(serverId, client);
            }
            return fake.clients.get(serverId) as FakeApiClient;
        },
        setLocalApiClient: (client: unknown) => {
            fake.localApiClient = client;
        }
    }
}));

const getClient = (serverId: string) => fake.clients.get(serverId) as FakeApiClient;

describe('applyAuthenticationResult', () => {
    beforeEach(() => {
        fake.clients.clear();
        fake.created.length = 0;
        fake.localApiClient = undefined;
        fake.failAuthentication = undefined;
    });

    it('applies the credentials to the ApiClient of the server in the result and makes it the local one', async () => {
        // Another server already has a client, which must stay as it is
        const other = ServerConnections.getOrCreateApiClient('other-server') as unknown as FakeApiClient;

        await applyAuthenticationResult({ ServerId: 'server-id', AccessToken: 'token', User: { Id: 'user-id' } });

        const client = getClient('server-id');
        expect(client.accessToken).toBe('token');
        expect(client.userId).toBe('user-id');
        expect(fake.localApiClient).toBe(client);
        expect(other.accessToken).toBeUndefined();
        expect(fake.localApiClient).not.toBe(other);
    });

    it('creates the ApiClient of a server that has none yet', async () => {
        await applyAuthenticationResult({ ServerId: 'new-server', AccessToken: 'token' });

        expect(fake.created).toEqual([ 'new-server' ]);
        expect(getClient('new-server').accessToken).toBe('token');
        expect(fake.localApiClient).toBe(getClient('new-server'));
    });

    it.each([
        [ 'missing', undefined ],
        [ 'null', null ],
        [ 'empty', '' ]
    ])('rejects a result with a %s server id without touching any client', async (_, serverId) => {
        await expect(applyAuthenticationResult({ ServerId: serverId, AccessToken: 'token' })).rejects.toThrow('serverId is required');

        expect(fake.created).toEqual([]);
        expect(fake.localApiClient).toBeUndefined();
    });

    it('does not make the client the local one when authenticating it fails', async () => {
        fake.failAuthentication = new Error('failed');

        await expect(applyAuthenticationResult({ ServerId: 'server-id', AccessToken: 'token' })).rejects.toThrow('failed');

        expect(getClient('server-id').accessToken).toBeUndefined();
        expect(fake.localApiClient).toBeUndefined();
    });
});
