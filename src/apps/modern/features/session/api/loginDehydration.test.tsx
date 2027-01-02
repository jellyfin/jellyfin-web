import type { Api } from '@jellyfin/sdk/lib/api';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getBrandingApi } from '@jellyfin/sdk/lib/utils/api/branding-api';
import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api';
import { dehydrate, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthenticateUserByName } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import { getBrandingOptionsQuery } from '@/apps/dashboard/features/branding/api/useBrandingOptions';
import { getPublicUsersQuery } from '@/hooks/api/usePublicUsers';
import { getQuickConnectEnabledQuery } from '@/hooks/useQuickConnect';
import { queryClient, shouldDehydrateQuery } from '@/utils/query/queryClient';

vi.mock('@/lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('@jellyfin/sdk/lib/utils/api/authentication-api', () => ({ getAuthenticationApi: vi.fn() }));
vi.mock('@jellyfin/sdk/lib/utils/api/branding-api', () => ({ getBrandingApi: vi.fn() }));
vi.mock('@jellyfin/sdk/lib/utils/api/user-api', () => ({ getUserApi: vi.fn() }));

const API = { basePath: 'https://jellyfin.example' } as Api;
const ACCESS_TOKEN = 'access-token-value';
const TYPED_TEXT = 'password-value';
const SECRETS = [ ACCESS_TOKEN, TYPED_TEXT ];

const authenticationApi = {
    getQuickConnectEnabled: vi.fn(),
    authenticateUserByName: vi.fn()
};
const brandingApi = { getBrandingOptions: vi.fn() };
const userApi = { getPublicUsers: vi.fn() };

const authenticationResult = { AccessToken: ACCESS_TOKEN, ServerId: 'server-id', User: { Id: 'user-id', Name: 'alice' } };

// The app-wide client, which is what persists the cache, so the same configuration applies
const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

/** What would be written to the persisted cache. */
const getDehydrated = () => dehydrate(queryClient, { shouldDehydrateQuery });

describe('data of the login that is persisted', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthenticationApi).mockReturnValue(authenticationApi as never);
        vi.mocked(getBrandingApi).mockReturnValue(brandingApi as never);
        vi.mocked(getUserApi).mockReturnValue(userApi as never);

        userApi.getPublicUsers.mockResolvedValue({ data: [ { Id: 'user-id', Name: 'alice' } ] });
        brandingApi.getBrandingOptions.mockResolvedValue({ data: { LoginDisclaimer: 'Welcome' } });
        authenticationApi.getQuickConnectEnabled.mockResolvedValue({ data: true });
        authenticationApi.authenticateUserByName.mockResolvedValue({ data: authenticationResult });
    });

    afterEach(() => {
        // The tests use the app-wide client, so remove their data to keep it from leaking into other tests
        queryClient.clear();
    });

    it('contains no access token or password after the login data was loaded and used', async () => {
        const { result } = renderHook(() => ({
            users: useQuery(getPublicUsersQuery(API)),
            branding: useQuery(getBrandingOptionsQuery(API)),
            enabled: useQuery(getQuickConnectEnabledQuery(API)),
            signIn: useAuthenticateUserByName(API)
        }), { wrapper });

        await act(async () => {
            await result.current.signIn.mutateAsync({ username: 'alice', password: TYPED_TEXT });
        });
        await waitFor(() => {
            expect(result.current.users.isSuccess).toBe(true);
            expect(result.current.branding.isSuccess).toBe(true);
            expect(result.current.enabled.isSuccess).toBe(true);
        });

        // The request did carry the password, so there was something that could have been persisted
        expect(authenticationApi.authenticateUserByName).toHaveBeenCalledWith(
            { authenticateUserByName: { Username: 'alice', Pw: TYPED_TEXT } },
            expect.anything()
        );
        const dehydrated = getDehydrated();
        const persisted = JSON.stringify(dehydrated);
        for (const secret of SECRETS) {
            expect(persisted).not.toContain(secret);
        }
        // The rest of the data is persisted as before
        expect(dehydrated.queries.map(query => query.queryKey)).toEqual(expect.arrayContaining([
            [ 'PublicUsers', API.basePath ],
            [ 'BrandingOptions', API.basePath ],
            [ 'QuickConnect', 'Enabled', API.basePath ]
        ]));
        expect(dehydrated.queries).toHaveLength(3);
        expect(dehydrated.mutations).toEqual([]);
    });

    it('contains no password while the request is still in flight', async () => {
        authenticationApi.authenticateUserByName.mockReturnValue(new Promise(() => { /* never answers */ }));
        const { result } = renderHook(() => ({
            signIn: useAuthenticateUserByName(API)
        }), { wrapper });

        act(() => {
            result.current.signIn.mutate({ username: 'alice', password: TYPED_TEXT });
        });
        await waitFor(() => expect(result.current.signIn.isPending).toBe(true));

        const persisted = JSON.stringify(getDehydrated());
        for (const secret of SECRETS) {
            expect(persisted).not.toContain(secret);
        }
    });

    it('contains no secret after the request failed', async () => {
        const failure = Object.assign(new Error('Request failed with status code 500'), {
            config: { data: JSON.stringify({ Username: 'alice', Pw: TYPED_TEXT }) }
        });
        authenticationApi.authenticateUserByName.mockRejectedValue(failure);
        const { result } = renderHook(() => ({
            signIn: useAuthenticateUserByName(API)
        }), { wrapper });

        await act(async () => {
            await result.current.signIn.mutateAsync({ username: 'alice', password: TYPED_TEXT }).catch(() => undefined);
        });
        await waitFor(() => expect(result.current.signIn.isError).toBe(true));

        const persisted = JSON.stringify(getDehydrated());
        for (const secret of SECRETS) {
            expect(persisted).not.toContain(secret);
        }
    });
});
