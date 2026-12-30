import { describe, expect, it } from 'vitest';

import { getRequestFailure, isTransientRequestError } from '@/apps/modern/features/session/utils/requestFailure';
import { httpError, networkError, timeoutError } from '@/test/axiosErrors';

describe('getRequestFailure', () => {
    it.each([
        [ 'a network error', networkError() ],
        [ 'a timeout', timeoutError() ],
        [ 'a request timeout response', httpError(408) ],
        [ 'a rate limit response', httpError(429) ],
        [ 'a server error', httpError(500) ],
        [ 'a bad gateway', httpError(502) ],
        [ 'an unavailable server', httpError(503) ]
    ])('treats %s as unreachable', (_, error) => {
        expect(getRequestFailure(error)).toBe('unreachable');
        expect(isTransientRequestError(error)).toBe(true);
    });

    it('distinguishes unauthorized and not found responses', () => {
        expect(getRequestFailure(httpError(401))).toBe('unauthorized');
        expect(getRequestFailure(httpError(404))).toBe('not-found');
        expect(isTransientRequestError(httpError(401))).toBe(false);
        expect(isTransientRequestError(httpError(404))).toBe(false);
    });

    it.each([
        [ 'a bad request', httpError(400) ],
        [ 'a forbidden response', httpError(403) ],
        [ 'a plain error', new Error('Malformed response') ],
        [ 'a non-error value', 'oops' ],
        [ 'undefined', undefined ]
    ])('treats %s as a plain failure', (_, error) => {
        expect(getRequestFailure(error)).toBe('failed');
        expect(isTransientRequestError(error)).toBe(false);
    });
});
