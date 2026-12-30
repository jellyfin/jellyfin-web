import type { AuthenticationResult } from '@jellyfin/sdk/lib/generated-client/models/authentication-result';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { type UserCredentials, useAuthenticateUserByName } from '@/apps/modern/features/session/api/useAuthenticateUserByName';
import { completeLogin } from '@/apps/modern/features/session/utils/completeLogin';
import { toLoggableError } from '@/apps/modern/features/session/utils/loggableError';
import { COMPLETION_FAILURE, getLoginFailure, type LoginFailure } from '@/apps/modern/features/session/utils/loginFailure';
import type { ServerApi } from '@/apps/modern/features/session/utils/serverApi';

/**
 * Signs in and navigates to the target url. Only one login runs at a time. A login that is still running when
 * the page goes away (such as when the server changes) is abandoned up to the moment its credentials are applied,
 * which can not be undone. After that, the login is only not navigated.
 * @param server The server to sign in to.
 * @param targetUrl Where to navigate after signing in.
 */
export const useLoginFlow = (server: ServerApi | undefined, targetUrl: string) => {
    const navigate = useNavigate();
    const { mutateAsync: authenticateUserByName } = useAuthenticateUserByName(server?.api);
    // Covers both the authentication and completing the login, so the controls stay disabled until navigating away.
    // The ref guards against re-entry before the state update is rendered.
    const [ isLoggingIn, setIsLoggingIn ] = useState(false);
    const isLoggingInRef = useRef(false);
    const isMountedRef = useRef(false);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    /** Marks a login as in progress. Returns false if another login is already in progress. */
    const startLogin = () => {
        if (isLoggingInRef.current) return false;

        isLoggingInRef.current = true;
        setIsLoggingIn(true);
        return true;
    };

    const endLogin = useCallback(() => {
        isLoggingInRef.current = false;
        setIsLoggingIn(false);
    }, []);

    /**
     * Completes the login and navigates to the target url. Returns the failure when it could not be completed,
     * so the caller can report it where the login was started.
     */
    const finishLogin = async (
        result: AuthenticationResult,
        expectedServerId: string | undefined
    ): Promise<LoginFailure | undefined> => {
        // Nothing is awaited between this check and applying the credentials, so a page that is gone by now never
        // applies them
        if (!isMountedRef.current) return;

        try {
            await completeLogin(result, expectedServerId);
        } catch (error) {
            console.error('[LoginPage] unable to complete the login', toLoggableError(error));
            endLogin();
            return COMPLETION_FAILURE;
        }

        if (!isMountedRef.current) return;

        // The login stays in progress so the controls are not re-enabled while navigating away
        navigate(targetUrl, { replace: true });
        return undefined;
    };

    return {
        isLoggingIn,

        /**
         * Authenticates and completes the login. Returns the failure to show, or undefined when the login
         * succeeded or another login is already in progress.
         */
        login: async (credentials: UserCredentials): Promise<LoginFailure | undefined> => {
            if (!startLogin()) return undefined;

            // Keep the server the request is made to, in case the requested server changes during the login
            const expectedServerId = server?.serverId;

            let result: AuthenticationResult;
            try {
                result = await authenticateUserByName(credentials);
            } catch (error) {
                endLogin();

                const failure = getLoginFailure(error);
                if (failure.kind !== 'credentials' && failure.kind !== 'unauthorized') {
                    console.error('[LoginPage] login failed', toLoggableError(error));
                }
                return failure;
            }

            // The credentials were valid, so the password is kept if completing the login fails
            return finishLogin(result, expectedServerId);
        }
    };
};
