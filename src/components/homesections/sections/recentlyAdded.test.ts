import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import type { ApiClient } from 'jellyfin-apiclient';
import { describe, expect, it, vi } from 'vitest';

import { loadRecentlyAdded } from './recentlyAdded';

// Regression test for #8498: the Recently Added sections must refresh when the played state of an item changes.

vi.mock('apps/legacy/features/libraries/api/useLatestMedia', () => ({ getLatestMediaQuery: vi.fn() }));
vi.mock('components/cardbuilder/cardBuilder', () => ({ default: {} }));
vi.mock('components/layoutManager', () => ({ default: { tv: false } }));
vi.mock('components/router/appRouter', () => ({ appRouter: { getRouteUrl: () => '#' } }));
vi.mock('lib/globalize', () => ({ default: { translate: (key: string) => key } }));
vi.mock('lib/jellyfin-apiclient/ServerConnections', () => ({ default: {} }));
vi.mock('utils/query/queryClient', () => ({ queryClient: {} }));

const userViews: BaseItemDto[] = [ { Id: 'library-id', Name: 'Movies', CollectionType: 'movies' } ];

describe('loadRecentlyAdded', () => {
    it.each([ true, false ])('should monitor played state changes (enableOverflow: %s)', enableOverflow => {
        const elem = document.createElement('div');

        loadRecentlyAdded(elem, {} as ApiClient, {} as UserDto, userViews, { enableOverflow });

        const itemsContainer = elem.querySelector('[is="emby-itemscontainer"]');
        expect(itemsContainer?.getAttribute('data-monitor')?.split(',')).toContain('markplayed');
    });
});
