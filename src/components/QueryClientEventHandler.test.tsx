import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { playbackManager } from 'components/playback/playbackmanager';
import { EventType } from 'constants/eventType';
import Events from 'utils/events';

import QueryClientEventHandler from './QueryClientEventHandler';

// Regression tests for #8498 and #8543: the home sections (Continue Watching, Next Up and Recently Added) read cached
// queries, which must be invalidated whenever the user data of an item changes.

const USER_ID = 'user-id';

const mocks = vi.hoisted(() => {
    const state: { onUserDataChanged?: () => void, subscribedTypes?: unknown[] } = {};
    const api = {
        subscribe: (types: unknown[], callback: () => void) => {
            state.subscribedTypes = types;
            state.onUserDataChanged = callback;
            return () => { /* no-op */ };
        }
    };
    // Must be referentially stable, otherwise the effects resubscribe on every render
    const apiContext = { api, user: { Id: 'user-id' } };
    return { apiContext, state };
});

vi.mock('hooks/useApi', () => ({
    useApi: () => mocks.apiContext
}));

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: {}
}));

const USER_DATA_QUERY_KEYS: QueryKey[] = [
    [ 'User', USER_ID, 'Items', 'item-id' ],
    [ 'User', USER_ID, 'ResumeItems', { userId: USER_ID } ],
    [ 'User', USER_ID, 'NextUp', { userId: USER_ID } ],
    [ 'User', USER_ID, 'LatestMedia', { userId: USER_ID } ]
];

const UNRELATED_QUERY_KEY: QueryKey = [ 'User', USER_ID, 'Views' ];

describe('QueryClientEventHandler', () => {
    let queryClient: QueryClient;

    const isInvalidated = (queryKey: QueryKey) => queryClient.getQueryState(queryKey)?.isInvalidated;

    beforeEach(() => {
        queryClient = new QueryClient({
            defaultOptions: { queries: { gcTime: Infinity, retry: false } }
        });

        for (const queryKey of [ ...USER_DATA_QUERY_KEYS, UNRELATED_QUERY_KEY ]) {
            queryClient.setQueryData(queryKey, []);
        }

        render(
            <QueryClientProvider client={queryClient}>
                <QueryClientEventHandler />
            </QueryClientProvider>
        );
    });

    afterEach(() => {
        queryClient.clear();
        mocks.state.onUserDataChanged = undefined;
        mocks.state.subscribedTypes = undefined;
    });

    describe.each([
        [ 'the REFRESH_NEEDED event', () => Events.trigger(document, EventType.REFRESH_NEEDED) ],
        [ 'a UserDataChanged message', () => mocks.state.onUserDataChanged?.() ],
        [ 'the playback stop report', () => Events.trigger(playbackManager, 'reportplayback', [ true, 'reportPlaybackStopped' ]) ]
    ])('on %s', (_, trigger) => {
        it.each(USER_DATA_QUERY_KEYS.map(queryKey => ({ queryKey })))('should invalidate $queryKey', ({ queryKey }) => {
            trigger();

            expect(isInvalidated(queryKey)).toBe(true);
        });

        it('should not invalidate unrelated queries', () => {
            trigger();

            expect(isInvalidated(UNRELATED_QUERY_KEY)).toBe(false);
        });
    });

    it('should subscribe to UserDataChanged messages', () => {
        expect(mocks.state.subscribedTypes).toEqual([ OutboundWebSocketMessageType.UserDataChanged ]);
    });

    it.each([
        [ 'a progress report', [ true, 'reportPlaybackProgress' ] ],
        [ 'a stop report for a non-server item', [ false ] ]
    ])('should not invalidate on %s', (_, args) => {
        Events.trigger(playbackManager, 'reportplayback', args);

        for (const queryKey of USER_DATA_QUERY_KEYS) {
            expect(isInvalidated(queryKey)).toBe(false);
        }
    });
});
