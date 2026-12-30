import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import type { UserCredentials } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import ManualLoginForm from '@/apps/modern/features/session/components/ManualLoginForm';
import PublicUserList from '@/apps/modern/features/session/components/PublicUserList';
import ServerUnreachableAlert from '@/apps/modern/features/session/components/ServerUnreachableAlert';
import { useIdentifiedError } from '@/apps/modern/features/session/hooks/useIdentifiedError';
import { useLoginFlow } from '@/apps/modern/features/session/hooks/useLoginFlow';
import { useResolvedServer } from '@/apps/modern/features/session/hooks/useResolvedServer';
import { useServerRetry } from '@/apps/modern/features/session/hooks/useServerRetry';
import { type LoginFailure, SELECTED_USER_CREDENTIALS_FAILURE } from '@/apps/modern/features/session/utils/loginFailure';
import type { ServerApi } from '@/apps/modern/features/session/utils/serverApi';
import { getTargetUrl } from '@/apps/modern/features/session/utils/targetUrl';
import { VISUALLY_HIDDEN_STYLE } from '@/apps/modern/utils/visuallyHidden';
import { appHost } from '@/components/apphost';
import LoadingComponent from '@/components/loading/LoadingComponent';
import Page from '@/components/Page';
import { AppFeature } from '@/constants/appFeature';
import globalize from '@/lib/globalize';
import { selectServer } from '@/utils/dashboard';

const CARD_SX = { width: '100%', p: { xs: 2, sm: 3 } };
/** Keeps the login controls at a consistent width when the card is widened for the user grid */
const COLUMN_SX = { width: '100%', maxWidth: '25rem' };
// The user grid fits two columns in the narrow card; widen it only when more are needed
const NARROW_CARD_MAX_USERS = 2;

/** What the card shows: the user list, or the form to sign in manually, with the selected user if there is one */
type LoginView =
    | {
        isFormOpen: false
        /** Set when the form was cancelled, to return the focus to where the form was opened from */
        returnFocus?: {
            /** The id of the listed user that was selected, or undefined to focus the manual login button */
            userId?: string
        }
    }
    | { isFormOpen: true, selectedUser?: UserDto };

const USER_LIST_VIEW: LoginView = { isFormOpen: false };

interface ServerLoginProps {
    server?: ServerApi
    /** Resolves the requested server again when retrying. A different server replaces this page */
    resolveServer: () => { server?: ServerApi, hasOwnPage: boolean }
    targetUrl: string
}

