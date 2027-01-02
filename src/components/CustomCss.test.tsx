import type { Api } from '@jellyfin/sdk';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import React, { type PropsWithChildren } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBrandingOptionsQuery } from '@/apps/dashboard/features/branding/api/useBrandingOptions';
import CustomCss from '@/components/CustomCss';
import { ApiContext } from '@/hooks/useApi';
import { useUserSettings } from '@/hooks/useUserSettings';
import { ServerConnections } from '@/lib/jellyfin-apiclient';
import events from '@/utils/events';

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: vi.fn(), getLastUsedServer: vi.fn() }
}));

vi.mock('@/hooks/useUserSettings', () => ({
    useUserSettings: vi.fn()
}));

vi.mock('@/apps/dashboard/features/branding/api/useBrandingOptions', () => ({
    getBrandingOptionsQuery: vi.fn()
}));

const SERVER_A = { basePath: 'https://a.example' } as Api;
const SERVER_B = { basePath: 'https://b.example' } as Api;
const SIGNED_IN = { basePath: 'https://user.example' } as Api;

const CSS_BY_SERVER: Record<string, string> = {
    [SERVER_A.basePath]: '.server-a{color:red}',
    [SERVER_B.basePath]: '.server-b{color:blue}',
    [SIGNED_IN.basePath]: '.signed-in{color:green}'
};

let navigate: ReturnType<typeof useNavigate>;

const NavigationCapture = () => {
    navigate = useNavigate();
    return null;
};

/** Shows the state of the branding query. It is notified together with CustomCss, so once it settled so has the css. */
const BrandingStatus = ({ api }: { api: Api }) => {
    const { status } = useQuery(getBrandingOptionsQuery(api));
    return <output>{status}</output>;
};

const Tree = ({ client, api, route, children }: PropsWithChildren<{ client: QueryClient, api?: Api, route: string }>) => (
    <QueryClientProvider client={client}>
        <ApiContext.Provider value={{ api }}>
            <MemoryRouter initialEntries={[ route ]}>
                <NavigationCapture />
                <CustomCss />
                {children}
            </MemoryRouter>
        </ApiContext.Provider>
    </QueryClientProvider>
);

const createClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderCss = (api?: Api, route = '/', children?: React.ReactNode, client = createClient()) => ({
    client,
    ...render(<Tree client={client} api={api} route={route}>{children}</Tree>)
});

const styles = (container: HTMLElement) => Array.from(container.querySelectorAll('style')).map(style => style.textContent);

