import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { playbackManager } from 'components/playback/playbackmanager';
import type { ItemDto } from 'types/base/models/item-dto';
import { type LibraryViewSettings, ViewMode } from 'types/library';
import { LibraryTab } from 'types/libraryTab';

import ShuffleButton from './ShuffleButton';

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: {
        play: vi.fn(() => Promise.resolve()),
        shuffle: vi.fn()
    }
}));

vi.mock('apps/modern/features/libraries/hooks/useLibrary', () => ({
    useLibrary: () => ({
        itemsResult: { isPending: false, data: { TotalRecordCount: 50 } }
    })
}));

vi.mock('utils/items', () => ({
    getFiltersQuery: () => ({})
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

const library: ItemDto = { Id: 'library' };
const items: ItemDto[] = Array.from({ length: 50 }, (_, i) => ({ Id: `video-${i}` }));
const originalIds = items.map(({ Id }) => Id);

const libraryViewSettings: LibraryViewSettings = {
    ShowTitle: true,
    ShowYear: true,
    ViewMode: ViewMode.GridView,
    ImageType: ImageType.Primary,
    CardLayout: false,
    SortBy: [ItemSortBy.SortName],
    SortOrder: SortOrder.Ascending,
    StartIndex: 0
};

const clickShuffle = (viewType: LibraryTab, collectionType: CollectionType) => {
    render(
        <ShuffleButton
            item={library}
            items={items}
            viewType={viewType}
            collectionType={collectionType}
            hasFilters={false}
            isTextVisible
            libraryViewSettings={libraryViewSettings}
        />
    );
    fireEvent.click(screen.getByRole('button'));
};

describe('ShuffleButton', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('plays every loaded home video once, in a random order', () => {
        clickShuffle(LibraryTab.Videos, CollectionType.Homevideos);

        const [ options ] = vi.mocked(playbackManager.play).mock.calls[0] as unknown as [{ items: ItemDto[] }];
        const playedIds = options.items.map(({ Id }) => Id);

        expect(playedIds).not.toEqual(originalIds);
        expect(new Set(playedIds)).toEqual(new Set(originalIds));
        expect(playedIds).toHaveLength(originalIds.length);
        // The displayed list must keep its order
        expect(items.map(({ Id }) => Id)).toEqual(originalIds);
    });

    it('leaves unfiltered shuffle in other libraries to the playback manager', () => {
        clickShuffle(LibraryTab.Movies, CollectionType.Movies);

        expect(playbackManager.shuffle).toHaveBeenCalledWith(library);
        expect(playbackManager.play).not.toHaveBeenCalled();
    });
});
