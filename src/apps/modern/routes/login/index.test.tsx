import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import { getAuthenticationApi } from '@jellyfin/sdk/lib/utils/api/authentication-api';
import { getUserApi } from '@jellyfin/sdk/lib/utils/api/user-api';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { type InternalAxiosRequestConfig } from 'axios';
import React from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { completeLogin } from '@/apps/modern/features/session/utils/completeLogin';
import { SIGN_IN_REQUEST_TIMEOUT } from '@/apps/modern/features/session/utils/requestTimeout';
import { ServerConnections } from '@/lib/jellyfin-apiclient';
import { renderWithRouter } from '@/test/renderWithRouter';

import LoginPage from '@/apps/modern/routes/login/index';
import { httpError, networkError, timeoutError } from '@/test/axiosErrors';

vi.mock('@/lib/globalize', async () => (await import('@/test/mockGlobalize')).mockGlobalize());

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: {
        getApi: vi.fn(),
        getLastUsedServer: vi.fn()
    }
}));

vi.mock('@jellyfin/sdk/lib/utils/api/authentication-api', () => ({
    getAuthenticationApi: vi.fn()
}));

vi.mock('@jellyfin/sdk/lib/utils/api/user-api', () => ({
    getUserApi: vi.fn()
}));

vi.mock('@/apps/modern/features/session/utils/completeLogin', () => ({
    completeLogin: vi.fn()
}));

vi.mock('@/components/apphost', () => ({
    appHost: {
        supports: () => false
    }
}));

vi.mock('@/components/Page', () => ({
    default: ({ children }: React.PropsWithChildren) => <div>{children}</div>
}));

vi.mock('@/components/loading/LoadingComponent', () => ({
    default: () => null
}));

vi.mock('@/components/UserAvatar', () => ({
    default: () => null
}));

vi.mock('@/scripts/settings/appSettings', () => ({
    default: {
        enableAutoLogin: () => true
    }
}));

vi.mock('@/utils/dashboard', () => ({
    selectServer: vi.fn()
}));

const SERVER_ID = 'server-id';
const OTHER_SERVER_ID = 'other-server-id';
const API = { basePath: 'https://jellyfin.example' };
const OTHER_API = { basePath: 'https://other.example' };
const RESULT: AuthenticationResult = { ServerId: SERVER_ID, AccessToken: 'token' };
const USERS: UserDto[] = [
    { Id: 'alice-id', Name: 'alice' },
    { Id: 'bob-id', Name: 'bob' }
];
const TYPED_TEXT = 'correct horse';

const authenticationApi = {
    authenticateUserByName: vi.fn()
};
const otherAuthenticationApi = {
    authenticateUserByName: vi.fn()
};
const userApi = {
    getPublicUsers: vi.fn()
};

/** Returns everything logged with console.error, including the properties of logged objects. */
const getLoggedErrors = () => JSON.stringify(vi.mocked(console.error).mock.calls);

/** Creates a promise that can be resolved from the test. */
const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const theme = createTheme({ cssVariables: true });

const CurrentLocation = () => {
    const location = useLocation();
    const navigate = useNavigate();
    return (
        <>
            <div data-testid='location'>{location.pathname + location.search}</div>
            <button onClick={() => navigate(-1)}>back</button>
        </>
    );
};

const createQueryClient = () => new QueryClient({
    defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false }
    }
});

/** Renders the login page. The query client can be passed to open the page again with the cache of a previous visit. */
const renderLoginPage = (initialEntry = '/login', previousEntries: string[] = [], queryClient = createQueryClient()) => {
    const result = renderWithRouter(
        <QueryClientProvider client={queryClient}>
            <ThemeProvider theme={theme}>
                <Routes>
                    <Route path='/login' element={<LoginPage />} />
                    <Route path='*' element={<CurrentLocation />} />
                </Routes>
            </ThemeProvider>
        </QueryClientProvider>,
        { initialEntries: [ ...previousEntries, initialEntry ], initialIndex: previousEntries.length }
    );
    return { ...result, queryClient };
};

/** The accessible name of the button of a user */
const userButtonName = (name: string) => `translated:ButtonSignInAs ${name}`;
const getUserButton = (name: string) => screen.findByRole('button', { name: userButtonName(name) });
const getSignInButton = () => screen.getByRole('button', { name: 'translated:ButtonSignIn' });

