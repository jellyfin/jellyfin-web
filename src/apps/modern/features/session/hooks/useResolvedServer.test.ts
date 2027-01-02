import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useResolvedServer } from '@/apps/modern/features/session/hooks/useResolvedServer';
import { getServerApi, type ServerApi } from '@/apps/modern/features/session/utils/serverApi';

vi.mock('@/apps/modern/features/session/utils/serverApi', () => ({
    getServerApi: vi.fn()
}));

const serverOf = (serverId: string): ServerApi => ({ api: { basePath: `https://${serverId}.example` } as ServerApi['api'], serverId });

describe('useResolvedServer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getServerApi).mockImplementation(id => serverOf(id ?? 'last-used'));
    });

    it('resolves the requested server', () => {
        const { result } = renderHook(() => useResolvedServer('a'));

        expect(result.current.server?.serverId).toBe('a');
        expect(getServerApi).toHaveBeenCalledWith('a');
    });

    it('keeps the page when the request resolves to the same server', () => {
        const { result, rerender } = renderHook(({ id }) => useResolvedServer(id), { initialProps: { id: undefined as string | undefined } });
        const { pageKey } = result.current;

        rerender({ id: 'last-used' });

        expect(result.current.pageKey).toBe(pageKey);
    });

    it('gives a different server a page of its own', () => {
        const { result, rerender } = renderHook(({ id }) => useResolvedServer(id), { initialProps: { id: 'a' } });
        const { pageKey } = result.current;

        rerender({ id: 'b' });

        expect(result.current.server?.serverId).toBe('b');
        expect(result.current.pageKey).not.toBe(pageKey);
    });

    describe('resolving again', () => {
        it('keeps the page for the same server, with the server as resolved now', () => {
            const { result } = renderHook(() => useResolvedServer('a'));
            const previous = result.current.server;
            const { pageKey } = result.current;

            let resolution!: ReturnType<typeof result.current.resolveAgain>;
            act(() => {
                resolution = result.current.resolveAgain();
            });

            expect(resolution.hasOwnPage).toBe(false);
            expect(resolution.server?.serverId).toBe('a');
            expect(result.current.server).not.toBe(previous);
            expect(result.current.pageKey).toBe(pageKey);
        });

        it('gives a different server a page of its own', () => {
            const { result } = renderHook(() => useResolvedServer(undefined));
            const { pageKey } = result.current;
            vi.mocked(getServerApi).mockReturnValue(serverOf('changed'));

            let resolution!: ReturnType<typeof result.current.resolveAgain>;
            act(() => {
                resolution = result.current.resolveAgain();
            });

            expect(resolution).toMatchObject({ hasOwnPage: true, server: { serverId: 'changed' } });
            expect(result.current.server?.serverId).toBe('changed');
            expect(result.current.pageKey).not.toBe(pageKey);
        });

        it('keeps the page of a server that is found after it was missing', () => {
            vi.mocked(getServerApi).mockReturnValue(undefined);
            const { result } = renderHook(() => useResolvedServer(undefined));
            const { pageKey } = result.current;
            vi.mocked(getServerApi).mockReturnValue(serverOf('found'));

            let resolution!: ReturnType<typeof result.current.resolveAgain>;
            act(() => {
                resolution = result.current.resolveAgain();
            });

            expect(resolution.hasOwnPage).toBe(false);
            expect(result.current.server?.serverId).toBe('found');
            expect(result.current.pageKey).toBe(pageKey);
        });

        it('keeps the page of a server that is missing, but not for a different one found later', () => {
            const { result } = renderHook(() => useResolvedServer('a'));
            const { pageKey } = result.current;

            vi.mocked(getServerApi).mockReturnValue(undefined);
            act(() => {
                result.current.resolveAgain();
            });
            expect(result.current.server).toBeUndefined();
            expect(result.current.pageKey).toBe(pageKey);

            vi.mocked(getServerApi).mockReturnValue(serverOf('b'));
            act(() => {
                result.current.resolveAgain();
            });
            expect(result.current.pageKey).not.toBe(pageKey);
        });
    });
});
