import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { CardShape } from 'components/cardbuilder/utils/shape';
import { useApi } from '../../../../../hooks/useApi';
import { addSection, getCardOptionsFromType, getItemTypesFromCollectionType, getTitleFromType, isLivetv, sortSections } from '../utils/search';
import { usePeopleSearch } from './usePeopleSearch';
import { useStudiosSearch } from './useStudiosSearch';
import { useVideoSearch } from './useVideoSearch';
import { Section } from '../types';
import { useLiveTvSearch } from './useLiveTvSearch';
import { fetchItemsByType } from './fetchItemsByType';
import { useProgramsSearch } from './useProgramsSearch';
import { LIVETV_CARD_OPTIONS } from '../constants/liveTvCardOptions';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';

export const useSearchItems = (
    parentId?: string,
    collectionType?: CollectionType,
    searchTerm?: string
) => {
    const { data: artists, isLoading: isArtistsLoading } = usePeopleSearch(parentId, collectionType, searchTerm, { personTypes: [PersonKind.Artist, PersonKind.AlbumArtist] });
    const { data: people, isLoading: isPeopleLoading } = usePeopleSearch(parentId, collectionType, searchTerm, { excludePersonTypes: [PersonKind.Artist, PersonKind.AlbumArtist] });
    const { data: studios, isLoading: isStudiosLoading } = useStudiosSearch(parentId, collectionType, searchTerm);
    const { data: videos, isLoading: isVideosLoading } = useVideoSearch(parentId, collectionType, searchTerm);
    const { data: programs, isLoading: isProgramsLoading } = useProgramsSearch(parentId, collectionType, searchTerm);
    const { data: liveTvSections, isLoading: isLiveTvLoading } = useLiveTvSearch(parentId, collectionType, searchTerm);
    const { api, user } = useApi();
    const userId = user?.Id;

    const isLiveTvCollection = !!collectionType && isLivetv(collectionType);

    // The main search runs in parallel with the searches above instead of waiting for them
    const { data: searchData, isLoading: isItemsLoading } = useQuery({
        queryKey: ['Search', 'Items', collectionType, parentId, searchTerm],
        queryFn: ({ signal }) => {
            const itemTypes: BaseItemKind[] = getItemTypesFromCollectionType(collectionType);

            return fetchItemsByType(
                api!,
                userId,
                {
                    includeItemTypes: itemTypes,
                    parentId,
                    searchTerm,
                    isMissing: itemTypes.includes(BaseItemKind.Episode) && !user?.Configuration?.DisplayMissingEpisodes ? false : undefined,
                    limit: 800
                },
                { signal }
            );
        },
        enabled: !!api && !!userId && !isLiveTvCollection
    });

    // isLoading is false for disabled queries, so only the searches that run for this collection are waited for
    const isPending = (
        !api
        || !userId
        || isArtistsLoading
        || isPeopleLoading
        || isStudiosLoading
        || isVideosLoading
        || isProgramsLoading
        || isLiveTvLoading
        || isItemsLoading
    );

    const data = useMemo(() => {
        if (isPending) {
            return undefined;
        }

        if (liveTvSections && isLiveTvCollection) {
            return sortSections(liveTvSections);
        }

        const sections: Section[] = [];

        addSection(sections, 'Artists', artists?.Items, {
            coverImage: true
        });

        addSection(sections, 'Programs', programs?.Items, {
            ...LIVETV_CARD_OPTIONS
        });

        addSection(sections, 'People', people?.Items, {
            coverImage: true
        });

        addSection(sections, 'Studios', studios?.Items, {
            shape: CardShape.SquareOverflow
        });

        addSection(sections, 'HeaderVideos', videos?.Items, {
            showParentTitle: true
        });

        if (searchData?.Items) {
            const itemTypes: BaseItemKind[] = getItemTypesFromCollectionType(collectionType);

            for (const itemType of itemTypes) {
                const items: BaseItemDto[] = [];
                for (const searchItem of searchData.Items) {
                    if (searchItem.Type === itemType) {
                        items.push(searchItem);
                    }
                }
                addSection(sections, getTitleFromType(itemType), items, getCardOptionsFromType(itemType));
            }
        }

        return sortSections(sections);
    }, [
        isPending,
        isLiveTvCollection,
        collectionType,
        artists,
        people,
        studios,
        videos,
        programs,
        liveTvSections,
        searchData
    ]);

    return { data, isPending };
};
