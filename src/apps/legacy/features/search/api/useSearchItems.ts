import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import { type FetchStatus, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { CardShape } from 'components/cardbuilder/utils/shape';
import { useApi } from '../../../../../hooks/useApi';
import { addSection, getCardOptionsFromType, getItemTypesFromCollectionType, getTitleFromType, isLivetv, isMovies, isMusic, isTVShows, sortSections } from '../utils/search';
import { usePeopleSearch } from './usePeopleSearch';
import { useStudiosSearch } from './useStudiosSearch';
import { useVideoSearch } from './useVideoSearch';
import { Section } from '../types';
import { useLiveTvSearch } from './useLiveTvSearch';
import { fetchItemsByType } from './fetchItemsByType';
import { useProgramsSearch } from './useProgramsSearch';
import { LIVETV_CARD_OPTIONS } from '../constants/liveTvCardOptions';
import { PersonKind } from '@jellyfin/sdk/lib/generated-client/models/person-kind';

// A disabled query stays pending with an idle fetch status, so only the searches that run are waited for
const isWaiting = (query: { isPending: boolean, fetchStatus: FetchStatus }) => query.isPending && query.fetchStatus !== 'idle';

export const useSearchItems = (
    parentId?: string,
    collectionType?: CollectionType,
    searchTerm?: string
) => {
    const isArtistsSearch = !collectionType || isMusic(collectionType);
    const isPeopleSearch = !collectionType || isMovies(collectionType) || isTVShows(collectionType);

    const artistsQuery = usePeopleSearch(parentId, collectionType, searchTerm, isArtistsSearch, { personTypes: [PersonKind.Artist, PersonKind.AlbumArtist] });
    const peopleQuery = usePeopleSearch(parentId, collectionType, searchTerm, isPeopleSearch, { excludePersonTypes: [PersonKind.Artist, PersonKind.AlbumArtist] });
    const studiosQuery = useStudiosSearch(parentId, collectionType, searchTerm);
    const videosQuery = useVideoSearch(parentId, collectionType, searchTerm);
    const programsQuery = useProgramsSearch(parentId, collectionType, searchTerm);
    const liveTvQuery = useLiveTvSearch(parentId, collectionType, searchTerm);
    const { api, user } = useApi();
    const userId = user?.Id;

    const isLiveTvCollection = !!collectionType && isLivetv(collectionType);
    const itemTypes: BaseItemKind[] = useMemo(() => getItemTypesFromCollectionType(collectionType), [collectionType]);

    // Runs in parallel with the searches above
    const itemsQuery = useQuery({
        queryKey: ['Search', 'Items', collectionType, parentId, searchTerm],
        queryFn: ({ signal }) => {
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

    const isPending = (
        !api
        || !userId
        || isWaiting(artistsQuery)
        || isWaiting(peopleQuery)
        || isWaiting(studiosQuery)
        || isWaiting(videosQuery)
        || isWaiting(programsQuery)
        || isWaiting(liveTvQuery)
        || isWaiting(itemsQuery)
    );

    const artists = artistsQuery.data;
    const people = peopleQuery.data;
    const studios = studiosQuery.data;
    const videos = videosQuery.data;
    const programs = programsQuery.data;
    const liveTvSections = liveTvQuery.data;
    const searchData = itemsQuery.data;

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
        itemTypes,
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
