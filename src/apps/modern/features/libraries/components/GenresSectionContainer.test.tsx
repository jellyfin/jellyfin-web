import type { Api } from '@jellyfin/sdk';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { QueryKey } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import GenresSectionContainer from './GenresSectionContainer';

interface SectionContainerTestProps {
    itemsContainerProps?: { queryKey?: QueryKey };
    cardOptions?: { queryKey?: QueryKey };
}

const { sectionContainerMock, useApiMock } = vi.hoisted(() => ({
    sectionContainerMock: vi.fn<(props: SectionContainerTestProps) => null>(() => null),
    useApiMock: {
        api: {} as Api,
        serverId: 'server-1',
        user: { Id: 'user-1' } as UserDto
    }
}));

vi.mock('hooks/useApi', () => ({
    useApi: () => useApiMock
}));

vi.mock('components/common/SectionContainer', () => ({
    default: sectionContainerMock
}));

vi.mock('components/loading/LoadingComponent', () => ({
    default: () => null
}));

vi.mock('components/router/appRouter', () => ({
    appRouter: {
        getRouteUrl: vi.fn(() => '/genre')
    }
}));

vi.mock('apps/modern/features/libraries/hooks/api/useItems', () => ({
    useItems: vi.fn(() => ({
        isLoading: false,
        data: { Items: [] }
    })),
    getItemsQuery: (_api: unknown, params: unknown) => ({
        queryKey: [ 'Items', params ]
    })
}));

const itemType = [ BaseItemKind.Audio ];

describe('GenresSectionContainer', () => {
    beforeEach(() => {
        sectionContainerMock.mockClear();
    });

    it('passes a distinct row query key to the items container and cards', () => {
        render(
            <>
                <GenresSectionContainer
                    parentId='library-1'
                    collectionType={undefined}
                    itemType={itemType}
                    genre={{ Id: 'genre-1', Name: 'Rock' } as ItemDto}
                />
                <GenresSectionContainer
                    parentId='library-1'
                    collectionType={undefined}
                    itemType={itemType}
                    genre={{ Id: 'genre-2', Name: 'Jazz' } as ItemDto}
                />
            </>
        );

        expect(sectionContainerMock).toHaveBeenCalledTimes(2);
        const firstProps = sectionContainerMock.mock.calls[0][0];
        const secondProps = sectionContainerMock.mock.calls[1][0];
        const firstQueryKey = firstProps.itemsContainerProps?.queryKey;
        const secondQueryKey = secondProps.itemsContainerProps?.queryKey;

        expect(firstQueryKey).toEqual([
            'Items',
            expect.objectContaining({ genreIds: [ 'genre-1' ], userId: 'user-1' })
        ]);
        expect(secondQueryKey).toEqual([
            'Items',
            expect.objectContaining({ genreIds: [ 'genre-2' ], userId: 'user-1' })
        ]);
        expect(firstQueryKey).not.toEqual(secondQueryKey);
        expect(firstProps.cardOptions?.queryKey).toBe(firstQueryKey);
        expect(secondProps.cardOptions?.queryKey).toBe(secondQueryKey);
    });
});
