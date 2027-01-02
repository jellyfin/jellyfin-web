import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthenticateUserByName } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import { useLoginFlow } from '@/apps/modern/features/session/hooks/useLoginFlow';
import { completeLogin } from '@/apps/modern/features/session/utils/completeLogin';
import { COMPLETION_FAILURE, CONNECTION_FAILURE } from '@/apps/modern/features/session/utils/loginFailure';
import type { ServerApi } from '@/apps/modern/features/session/utils/serverApi';

const navigate = vi.fn();

vi.mock('react-router-dom', () => ({
    useNavigate: () => navigate
}));

vi.mock('@/apps/modern/features/session/api/useAuthenticateUserByName', () => ({
    useAuthenticateUserByName: vi.fn()
}));

vi.mock('@/apps/modern/features/session/utils/completeLogin', () => ({
    completeLogin: vi.fn()
}));

const SERVER: ServerApi = { api: { basePath: 'https://jellyfin.example' } as ServerApi['api'], serverId: 'server-id' };
const RESULT: AuthenticationResult = { ServerId: 'server-id', AccessToken: 'token' };
const TYPED_TEXT = 'correct horse';
const CREDENTIALS = { username: 'alice', password: TYPED_TEXT };
const TARGET_URL = '/movies';

const authenticate = vi.fn();

const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const httpError = (status: number) => new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_REQUEST,
    {} as InternalAxiosRequestConfig,
    undefined,
    { status } as AxiosResponse
);

describe('useLoginFlow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected errors */ });
        vi.mocked(useAuthenticateUserByName).mockReturnValue({ mutateAsync: authenticate } as never);
        authenticate.mockResolvedValue(RESULT);
        vi.mocked(completeLogin).mockResolvedValue(undefined);
    });

    it('completes the login for the requested server and navigates to the target url', async () => {
        const { result } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let failure: unknown = 'unset';
        await act(async () => {
            failure = await result.current.login(CREDENTIALS);
        });

        expect(failure).toBeUndefined();
        expect(authenticate).toHaveBeenCalledWith(CREDENTIALS);
        expect(completeLogin).toHaveBeenCalledWith(RESULT, 'server-id');
        expect(navigate).toHaveBeenCalledWith(TARGET_URL, { replace: true });
        // The controls stay disabled while navigating away
        expect(result.current.isLoggingIn).toBe(true);
    });

    it('returns the failure of the authentication and allows another login', async () => {
        authenticate.mockRejectedValueOnce(httpError(401));
        const { result } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let failure;
        await act(async () => {
            failure = await result.current.login(CREDENTIALS);
        });

        expect(failure).toMatchObject({ kind: 'credentials' });
        expect(completeLogin).not.toHaveBeenCalled();
        expect(result.current.isLoggingIn).toBe(false);

        await act(async () => {
            failure = await result.current.login(CREDENTIALS);
        });
        expect(failure).toBeUndefined();
        expect(navigate).toHaveBeenCalledOnce();
    });

    it('reports a timeout as a connection failure', async () => {
        authenticate.mockRejectedValueOnce(new AxiosError('timeout of 20000ms exceeded', AxiosError.ECONNABORTED));
        const { result } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let failure;
        await act(async () => {
            failure = await result.current.login(CREDENTIALS);
        });

        expect(failure).toBe(CONNECTION_FAILURE);
        expect(result.current.isLoggingIn).toBe(false);
    });

    it('returns the completion failure when the login can not be completed, and does not navigate', async () => {
        vi.mocked(completeLogin).mockRejectedValueOnce(new Error('failed'));
        const { result } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let failure;
        await act(async () => {
            failure = await result.current.login(CREDENTIALS);
        });

        expect(failure).toBe(COMPLETION_FAILURE);
        expect(navigate).not.toHaveBeenCalled();
        expect(result.current.isLoggingIn).toBe(false);
    });

    it('ignores a login while another one is in progress', async () => {
        const pending = deferred<AuthenticationResult>();
        authenticate.mockReturnValueOnce(pending.promise);
        const { result } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let first!: Promise<unknown>;
        act(() => {
            first = result.current.login(CREDENTIALS);
        });
        expect(result.current.isLoggingIn).toBe(true);

        let second: unknown = 'unset';
        await act(async () => {
            second = await result.current.login(CREDENTIALS);
        });
        expect(second).toBeUndefined();
        expect(authenticate).toHaveBeenCalledOnce();

        await act(async () => {
            pending.resolve(RESULT);
            await first;
        });
        expect(completeLogin).toHaveBeenCalledOnce();
    });

    it('abandons a login whose page went away before its credentials were applied', async () => {
        const pending = deferred<AuthenticationResult>();
        authenticate.mockReturnValueOnce(pending.promise);
        const { result, unmount } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let login!: Promise<unknown>;
        act(() => {
            login = result.current.login(CREDENTIALS);
        });
        unmount();
        pending.resolve(RESULT);
        await login;

        expect(completeLogin).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('does not navigate when the page went away once the credentials were applied', async () => {
        const completing = deferred<undefined>();
        vi.mocked(completeLogin).mockReturnValueOnce(completing.promise);
        const { result, unmount } = renderHook(() => useLoginFlow(SERVER, TARGET_URL));

        let login!: Promise<unknown>;
        act(() => {
            login = result.current.login(CREDENTIALS);
        });
        await vi.waitFor(() => expect(completeLogin).toHaveBeenCalledOnce());
        unmount();
        completing.resolve(undefined);
        await login;

        expect(navigate).not.toHaveBeenCalled();
    });
});