/** Expects the login form to show the selected user instead of a username field. */
const expectSelectedUserForm = async (name: string) => {
    expect(await screen.findByRole('heading', { level: 2, name })).toBeInTheDocument();
    expect(screen.getByRole('form', { name })).toBeInTheDocument();
    expect(screen.queryByLabelText(/translated:LabelUsername/)).not.toBeInTheDocument();
};
const findRetryButton = () => screen.findByRole('button', { name: 'translated:Retry' });

describe('LoginPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(ServerConnections.getApi).mockImplementation(serverId => (
            (serverId === OTHER_SERVER_ID ? OTHER_API : API) as never
        ));
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: SERVER_ID } as never);
        vi.mocked(getAuthenticationApi).mockImplementation(api => (
            (api === OTHER_API as never ? otherAuthenticationApi : authenticationApi) as never
        ));
        vi.mocked(getUserApi).mockReturnValue(userApi as never);

        userApi.getPublicUsers.mockResolvedValue({ data: USERS });
        authenticationApi.authenticateUserByName.mockResolvedValue({ data: RESULT });
        vi.mocked(completeLogin).mockResolvedValue();
        vi.spyOn(console, 'error').mockImplementation(() => { /* silence expected errors */ });
    });

    it('opens the form for the selected user without trying to login when a user is selected', async () => {
        const { user } = renderLoginPage();

        await user.click(await getUserButton('bob'));

        await expectSelectedUserForm('bob');
        expect(screen.getByLabelText('translated:LabelPassword')).toHaveFocus();
        expect(authenticationApi.authenticateUserByName).not.toHaveBeenCalled();
    });

    it('logs in a selected user and navigates to the target url', async () => {
        const { user } = renderLoginPage('/login?url=%2Fmovies%3Fid%3D1');

        await user.click(await getUserButton('alice'));
        await user.type(await screen.findByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(screen.getByRole('button', { name: 'translated:ButtonSignIn' }));

        expect(await screen.findByTestId('location')).toHaveTextContent('/movies?id=1');
        expect(authenticationApi.authenticateUserByName).toHaveBeenCalledWith({
            authenticateUserByName: { Username: 'alice', Pw: TYPED_TEXT }
        }, { timeout: SIGN_IN_REQUEST_TIMEOUT });
        expect(completeLogin).toHaveBeenCalledWith(RESULT, SERVER_ID);
    });

    it.each([
        [ 'a protocol-relative url', '/login?url=//evil.example' ],
        [ 'an encoded protocol-relative url', `/login?url=${encodeURIComponent('//evil.example/home')}` ],
        [ 'an absolute url', `/login?url=${encodeURIComponent('https://evil.example')}` ],
        // eslint-disable-next-line sonarjs/code-eval -- hostile urls are the input under test
        [ 'a javascript url', `/login?url=${encodeURIComponent('javascript:alert(1)')}` ]
    ])('navigates to the home page, not off-site, after signing in with %s as target', async (_, route) => {
        const { user } = renderLoginPage(route);

        await user.click(await getUserButton('alice'));
        await user.type(await screen.findByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(getSignInButton());

        expect(await screen.findByTestId('location')).toHaveTextContent(/^\/home$/);
        expect(completeLogin).toHaveBeenCalledWith(RESULT, SERVER_ID);
    });

    it('verifies the result against the requested server', async () => {
        const otherResult = { ...RESULT, ServerId: OTHER_SERVER_ID };
        otherAuthenticationApi.authenticateUserByName.mockResolvedValue({ data: otherResult });
        const { user } = renderLoginPage(`/login?serverid=${OTHER_SERVER_ID}`);

        await user.click(await getUserButton('alice'));
        await user.click(await screen.findByRole('button', { name: 'translated:ButtonSignIn' }));

        await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(otherResult, OTHER_SERVER_ID));
        expect(authenticationApi.authenticateUserByName).not.toHaveBeenCalled();
    });

    it('logs in a selected user without a password', async () => {
        const { user } = renderLoginPage();

        await user.click(await getUserButton('alice'));
        await user.click(await screen.findByRole('button', { name: 'translated:ButtonSignIn' }));

        expect(await screen.findByTestId('location')).toHaveTextContent('/home');
        expect(authenticationApi.authenticateUserByName).toHaveBeenCalledWith({
            authenticateUserByName: { Username: 'alice', Pw: '' }
        }, { timeout: SIGN_IN_REQUEST_TIMEOUT });
    });

    describe('when the server reports a user without a password', () => {
        beforeEach(() => {
            userApi.getPublicUsers.mockResolvedValue({ data: [ { Id: 'carol-id', Name: 'carol', HasPassword: false } ] });
        });

        it('logs in the user right away', async () => {
            const { user } = renderLoginPage();

            await user.click(await getUserButton('carol'));

            expect(await screen.findByTestId('location')).toHaveTextContent('/home');
            expect(authenticationApi.authenticateUserByName).toHaveBeenCalledWith({
                authenticateUserByName: { Username: 'carol', Pw: '' }
            }, { timeout: SIGN_IN_REQUEST_TIMEOUT });
        });

        it('asks for the password without reporting an error when the user has one after all', async () => {
            authenticationApi.authenticateUserByName.mockRejectedValueOnce(httpError(401));
            const { user } = renderLoginPage();

            await user.click(await getUserButton('carol'));

            await expectSelectedUserForm('carol');
            expect(screen.getByLabelText('translated:LabelPassword')).toHaveFocus();
            expect(screen.queryByText('translated:MessageIncorrectUsernameOrPassword')).not.toBeInTheDocument();
            expect(screen.queryByText('translated:MessageInvalidPassword')).not.toBeInTheDocument();
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        });

        it.each([
            [ 'the user is not allowed to login', () => httpError(403), 'translated:MessageUnauthorizedUser' ],
            [ 'the server can not be reached', () => httpError(500), 'translated:MessageServerUnreachable' ]
        ])('opens the form with the failure when %s', async (_, createError, message) => {
            authenticationApi.authenticateUserByName.mockRejectedValueOnce(createError());
            const { user } = renderLoginPage();

            await user.click(await getUserButton('carol'));

            expect(await screen.findByRole('alert')).toHaveTextContent(message);
            await expectSelectedUserForm('carol');
            expect(screen.getByLabelText('translated:LabelPassword')).not.toHaveAttribute('aria-invalid');
        });
    });

    it('replaces the login page in the history', async () => {
        const { user } = renderLoginPage('/login', [ '/previous' ]);

        await user.click(await getUserButton('alice'));
        await user.click(await screen.findByRole('button', { name: 'translated:ButtonSignIn' }));
        expect(await screen.findByTestId('location')).toHaveTextContent('/home');

        await user.click(screen.getByRole('button', { name: 'back' }));

        expect(screen.getByTestId('location')).toHaveTextContent('/previous');
    });

    // How every failure maps to a message is tested with the failure utils. This pins that the page shows each kind
    // in the form, and keeps the password, since only invalid credentials make the user enter it again
    it.each([
        [ 'a forbidden response', () => httpError(403), 'translated:MessageUnauthorizedUser' ],
        [ 'a 400 response', () => httpError(400), 'translated:MessageSignInFailed' ],
        [ 'a 404 response', () => httpError(404), 'translated:MessageSignInFailed' ],
        [ 'a 500 response', () => httpError(500), 'translated:MessageServerUnreachable' ],
        [ 'a 502 response', () => httpError(502), 'translated:MessageServerUnreachable' ],
        [ 'a 503 response', () => httpError(503), 'translated:MessageServerUnreachable' ],
        [ 'a network error', () => networkError(), 'translated:MessageServerUnreachable' ],
        [ 'a timeout', () => timeoutError(SIGN_IN_REQUEST_TIMEOUT), 'translated:MessageServerUnreachable' ]
    ])('shows the failure in the form and keeps the password after %s', async (_, createError, message) => {
        authenticationApi.authenticateUserByName.mockRejectedValueOnce(createError());
        const { user } = renderLoginPage();

        await user.click(await getUserButton('alice'));
        await user.type(await screen.findByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(getSignInButton());

        expect(await screen.findByRole('alert')).toHaveTextContent(message);
        expect(screen.getByLabelText('translated:LabelPassword')).toHaveValue(TYPED_TEXT);
        expect(screen.getByLabelText('translated:LabelPassword')).not.toHaveAttribute('aria-invalid');
        // The focus stays on the button, so the login can be retried right away
        expect(getSignInButton()).toHaveFocus();
        expect(getSignInButton()).not.toHaveAttribute('aria-disabled');
        expect(completeLogin).not.toHaveBeenCalled();
    });

    it('does not log the password of failed logins', async () => {
        userApi.getPublicUsers.mockResolvedValue({ data: [] });
        authenticationApi.authenticateUserByName.mockRejectedValueOnce(httpError(500, {
            data: JSON.stringify({ Username: 'alice', Pw: TYPED_TEXT })
        } as InternalAxiosRequestConfig));
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'alice');
        await user.type(screen.getByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(screen.getByRole('button', { name: 'translated:ButtonSignIn' }));

        await screen.findByRole('alert');
        expect(console.error).toHaveBeenCalled();
        expect(getLoggedErrors()).toContain('Request failed with status code 500');
        expect(getLoggedErrors()).not.toContain(TYPED_TEXT);
    });

    it('keeps the password when completing a manual login fails', async () => {
        userApi.getPublicUsers.mockResolvedValue({ data: [] });
        vi.mocked(completeLogin).mockRejectedValueOnce(new Error('completeLogin failed'));
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'alice');
        await user.type(screen.getByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(screen.getByRole('button', { name: 'translated:ButtonSignIn' }));

        // The credentials were accepted, so the message must not send the user back to their password
        expect(await screen.findByRole('alert')).toHaveTextContent('translated:MessageSignInNotCompleted');
        expect(screen.getByLabelText('translated:LabelPassword')).toHaveValue(TYPED_TEXT);
        expect(screen.getByLabelText('translated:LabelPassword')).not.toHaveAttribute('aria-invalid');
        expect(getSignInButton()).not.toHaveAttribute('aria-disabled');
    });

    it('clears the password and reports an incorrect password for a selected user', async () => {
        authenticationApi.authenticateUserByName.mockRejectedValueOnce(httpError(401));
        const { user } = renderLoginPage();

        await user.click(await getUserButton('alice'));
        await user.type(await screen.findByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(getSignInButton());

        const password = screen.getByLabelText('translated:LabelPassword');
        await waitFor(() => expect(password).toHaveValue(''));
        expect(password).toHaveFocus();
        expect(password).toHaveAttribute('aria-invalid', 'true');
        expect(password).toHaveAccessibleDescription('translated:MessageInvalidPassword');
        // The focused password announces the message, so it is not announced twice
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(completeLogin).not.toHaveBeenCalled();
    });

    it('clears the password and shows the error in the form for invalid credentials', async () => {
        userApi.getPublicUsers.mockResolvedValue({ data: [] });
        authenticationApi.authenticateUserByName.mockRejectedValueOnce(httpError(401));
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'alice');
        await user.type(screen.getByLabelText('translated:LabelPassword'), TYPED_TEXT);
        await user.click(getSignInButton());

        const password = screen.getByLabelText('translated:LabelPassword');
        await waitFor(() => expect(password).toHaveValue(''));
        expect(password).toHaveFocus();
        expect(password).toHaveAccessibleDescription('translated:MessageIncorrectUsernameOrPassword');
        expect(screen.getByLabelText(/translated:LabelUsername/)).toHaveAccessibleDescription('translated:MessageIncorrectUsernameOrPassword');
        expect(completeLogin).not.toHaveBeenCalled();
    });

    it('keeps the focus on the sign in button while logging in', async () => {
        userApi.getPublicUsers.mockResolvedValue({ data: [] });
        const login = deferred<void>();
        vi.mocked(completeLogin).mockReturnValueOnce(login.promise);
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'alice');
        await user.click(getSignInButton());
        await waitFor(() => expect(completeLogin).toHaveBeenCalledOnce());

        expect(getSignInButton()).toHaveFocus();
        expect(getSignInButton()).toHaveAttribute('aria-disabled', 'true');
        expect(getSignInButton().closest('form')).toHaveAttribute('aria-busy', 'true');
        expect(screen.getByLabelText('translated:LabelPassword')).toHaveAttribute('readonly');
        // Leaving the page is not possible while the login is in progress
        expect(screen.getByRole('button', { name: 'translated:ButtonForgotPassword' })).toBeDisabled();

        login.resolve();
    });

    it('enables leaving the page again when the login fails', async () => {
        userApi.getPublicUsers.mockResolvedValue({ data: [] });
        const login = deferred<never>();
        vi.mocked(completeLogin).mockReturnValueOnce(login.promise);
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'alice');
        await user.click(getSignInButton());
        await waitFor(() => expect(completeLogin).toHaveBeenCalledOnce());
        const forgotPassword = screen.getByRole('button', { name: 'translated:ButtonForgotPassword' });
        expect(forgotPassword).toBeDisabled();

        login.reject(new Error('completeLogin failed'));

        await waitFor(() => expect(forgotPassword).toBeEnabled());
        expect(screen.getByRole('alert')).toHaveTextContent('translated:MessageSignInNotCompleted');
    });

    it('focuses the manual login button when the manual form is cancelled', async () => {
        const { user } = renderLoginPage();

        await user.click(await screen.findByRole('button', { name: 'translated:ButtonSignInWithUsername' }));
        await user.click(screen.getByRole('button', { name: 'translated:ButtonBack' }));

        expect(screen.getByRole('button', { name: 'translated:ButtonSignInWithUsername' })).toHaveFocus();
    });

    it('focuses the selected user when the form of the user is cancelled', async () => {
        const { user } = renderLoginPage();

        await user.click(await getUserButton('alice'));
        await expectSelectedUserForm('alice');
        await user.click(screen.getByRole('button', { name: 'translated:ButtonChooseAnotherUser' }));

        expect(screen.getByRole('button', { name: userButtonName('alice') })).toHaveFocus();
    });

    it('focuses the manual login button when the selected user is no longer listed', async () => {
        const { user, queryClient } = renderLoginPage();

        await user.click(await getUserButton('alice'));
        await expectSelectedUserForm('alice');

        userApi.getPublicUsers.mockResolvedValue({ data: [ USERS[1] ] });
        await queryClient.invalidateQueries();
        await user.click(screen.getByRole('button', { name: 'translated:ButtonChooseAnotherUser' }));

        expect(await getUserButton('bob')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: userButtonName('alice') })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'translated:ButtonSignInWithUsername' })).toHaveFocus();
    });

    it('keeps the same title when a user is selected', async () => {
        const { user } = renderLoginPage();

        expect(await screen.findByRole('heading', { level: 1, name: 'translated:HeaderSignIn' })).toBeInTheDocument();

        await user.click(await getUserButton('alice'));
        await expectSelectedUserForm('alice');

        expect(screen.getByRole('heading', { level: 1, name: 'translated:HeaderSignIn' })).toBeInTheDocument();
    });

    it('announces the loading state while the users are loading', async () => {
        const users = deferred<{ data: UserDto[] }>();
        userApi.getPublicUsers.mockReturnValueOnce(users.promise);
        renderLoginPage();

        expect(await screen.findByRole('status')).toHaveTextContent('translated:Loading');
        expect(screen.queryByRole('button', { name: 'translated:ButtonSignIn' })).not.toBeInTheDocument();

        users.resolve({ data: USERS });

        expect(await getUserButton('alice')).toBeInTheDocument();
        // The region stays in place so a later change is announced, but it has nothing to say any more
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('shows an error when the public users cannot be loaded, and loads them again when retrying', async () => {
        userApi.getPublicUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { user } = renderLoginPage();

        expect(await screen.findByRole('alert')).toHaveTextContent('translated:MessageServerUnreachable');
        // The server is reachable for all the page knows, so signing in with a username is still possible
        expect(screen.getByLabelText(/translated:LabelUsername/)).toBeInTheDocument();
        expect(getSignInButton()).toBeEnabled();

        await user.click(await findRetryButton());

        expect(await getUserButton('alice')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('ends the retry when the server resolves to a new api for the same address', async () => {
        // The api is created again on every request, so retrying resolves a different api with the same query keys
        vi.mocked(ServerConnections.getApi).mockImplementation(() => ({ ...API }) as never);
        userApi.getPublicUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { user } = renderLoginPage();

        await user.click(await findRetryButton());

        expect(await getUserButton('alice')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('gives the page a new server of its own when retrying resolves a different one', async () => {
        // The server was not requested, so it is the last used one, which changed since (such as in another tab)
        userApi.getPublicUsers.mockRejectedValueOnce(new Error('Network Error'));
        const { user } = renderLoginPage();

        await user.type(await screen.findByLabelText(/translated:LabelUsername/), 'typed');
        expect(await screen.findByRole('alert')).toHaveTextContent('translated:MessageServerUnreachable');

        vi.mocked(ServerConnections.getApi).mockReturnValue(OTHER_API as never);
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: OTHER_SERVER_ID } as never);
        await user.click(await findRetryButton());

        // The page of the other server starts over, instead of carrying over what was typed or the failure
        expect(await getUserButton('alice')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'translated:ButtonSignInWithUsername' }));
        expect(screen.getByLabelText(/translated:LabelUsername/)).toHaveValue('');

        // Signing in goes to the other server
        otherAuthenticationApi.authenticateUserByName.mockResolvedValue({ data: { ...RESULT, ServerId: OTHER_SERVER_ID } });
        await user.type(screen.getByLabelText(/translated:LabelUsername/), 'alice');
        await user.click(getSignInButton());

        await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(
            { ...RESULT, ServerId: OTHER_SERVER_ID },
            OTHER_SERVER_ID
        ));
        expect(authenticationApi.authenticateUserByName).not.toHaveBeenCalled();
    });

    it('announces retrying and each repeated failure, since the alert does not change', async () => {
        const firstRetry = deferred<never>();
        const secondRetry = deferred<never>();
        userApi.getPublicUsers
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockReturnValueOnce(firstRetry.promise)
            .mockReturnValueOnce(secondRetry.promise);
        const { user } = renderLoginPage();

        const button = await findRetryButton();
        // The first failure is announced by the alert appearing, so the status has nothing to add
        const status = screen.getByRole('status');
        expect(status).toBeEmptyDOMElement();

        await user.click(button);
        expect(status).toHaveTextContent('translated:Loading');

        firstRetry.reject(new Error('Network Error'));

        await waitFor(() => expect(status).toHaveTextContent('translated:MessageServerUnreachable'));
        expect(button).toHaveFocus();

        await user.click(button);
        expect(status).toHaveTextContent('translated:Loading');

        secondRetry.reject(new Error('Network Error'));

        await waitFor(() => expect(status).toHaveTextContent('translated:MessageServerUnreachable'));
    });

    it('moves the focus to the first control of the card when retrying succeeds', async () => {
        userApi.getPublicUsers
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockResolvedValueOnce({ data: USERS });
        const { user } = renderLoginPage();

        await user.click(await findRetryButton());

        // The retry button is gone with the error, so the focus continues at the first user instead of the page
        expect(await getUserButton('alice')).toHaveFocus();
    });

    it('shows the loading state when the page is opened again after a failed load', async () => {
        const reload = deferred<{ data: UserDto[] }>();
        userApi.getPublicUsers
            .mockRejectedValueOnce(new Error('Network Error'))
            .mockReturnValueOnce(reload.promise);
        const { queryClient, unmount } = renderLoginPage();
        await screen.findByRole('alert');
        unmount();

        renderLoginPage('/login', [], queryClient);

        // The failure of the previous visit is not reported while the users are loaded again
        expect(await screen.findByRole('status')).toHaveTextContent('translated:Loading');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();

        reload.resolve({ data: USERS });

        expect(await getUserButton('alice')).toBeInTheDocument();
    });

    it('disables signing in without a server, and resolves the server again when retrying', async () => {
        vi.mocked(ServerConnections.getApi).mockReturnValue(undefined as never);
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue(undefined as never);
        const { user } = renderLoginPage();

        expect(await screen.findByRole('alert')).toHaveTextContent('translated:MessageServerUnreachable');
        expect(getSignInButton()).toBeDisabled();
        // Submitting the form does not report the failure a second time
        fireEvent.submit(getSignInButton());
        expect(screen.getAllByRole('alert')).toHaveLength(1);
        expect(authenticationApi.authenticateUserByName).not.toHaveBeenCalled();
        expect(userApi.getPublicUsers).not.toHaveBeenCalled();

        // The connection is restored
        vi.mocked(ServerConnections.getApi).mockReturnValue(API as never);
        vi.mocked(ServerConnections.getLastUsedServer).mockReturnValue({ Id: SERVER_ID } as never);
        await user.click(await findRetryButton());

        expect(await getUserButton('alice')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(userApi.getPublicUsers).toHaveBeenCalledOnce();
    });

    it('falls back to the last used server when the server is unknown', async () => {
        vi.mocked(ServerConnections.getApi).mockImplementation(serverId => {
            if (serverId) throw new TypeError('Cannot read properties of undefined');
            return API as never;
        });
        const { user } = renderLoginPage('/login?serverid=unknown');

        expect(await getUserButton('alice')).toBeInTheDocument();
        expect(ServerConnections.getApi).toHaveBeenLastCalledWith();

        await user.click(await getUserButton('alice'));
        await user.click(await screen.findByRole('button', { name: 'translated:ButtonSignIn' }));

        await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(RESULT, SERVER_ID));
    });
});
