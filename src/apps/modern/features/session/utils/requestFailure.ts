import { isAxiosError } from 'axios';

/** Why a request failed, as far as the error can tell. */
export type RequestFailure =
    /** The server could not be reached or failed to handle the request. The failure may be temporary */
    | 'unreachable'
    /** The server answered 401 */
    | 'unauthorized'
    /** The server answered 404 */
    | 'not-found'
    /** The request failed for another reason, such as a malformed response */
    | 'failed';

const HTTP_REQUEST_TIMEOUT = 408;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_SERVER_ERROR = 500;

/**
 * Classifies the error of a request. A request error without a response (network error, timeout) or with a
 * server error is treated as unreachable, since the next request may succeed.
 */
export const getRequestFailure = (error: unknown): RequestFailure => {
    if (!isAxiosError(error)) return 'failed';

    const status = error.response?.status;
    if (
        status === undefined
        || status >= HTTP_SERVER_ERROR
        || status === HTTP_REQUEST_TIMEOUT
        || status === HTTP_TOO_MANY_REQUESTS
    ) {
        return 'unreachable';
    }
    if (status === HTTP_UNAUTHORIZED) return 'unauthorized';
    if (status === HTTP_NOT_FOUND) return 'not-found';
    return 'failed';
};

/** Whether the request failed for a reason that may be temporary, so it is worth retrying. */
export const isTransientRequestError = (error: unknown) => getRequestFailure(error) === 'unreachable';