describe('CustomCss', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        document.head.innerHTML = '';
        vi.mocked(useUserSettings).mockReturnValue({ disableCustomCss: false, libraryPageSize: 100 });
        vi.mocked(ServerConnections.getApi).mockReturnValue(SERVER_A);
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: 'a' } as never);
        vi.mocked(getBrandingOptionsQuery).mockImplementation(api => ({
            queryKey: [ 'BrandingOptions', api?.basePath ],
            queryFn: () => Promise.resolve({ CustomCss: CSS_BY_SERVER[api!.basePath] }),
            enabled: !!api
        }) as never);
    });

    it('applies the branding of the signed in server', async () => {
        const { container } = renderCss(SIGNED_IN);

        await waitFor(() => expect(container.querySelector('style')?.textContent).toBe('.signed-in{color:green}'));
        expect(getBrandingOptionsQuery).not.toHaveBeenCalledWith(SERVER_A);
    });

    it('applies the branding of the current server when nobody is signed in', async () => {
        const { container } = renderCss();

        await waitFor(() => expect(container.querySelector('style')?.textContent).toBe('.server-a{color:red}'));
    });

    it('applies the branding of the server requested by the login page', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(id => (id === 'b' ? SERVER_B : SERVER_A));
        const { container } = renderCss(undefined, '/login?serverid=b');

        await waitFor(() => expect(container.querySelector('style')?.textContent).toBe('.server-b{color:blue}'));
    });

    it('follows the current server when it changes', async () => {
        const { container } = renderCss();
        await waitFor(() => expect(container.querySelector('style')?.textContent).toBe('.server-a{color:red}'));

        vi.mocked(ServerConnections.getApi).mockReturnValue(SERVER_B);
        act(() => {
            events.trigger(ServerConnections, 'connected', []);
        });

        await waitFor(() => expect(container.querySelector('style')?.textContent).toBe('.server-b{color:blue}'));
    });

    it('applies nothing when there is no server', () => {
        vi.mocked(ServerConnections.getApi).mockReturnValue(undefined);
        const { container } = renderCss();

        expect(container.querySelector('style')).toBeNull();
    });

    it('does not apply the branding when the user disabled custom css, but still applies their own', async () => {
        vi.mocked(useUserSettings).mockReturnValue({
            customCss: '.mine{color:pink}',
            disableCustomCss: true,
            libraryPageSize: 100
        });
        const { container } = renderCss(SIGNED_IN, '/', <BrandingStatus api={SIGNED_IN} />);

        // The branding is still fetched, so wait for it to arrive before checking that it is not applied
        expect(await screen.findByText('success')).toBeInTheDocument();
        // Only the css of the user itself is left
        expect(styles(container)).toEqual([ '.mine{color:pink}' ]);
    });

    it('applies the custom css of the user after the branding', async () => {
        vi.mocked(useUserSettings).mockReturnValue({
            customCss: '.mine{color:pink}',
            disableCustomCss: false,
            libraryPageSize: 100
        });
        const { container } = renderCss(SIGNED_IN);

        await waitFor(() => expect(container.querySelectorAll('style')).toHaveLength(2));
        expect(Array.from(container.querySelectorAll('style')).map(style => style.textContent)).toEqual([
            '.signed-in{color:green}',
            '.mine{color:pink}'
        ]);
    });

    it('falls back to the last used server when the requested server is unknown', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(id => {
            if (id) throw new TypeError('Cannot read properties of undefined');
            return SERVER_A;
        });
        const { container } = renderCss(undefined, '/login?serverid=unknown');

        await waitFor(() => expect(styles(container)).toEqual([ '.server-a{color:red}' ]));
    });

    it('applies the branding of the signed in server when the requested server is unknown', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(id => {
            if (id) throw new TypeError('Cannot read properties of undefined');
            return SERVER_A;
        });
        const { container } = renderCss(SIGNED_IN, '/login?serverid=unknown');

        await waitFor(() => expect(styles(container)).toEqual([ '.signed-in{color:green}' ]));
        expect(getBrandingOptionsQuery).not.toHaveBeenCalledWith(SERVER_A);
    });

    it('applies the branding of the requested server rather than that of the signed in server', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(id => (id === 'other' ? SERVER_B : SERVER_A));
        const { container } = renderCss(SIGNED_IN, '/login?serverid=other');

        await waitFor(() => expect(styles(container)).toEqual([ '.server-b{color:blue}' ]));
        expect(getBrandingOptionsQuery).not.toHaveBeenCalledWith(SIGNED_IN);
    });

    it('switches the branding when the requested server changes', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(id => (id === 'b' ? SERVER_B : SERVER_A));
        const { container } = renderCss(undefined, '/login?serverid=a');
        await waitFor(() => expect(styles(container)).toEqual([ '.server-a{color:red}' ]));

        act(() => navigate('/login?serverid=b'));

        await waitFor(() => expect(styles(container)).toEqual([ '.server-b{color:blue}' ]));
    });

    it('switches the branding when the user signs in and out', async () => {
        const client = createClient();
        const { container, rerender } = render(<Tree client={client} route='/' />);
        await waitFor(() => expect(styles(container)).toEqual([ '.server-a{color:red}' ]));

        rerender(<Tree client={client} api={SIGNED_IN} route='/' />);
        await waitFor(() => expect(styles(container)).toEqual([ '.signed-in{color:green}' ]));

        rerender(<Tree client={client} route='/' />);
        await waitFor(() => expect(styles(container)).toEqual([ '.server-a{color:red}' ]));
    });

    it('stops listening for server events when unmounted', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { /* detect warnings */ });
        const { container, unmount } = renderCss();
        await waitFor(() => expect(styles(container)).toEqual([ '.server-a{color:red}' ]));
        const calls = vi.mocked(ServerConnections.getApi).mock.calls.length;

        unmount();
        act(() => {
            for (const name of [ 'connected', 'localusersignedin', 'localusersignedout' ]) {
                events.trigger(ServerConnections, name, []);
            }
        });

        // Nothing renders again, which would look the server up again
        expect(vi.mocked(ServerConnections.getApi).mock.calls).toHaveLength(calls);
        expect(consoleError).not.toHaveBeenCalled();
    });

    it('applies no branding, but still the css of the user, when the branding can not be fetched', async () => {
        vi.mocked(useUserSettings).mockReturnValue({
            customCss: '.mine{color:pink}',
            disableCustomCss: false,
            libraryPageSize: 100
        });
        vi.mocked(getBrandingOptionsQuery).mockImplementation(api => ({
            queryKey: [ 'BrandingOptions', api?.basePath ],
            queryFn: () => Promise.reject(new Error('Network Error')),
            enabled: !!api
        }) as never);
        const { container } = renderCss(SIGNED_IN, '/', <BrandingStatus api={SIGNED_IN} />);

        expect(await screen.findByText('error')).toBeInTheDocument();
        expect(styles(container)).toEqual([ '.mine{color:pink}' ]);
    });
});
