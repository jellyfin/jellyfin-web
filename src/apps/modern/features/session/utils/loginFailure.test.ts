import { describe, expect, it } from 'vitest';

import {
    COMPLETION_FAILURE,
    CONNECTION_FAILURE,
    FAILURES_BY_STATUS,
    getLoginFailure,
    LOGIN_FAILURE
} from '@/apps/modern/features/session/utils/loginFailure';
import { httpError, networkError } from '@/test/axiosErrors';

describe('getLoginFailure', () => {
    it('reports invalid credentials for an unauthorized response', () => {
        expect(getLoginFailure(httpError(401))).toBe(FAILURES_BY_STATUS[401]);
        expect(getLoginFailure(httpError(401)).kind).toBe('credentials');
    });

    it('reports an unauthorized user for a forbidden response', () => {
        expect(getLoginFailure(httpError(403))).toBe(FAILURES_BY_STATUS[403]);
        expect(getLoginFailure(httpError(403)).kind).toBe('unauthorized');
    });

    it.each([
        [ 'a network error', networkError() ],
        [ 'a server error', httpError(500) ],
        [ 'a rate limit response', httpError(429) ]
    ])('reports %s as the server being unreachable', (_, error) => {
        expect(getLoginFailure(error)).toBe(CONNECTION_FAILURE);
    });

    it.each([
        [ 'a bad request', httpError(400) ],
        [ 'a not found response', httpError(404) ],
        [ 'a plain error', new Error('oops') ],
        [ 'undefined', undefined ]
    ])('reports %s as a failed login', (_, error) => {
        expect(getLoginFailure(error)).toBe(LOGIN_FAILURE);
    });

    it('does not treat the completion failure as a server failure', () => {
        expect(COMPLETION_FAILURE.kind).toBe('incomplete');
    });
});
