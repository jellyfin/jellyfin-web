import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import React, { type ReactNode, type RefObject } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useServerRetry } from '@/apps/modern/features/session/hooks/useServerRetry';
import type { ServerApi } from '@/apps/modern/features/session/utils/serverApi';
import { getPublicUsersQuery } from '@/hooks/api/usePublicUsers';

vi.mock('@/hooks/api/usePublicUsers', () => ({
    getPublicUsersQuery: vi.fn()
}));

const USERS: UserDto[] = [ { Id: 'alice-id', Name: 'alice' } ];
const SERVER: ServerApi = { api: { basePath: 'https://jellyfin.example' } as ServerApi['api'], serverId: 'server-id' };

const fetchUsers = vi.fn();

let queryClient: QueryClient;
let card: HTMLDivElement;
let cardRef: RefObject<HTMLElement>;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const resolveServer = vi.fn();

const renderRetry = (server: ServerApi | undefined) => renderHook(
    () => useServerRetry(server, resolveServer, cardRef),
    { wrapper }
);

describe('useServerRetry', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        card = document.createElement('div');
        card.innerHTML = '<button>First</button>';
        document.body.append(card);
        cardRef = { current: card };

        vi.mocked(getPublicUsersQuery).mockImplementation(api => ({
            queryKey: [ 'test', 'users', api?.basePath ],
            queryFn: fetchUsers,
            enabled: !!api
        }) as never);
        fetchUsers.mockResolvedValue(USERS);
        resolveServer.mockReturnValue({ server: SERVER, hasOwnPage: false });
    });

    afterEach(() => {
        card.remove();
    });

    it('loads the users of the server', async () => {
        const { result } = renderRetry(SERVER);

        expect(result.current.isUsersLoading).toBe(true);
        await waitFor(() => expect(result.current.users).toEqual(USERS));
        expect(result.current).toMatchObject({ api: SERVER.api, isUsersLoading: false, isServerUnreachable: false, hasRetried: false });
    });

    it('is unreachable without a server', () => {
        const { result } = renderRetry(undefined);

        expect(result.current.api).toBeUndefined();
        expect(result.current.isServerUnreachable).toBe(true);
        expect(result.current.isUsersLoading).toBe(false);
    });

    it('is unreachable when the users can not be loaded', async () => {
        fetchUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { result } = renderRetry(SERVER);

        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));
        expect(result.current.hasRetried).toBe(false);
    });

    it('fetches the data of the server again when retrying, and focuses the card once it succeeds', async () => {
        fetchUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { result } = renderRetry(SERVER);
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));
        // The retry button, which has the focus, is gone once the retry succeeds
        expect(document.activeElement).toBe(document.body);

        act(() => result.current.retry());

        expect(resolveServer).toHaveBeenCalledOnce();
        expect(result.current).toMatchObject({ isRetrying: true, hasRetried: true, isServerUnreachable: true });
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(false));
        expect(result.current).toMatchObject({ isRetrying: false, hasRetried: false });
        expect(result.current.users).toEqual(USERS);
        expect(card.querySelector('button')).toHaveFocus();
    });

    it('leaves the focus alone when it was moved meanwhile', async () => {
        fetchUsers.mockRejectedValueOnce(new Error('Network Error'));
        const outside = document.createElement('button');
        document.body.append(outside);
        const { result } = renderRetry(SERVER);
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));

        act(() => result.current.retry());
        outside.focus();
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(false));

        expect(outside).toHaveFocus();
        outside.remove();
    });

    it('stays unreachable and remembers the retry when it fails again', async () => {
        fetchUsers.mockRejectedValue(new Error('Network Error'));
        const { result } = renderRetry(SERVER);
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));

        act(() => result.current.retry());
        await waitFor(() => expect(result.current.isRetrying).toBe(false));

        expect(result.current).toMatchObject({ isServerUnreachable: true, hasRetried: true });
        expect(document.body).toHaveFocus();
    });

    it('ignores a retry while retrying', async () => {
        fetchUsers.mockRejectedValue(new Error('Network Error'));
        const { result } = renderRetry(SERVER);
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));

        act(() => result.current.retry());
        act(() => result.current.retry());

        expect(resolveServer).toHaveBeenCalledOnce();
        await waitFor(() => expect(result.current.isRetrying).toBe(false));
    });

    it('does not retry when the server has a page of its own now', async () => {
        fetchUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { result } = renderRetry(SERVER);
        await waitFor(() => expect(result.current.isServerUnreachable).toBe(true));
        resolveServer.mockReturnValue({ server: { ...SERVER, serverId: 'other' }, hasOwnPage: true });
        fetchUsers.mockClear();

        act(() => result.current.retry());

        expect(result.current).toMatchObject({ isRetrying: false, hasRetried: false });
        expect(fetchUsers).not.toHaveBeenCalled();
    });

    describe('without a server', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            resolveServer.mockReturnValue({ server: undefined, hasOwnPage: false });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('passes through the retrying state for a moment, since there is nothing to fetch', () => {
            const { result } = renderRetry(undefined);

            act(() => result.current.retry());
            expect(result.current).toMatchObject({ isRetrying: true, hasRetried: true });

            act(() => {
                vi.advanceTimersByTime(300);
            });
            expect(result.current).toMatchObject({ isRetrying: false, hasRetried: true, isServerUnreachable: true });
            expect(fetchUsers).not.toHaveBeenCalled();
        });
    });
});
