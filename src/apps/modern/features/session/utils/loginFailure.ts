import { isAxiosError } from 'axios';

import { getRequestFailure } from '@/apps/modern/features/session/utils/requestFailure';

export interface LoginFailure {
    /**
     * Credential errors clear the password, mark the fields invalid and move the focus to the password,
     * which announces the message. Other errors keep the password and are announced by the message itself.
     * An incomplete login is one the server accepted, but that could not be completed on this device. A failed
     * login is one the server rejected for another reason.
     */
    kind: 'credentials' | 'unauthorized' | 'connection' | 'incomplete' | 'failed'
    messageKey: string
}

/** Login failures reported by the server, by HTTP status */
export const FAILURES_BY_STATUS: Partial<Record<number, LoginFailure>> = {
    401: { kind: 'credentials', messageKey: 'MessageIncorrectUsernameOrPassword' },
    403: { kind: 'unauthorized', messageKey: 'MessageUnauthorizedUser' }
};

/** Replaces the invalid credentials failure when a user was selected, since only the password was entered */
export const SELECTED_USER_CREDENTIALS_FAILURE: LoginFailure = { kind: 'credentials', messageKey: 'MessageInvalidPassword' };

export const CONNECTION_FAILURE: LoginFailure = { kind: 'connection', messageKey: 'MessageServerUnreachable' };
/** The server answered, but rejected the login for a reason other than the credentials */
export const LOGIN_FAILURE: LoginFailure = { kind: 'failed', messageKey: 'MessageSignInFailed' };
/** The server accepted the credentials, but the login could not be completed on this device */
export const COMPLETION_FAILURE: LoginFailure = { kind: 'incomplete', messageKey: 'MessageSignInNotCompleted' };

/**
 * Returns the failure to show for a failed authentication request. The server is only reported as unreachable
 * when there was no answer, or the answer says the failure may be temporary.
 */
export const getLoginFailure = (error: unknown): LoginFailure => {
    if (getRequestFailure(error) === 'unreachable') return CONNECTION_FAILURE;

    const status = isAxiosError(error) ? error.response?.status : undefined;
    return (status !== undefined && FAILURES_BY_STATUS[status]) || LOGIN_FAILURE;
};
