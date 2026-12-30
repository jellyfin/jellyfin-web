/**
 * How long a request to sign in may take before it is given up on, in milliseconds. A request that never
 * answers would otherwise keep the page disabled, or the Quick Connect dialog open without a way out. A timeout
 * has no response, so it is reported as the server being unreachable.
 */
export const SIGN_IN_REQUEST_TIMEOUT = 20_000;
