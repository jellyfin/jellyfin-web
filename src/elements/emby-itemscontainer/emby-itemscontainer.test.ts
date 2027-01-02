import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { REFRESH_DELAY_MS, USER_DATA_REFRESH_DELAY_MS } from './constants';

// Regression tests for #8498 and #8543: a refresh after a user data change must not be postponed by a background change
// with a longer delay.

vi.mock('webcomponents.js/webcomponents-lite', () => ({}));
vi.mock('sortablejs', () => ({ default: {} }));
vi.mock('components/focusManager', () => ({ default: {} }));
vi.mock('components/images/imageLoader', () => ({ default: {} }));
vi.mock('components/layoutManager', () => ({ default: {} }));
vi.mock('components/loading/loading', () => ({ default: {} }));
vi.mock('components/playback/playbackmanager', () => ({ playbackManager: {} }));
vi.mock('components/shortcuts', () => ({ default: {} }));
vi.mock('lib/jellyfin-apiclient', () => ({ ServerConnections: {} }));
vi.mock('scripts/browser', () => ({ default: {} }));
vi.mock('scripts/inputManager', () => ({ default: {} }));

interface ItemsContainer {
    paused: boolean
    refreshItems: () => void
    notifyRefreshNeeded: (isInForeground?: boolean, delayMs?: number) => void
}

describe('emby-itemscontainer', () => {
    let prototype: Pick<ItemsContainer, 'notifyRefreshNeeded'>;
    let itemsContainer: ItemsContainer;

    beforeAll(async () => {
        const registerElement = vi.fn();
        Object.defineProperty(document, 'registerElement', { configurable: true, value: registerElement });

        await import('./emby-itemscontainer');

        prototype = registerElement.mock.calls[0][1].prototype;
    });

    beforeEach(() => {
        vi.useFakeTimers();

        itemsContainer = Object.assign(Object.create(prototype), {
            paused: false,
            refreshItems: vi.fn()
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe('notifyRefreshNeeded', () => {
        it('should not postpone a pending user data refresh for a background change', () => {
            itemsContainer.notifyRefreshNeeded(false, USER_DATA_REFRESH_DELAY_MS);
            itemsContainer.notifyRefreshNeeded(false, REFRESH_DELAY_MS);

            vi.advanceTimersByTime(USER_DATA_REFRESH_DELAY_MS);

            expect(itemsContainer.refreshItems).toHaveBeenCalledOnce();
        });
    });
});
