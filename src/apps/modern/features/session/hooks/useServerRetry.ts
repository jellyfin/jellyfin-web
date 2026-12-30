import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type RefObject, useEffect, useRef, useState } from 'react';

import type { ServerApi } from '@/apps/modern/features/session/utils/serverApi';
import { getPublicUsersQuery } from '@/hooks/api/usePublicUsers';

/** The first control of the card: the user filter, a user or the username field. Skips the hidden username input */
const FIRST_CONTROL_SELECTOR = 'input:not([tabindex="-1"]), button:not([disabled])';
/**
 * How long a retry is in progress when there is no server to retry with. Long enough for the loading state to be
 * noticed by assistive technology, so the repeated failure is announced after it.
 */
const UNRESOLVED_SERVER_RETRY_DURATION = 300;

/**
 * Loads the public users of the server, and retries when that fails. The page is mounted again when the server
 * changes, so nothing here outlives the server it was started for.
 * @param server The server resolved for the request, if any.
 * @param resolveServer Resolves the requested server again when retrying, in case the connection was restored
 * meanwhile. It tells whether the server has a page of its own, which replaces this page, so there is nothing to retry.
 * @param cardRef The card with the login controls, which takes the focus when a retry removes the retry button.
 */
export const useServerRetry = (
    server: ServerApi | undefined,
    resolveServer: () => { server?: ServerApi, hasOwnPage: boolean },
    cardRef: RefObject<HTMLElement>
) => {
    const queryClient = useQueryClient();

    // The user is not signed in yet, so the api from useApi is not available
    // Whether the users are loaded again after a failed load. Kept here instead of being derived from the query,
    // which remembers its failures in the cache: a page mounted again after a failure would otherwise show the
    // failure, with the retry in progress, while its first load is still running
    const [ isRetrying, setIsRetrying ] = useState(false);
    // Whether the current failure was retried. The alert announces a failure when it appears, but it stays in place
    // over a failed retry (with the focused retry button in it), so repeated failures are announced by the status
    const [ hasRetried, setHasRetried ] = useState(false);
    const wasRetryingRef = useRef(false);
    const unresolvedServerRetryRef = useRef<ReturnType<typeof setTimeout>>();

    const api = server?.api;
    const {
        data: users,
        isPending: isUsersPending,
        isFetching: isUsersFetching,
        isError: isUsersError
    } = useQuery(getPublicUsersQuery(api));

    // Loading the users again puts the query back to pending until it settles. While retrying, the error and its
    // retry button stay in place instead of being replaced with the loading indicator
    const hasUsersLoadFailed = isUsersError || isRetrying;
    const isUsersLoading = isUsersPending && isUsersFetching && !isRetrying;
    const isServerUnreachable = !api || hasUsersLoadFailed;

    useEffect(() => () => clearTimeout(unresolvedServerRetryRef.current), []);

    useEffect(() => {
        if (isRetrying) {
            wasRetryingRef.current = true;
            return;
        }
        if (!wasRetryingRef.current) return;
        wasRetryingRef.current = false;

        // A failed retry keeps the error and its button, and the focus with it
        if (isServerUnreachable) return;

        // The failure is over, so the next one is announced by the alert appearing again
        setHasRetried(false);
        // A successful retry removes the error, and the focused retry button with it. Unless the focus was moved
        // meanwhile, it continues at the first control of the card instead of falling back to the top of the page
        if (document.activeElement !== document.body) return;

        cardRef.current?.querySelector<HTMLElement>(FIRST_CONTROL_SELECTOR)?.focus();
    }, [ cardRef, isRetrying, isServerUnreachable ]);

    const retry = () => {
        // The button is not disabled while retrying (to keep its focus), so guard against repeated clicks here
        if (isRetrying) return;

        const { server: nextServer, hasOwnPage } = resolveServer();
        // The server turned out to be another one, which replaces this page. This page has nothing to retry
        if (hasOwnPage) return;

        setHasRetried(true);
        setIsRetrying(true);
        if (!nextServer) {
            // Without a server there is nothing to fetch, so the retry ends by itself. It still passes through the
            // loading state for a moment, so the status changes and the repeated failure is announced
            unresolvedServerRetryRef.current = setTimeout(() => setIsRetrying(false), UNRESOLVED_SERVER_RETRY_DURATION);
            return;
        }
        // Fetch the server's data again even when it is cached, whether or not the server changed. A fetch that is
        // already running (such as the first load of a newly resolved server) is joined instead of repeated. The
        // retry is over once every fetch has settled, whatever the outcome
        void Promise.allSettled([
            queryClient.query({ ...getPublicUsersQuery(nextServer.api), staleTime: 0 })
        ]).finally(() => setIsRetrying(false));
    };

    return {
        api,
        users,
        isUsersLoading,
        isRetrying,
        hasRetried,
        isServerUnreachable,
        retry
    };
};
