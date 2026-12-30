import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

/** Creates the error of a request that was answered with an error status. */
export const httpError = (status: number, config: InternalAxiosRequestConfig = {} as InternalAxiosRequestConfig) => new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    { status, config } as AxiosResponse
);

/** Creates the error of a request that got no response, such as one to a server that is down. */
export const networkError = (config: InternalAxiosRequestConfig = {} as InternalAxiosRequestConfig) => new AxiosError(
    'Network Error',
    AxiosError.ERR_NETWORK,
    config
);

/** Creates the error of a request that was given up on after its timeout, which has no response. */
export const timeoutError = (timeout = 1000, config: InternalAxiosRequestConfig = {} as InternalAxiosRequestConfig) => new AxiosError(
    `timeout of ${timeout}ms exceeded`,
    AxiosError.ECONNABORTED,
    config
);