/** The login page of one server. It is mounted again when the server changes, which discards all of its state. */
const ServerLogin = ({
    server,
    resolveServer,
    targetUrl
}: ServerLoginProps) => {
    const navigate = useNavigate();
    const cardRef = useRef<HTMLDivElement>(null);
    const manualLoginButtonRef = useRef<HTMLButtonElement>(null);

    const {
        api,
        users,
        isUsersLoading,
        isRetrying,
        hasRetried,
        isServerUnreachable,
        retry
    } = useServerRetry(server, resolveServer, cardRef);

    const { isLoggingIn, login } = useLoginFlow(server, targetUrl);

    const [ view, setView ] = useState<LoginView>(USER_LIST_VIEW);
    const { error: loginError, showError: showLoginError, clearError: clearLoginError } = useIdentifiedError<LoginFailure>();

    const hasPublicUsers = !!users?.length;
    const isWideCard = (users?.length ?? 0) > NARROW_CARD_MAX_USERS;
    const isManualFormVisible = view.isFormOpen || !hasPublicUsers;
    const selectedUser = view.isFormOpen ? view.selectedUser : undefined;
    const returnFocusUserId = view.isFormOpen ? undefined : view.returnFocus?.userId;

    useEffect(() => {
        // Return the focus to the manual login button after the form is cancelled, since the focused button was
        // removed. The user list focuses the selected user itself
        if (!view.isFormOpen && view.returnFocus && !view.returnFocus.userId) {
            manualLoginButtonRef.current?.focus();
        }
    }, [ view ]);

    const onManualLoginSubmit = (credentials: UserCredentials) => {
        void login(credentials).then(failure => {
            if (!failure) return;

            // The username of a selected user is known to exist, so only the password can be wrong
            showLoginError(selectedUser && failure.kind === 'credentials' ?
                SELECTED_USER_CREDENTIALS_FAILURE :
                failure);
        });
    };

    const onUserSelect = (user: UserDto) => {
        const username = user.Name ?? undefined;
        clearLoginError();

        // Servers before 12.0 report which users have no password, so those are signed in right away.
        // Newer servers no longer provide this and always report true (the property is deprecated).
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        if (user.HasPassword === false && username) {
            void login({ username, password: '' }).then(failure => {
                if (!failure) return;

                // Open the form to show the failure. When the user has a password after all, it is asked for
                // without reporting the attempt
                setView({ isFormOpen: true, selectedUser: user });
                if (failure.kind !== 'credentials') showLoginError(failure);
            });
            return;
        }

        setView({ isFormOpen: true, selectedUser: user });
    };

    const onManualLoginClick = () => {
        clearLoginError();
        setView({ isFormOpen: true });
    };

    const onManualLoginCancel = () => {
        const userId = selectedUser?.Id;
        clearLoginError();
        // The user is only focused when listed, which the list does when it is mounted again
        setView({
            isFormOpen: false,
            returnFocus: { userId: userId && users?.some(user => user.Id === userId) ? userId : undefined }
        });
    };

    return (
        <Page
            id='loginPage'
            className='mainAnimatedPage standalonePage'
            backDropType={[ 'splashscreen' ]}
            isBackButtonEnabled={false}
        >
            <Box
                className='padded-left padded-right padded-bottom-page'
                // border-box keeps the padded-* gutters inside the full width on small screens
                sx={{ maxWidth: '50rem', mx: 'auto', my: 'auto', width: '100%', boxSizing: 'border-box' }}
            >
                <Stack spacing={3} alignItems='center'>
                    <Typography
                        variant='h1'
                        textAlign='center'
                        // The theme's light h1 is hard to read over the backdrop and ties with the selected user's name
                        sx={{ fontWeight: 500 }}
                    >
                        {globalize.translate('HeaderSignIn')}
                    </Typography>

                    {isUsersLoading && <LoadingComponent />}
                    {/* Announces the loading state (the spinner has no label), a retry and its failure, which leaves
                        the alert unchanged. Stays mounted, since changed text is announced more reliably than added */}
                    <Box component='span' role='status' sx={VISUALLY_HIDDEN_STYLE}>
                        {isUsersLoading || isRetrying ?
                            globalize.translate('Loading') :
                            hasRetried && isServerUnreachable && globalize.translate('MessageServerUnreachable')}
                    </Box>

                    {!isUsersLoading && (
                        <Paper ref={cardRef} sx={{ ...CARD_SX, maxWidth: isWideCard ? '40rem' : '25rem' }}>
                            <Stack spacing={2} alignItems='center'>
                                {isServerUnreachable && (
                                    <ServerUnreachableAlert sx={COLUMN_SX} isRetrying={isRetrying} onRetry={retry} />
                                )}

                                {isManualFormVisible ? (
                                    <Box sx={COLUMN_SX}>
                                        <ManualLoginForm
                                            // Remount when a different user is selected to reset the form
                                            key={selectedUser?.Id ?? 'manual'}
                                            user={selectedUser}
                                            api={api}
                                            isSubmitting={isLoggingIn}
                                            // Without a server, signing in would only fail with the same message
                                            disabled={!api}
                                            error={loginError}
                                            onSubmit={onManualLoginSubmit}
                                            onCancel={hasPublicUsers ? onManualLoginCancel : undefined}
                                        />
                                    </Box>
                                ) : (
                                    <>
                                        <PublicUserList
                                            api={api}
                                            users={users ?? []}
                                            disabled={isLoggingIn}
                                            focusUserId={returnFocusUserId}
                                            onUserSelect={onUserSelect}
                                        />

                                        <Box sx={COLUMN_SX}>
                                            <Button
                                                variant='outlined'
                                                size='large'
                                                fullWidth
                                                ref={manualLoginButtonRef}
                                                disabled={isLoggingIn}
                                                onClick={onManualLoginClick}
                                            >
                                                {globalize.translate('ButtonSignInWithUsername')}
                                            </Button>
                                        </Box>
                                    </>
                                )}

                                <Divider flexItem />

                                <Stack spacing={0.5} sx={COLUMN_SX}>
                                    {/* Leaving the page would abandon the login in progress */}
                                    <Button variant='text' disabled={isLoggingIn} onClick={() => navigate('/forgotpassword')}>
                                        {globalize.translate('ButtonForgotPassword')}
                                    </Button>

                                    {appHost.supports(AppFeature.MultiServer) && (
                                        <Button variant='text' disabled={isLoggingIn} onClick={() => selectServer()}>
                                            {globalize.translate('ButtonChangeServer')}
                                        </Button>
                                    )}
                                </Stack>
                            </Stack>
                        </Paper>
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

/**
 * The login page. The state of the page belongs to the server it was started for, so a different server gets
 * a page of its own. Servers are told apart by their resolved id: a missing id that falls back to the last used
 * server, or a request that resolves to the same server, is not a change. This includes retrying, which resolves
 * the server again.
 */
export const LoginPage = () => {
    const [ searchParams ] = useSearchParams();
    const serverId = searchParams.get('serverid') ?? undefined;
    const targetUrl = getTargetUrl(searchParams.get('url'));
    const { server, pageKey, resolveAgain } = useResolvedServer(serverId);

    return (
        <ServerLogin
            key={pageKey}
            server={server}
            resolveServer={resolveAgain}
            targetUrl={targetUrl}
        />
    );
};

export default LoginPage;
