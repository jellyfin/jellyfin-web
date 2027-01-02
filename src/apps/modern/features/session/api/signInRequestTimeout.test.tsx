import type { Api } from '@jellyfin/sdk/lib/api';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthenticateUserByName } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import { SIGN_IN_REQUEST_TIMEOUT } from '@/apps/modern/features/session/utils/requestTimeout';
import { timeoutError } from '@/test/axiosErrors';

vi.mock('@jellyfin/sdk/lib/utils/api/authentication-api', () => ({
    getAuthenticationApi: vi.fn()
}));

const TYPED_TEXT = 'correct horse';
const API = { basePath: 'https://jellyfin.example' } as Api;
const authenticationApi = {
    authenticateUserByName: vi.fn()
};

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
        {children}
    </QueryClientProvider>
);

describe('sign-in requests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthenticationApi).mockReturnValue(authenticationApi as never);
        authenticationApi.authenticateUserByName.mockResolvedValue({ data: {} });
    });

    it('passes the request timeout when signing in by name', async () => {
        const { result } = renderHook(() => useAuthenticateUserByName(API), { wrapper });

        await result.current.mutateAsync({ username: 'alice', password: TYPED_TEXT });

        expect(authenticationApi.authenticateUserByName).toHaveBeenCalledWith(
            expect.anything(),
            { timeout: SIGN_IN_REQUEST_TIMEOUT }
        );
    });

    describe('with a request that never answers', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        /** Behaves as axios does: a request that does not answer within its timeout fails with ECONNABORTED. */
        const neverAnswering = (_params: unknown, options?: { timeout?: number }) => new Promise((_resolve, reject) => {
            setTimeout(
                () => reject(timeoutError(options?.timeout)),
                options?.timeout
            );
        });

        it('fails signing in by name after the request timeout', async () => {
            authenticationApi.authenticateUserByName.mockImplementation(neverAnswering);
            const { result } = renderHook(() => useAuthenticateUserByName(API), { wrapper });

            const outcome = result.current.mutateAsync({ username: 'alice', password: TYPED_TEXT })
                .then(() => undefined, (error: unknown) => error);
            await vi.advanceTimersByTimeAsync(SIGN_IN_REQUEST_TIMEOUT - 1);
            expect(result.current.isPending).toBe(true);

            await vi.advanceTimersByTimeAsync(1);
            expect(await outcome).toMatchObject({ code: 'ECONNABORTED' });
        });
    });
});
