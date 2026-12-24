import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ItemsContainer, { type ItemsContainerProps } from './ItemsContainer';

const { apiSubscribeMock, subscribers, useApiMock } = vi.hoisted(() => {
    const subscriberMap = new Map<string, Array<() => void>>();
    const subscribe = vi.fn((types: string[], callback: () => void) => {
        for (const type of types) {
            const callbacks = subscriberMap.get(type) ?? [];
            callbacks.push(callback);
            subscriberMap.set(type, callbacks);
        }
        return vi.fn();
    });

    return {
        apiSubscribeMock: subscribe,
        subscribers: subscriberMap,
        useApiMock: {
            api: { subscribe },
            serverId: undefined,
            user: undefined
        }
    };
});

vi.mock('hooks/useApi', () => ({
    useApi: () => useApiMock
}));

vi.mock('apps/modern/features/libraries/hooks/api/useMovePlaylistItem', () => ({
    usePlaylistsMoveItemMutation: () => ({
        mutateAsync: vi.fn()
    })
}));

vi.mock('components/layoutManager', () => ({
    default: {
        desktop: false,
        mobile: false,
        tv: false
    }
}));

vi.mock('components/shortcuts', () => ({
    default: {
        onClick: vi.fn(),
        on: vi.fn(),
        off: vi.fn()
    }
}));

vi.mock('scripts/browser', () => ({
    default: {
        touch: false
    }
}));

vi.mock('utils/events', () => ({
    default: {
        on: vi.fn(),
        off: vi.fn()
    }
}));

vi.mock('utils/dom', () => ({
    default: {
        parentWithAttribute: vi.fn()
    }
}));

vi.mock('scripts/inputManager', () => ({
    default: {
        handleCommand: vi.fn()
    }
}));

vi.mock('components/images/imageLoader', () => ({
    default: {
        lazyChildren: vi.fn()
    }
}));

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: {}
}));

vi.mock('components/multiSelect/multiSelect', () => ({
    default: class MultiSelect {
        destroy = vi.fn();
        onContainerClick = vi.fn();
    }
}));

vi.mock('components/loading/loading', () => ({
    default: {
        show: vi.fn(),
        hide: vi.fn()
    }
}));

vi.mock('components/focusManager', () => ({
    default: {
        focus: vi.fn(),
        autoFocus: vi.fn()
    }
}));

function renderItemsContainer(props: ItemsContainerProps = {}) {
    const queryClient = new QueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, 'invalidateQueries');

    render(
        <QueryClientProvider client={queryClient}>
            <ItemsContainer {...props} />
        </QueryClientProvider>
    );

    return { invalidateQueriesSpy };
}

function dispatchUserDataChanged() {
    const callbacks = subscribers.get(OutboundWebSocketMessageType.UserDataChanged) ?? [];
    for (const callback of callbacks) {
        callback();
    }
}

describe('ItemsContainer', () => {
    beforeEach(() => {
        subscribers.clear();
        apiSubscribeMock.mockClear();
    });

    it('does not invalidate all queries when no queryKey is provided', () => {
        const { invalidateQueriesSpy } = renderItemsContainer();

        dispatchUserDataChanged();

        expect(invalidateQueriesSpy).not.toHaveBeenCalled();
    });

    it('invalidates the provided queryKey on user data changes', () => {
        const queryKey = [ 'Items', { genreIds: [ 'genre-1' ] } ];
        const { invalidateQueriesSpy } = renderItemsContainer({ queryKey });

        dispatchUserDataChanged();

        expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey });
    });
});
