import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';
import { type QueryClient, type QueryKey, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useEffect, useMemo, useRef, useState } from 'react';

import Loading from '@/components/loading/LoadingComponent';
import { HomeSectionType } from '@/constants/homeSectionType';
import { getUserQuery } from '@/hooks/api/useUser';
import { getUserViewsQuery } from '@/hooks/api/useUserViews';
import { useApi } from '@/hooks/useApi';

import { SECTION_COMPONENTS } from '../constants/sections';
import { useHomeSectionTypes } from '../hooks/useHomeSectionTypes';
import type { SectionUser } from '../types';
import LegacyHomeSection from './LegacyHomeSection';
import NoLibrariesMessage from './NoLibrariesMessage';

/** Keeps only the fields sections read; see `SectionUser`. */
const toSectionUser = (user: UserDto): SectionUser => (
    { Id: user.Id, Policy: user.Policy, Configuration: user.Configuration }
);

/**
 * Selects the section user from the query. Structural sharing keeps the same object across refetches that only
 * change other fields. The 401 handler in the query cache can set the data to `null`.
 */
const selectSectionUser = (user: UserDto | null) => (user ? toSectionUser(user) : null);

/**
 * Whether cached data was invalidated after a successful load, as saving home screen settings does. A failed fetch
 * also marks a query invalidated, but then the status is `error`, so Home does not wait on an unreachable server.
 */
const isInvalidatedAfterSuccess = (queryClient: QueryClient, queryKey: QueryKey) => {
    const state = queryClient.getQueryState(queryKey);
    return !!state?.isInvalidated && state.status === 'success';
};

/** Logs each new error once (effects run twice in StrictMode). */
const useLogError = (isError: boolean, error: unknown, message: string) => {
    const loggedError = useRef<unknown>(null);
    useEffect(() => {
        if (isError && loggedError.current !== error) {
            loggedError.current = error;
            console.error(`[HomeSections] ${message}`, error);
        }
    }, [ isError, error, message ]);
};

/**
 * The configurable sections of the home page.
 * Section types without a React implementation are rendered by `LegacyHomeSection`.
 */
const HomeSections: FC = () => {
    const queryClient = useQueryClient();
    const { api, user: signedInUser } = useApi();

    // Use the user query rather than the signed-in user: saving settings (e.g. "Display in Latest") invalidates it
    const userQueryOptions = getUserQuery(api, { userId: signedInUser?.Id });
    const userQuery = useQuery({ ...userQueryOptions, select: selectSectionUser });
    const viewsQueryOptions = getUserViewsQuery(api, { userId: signedInUser?.Id });
    const viewsQuery = useQuery(viewsQueryOptions);

    // Fallback if the user query fails or the 401 handler cleared it. Memoized so sections do not reload each render
    const fallbackUser = useMemo(() => signedInUser && toSectionUser(signedInUser), [ signedInUser ]);
    const user = userQuery.isPending ? undefined : (userQuery.data ?? fallbackUser);

    // Saving home screen settings invalidates both queries (the views key starts with the user key). Wait for those
    // refetches on mount, so stale settings (e.g. an unticked "Display in Latest" library) do not render then reload
    const [ isAwaitingRefetch, setIsAwaitingRefetch ] = useState(() => (
        isInvalidatedAfterSuccess(queryClient, userQueryOptions.queryKey)
        || isInvalidatedAfterSuccess(queryClient, viewsQueryOptions.queryKey)
    ));
    const isFetching = userQuery.isFetching || viewsQuery.isFetching;
    useEffect(() => {
        if (isAwaitingRefetch && !isFetching) setIsAwaitingRefetch(false);
    }, [ isAwaitingRefetch, isFetching ]);

    const { data: userViewsResult, isPending, isError, error } = viewsQuery;
    const sectionTypes = useHomeSectionTypes();

    useLogError(userQuery.isError, userQuery.error, 'failed to load user');
    useLogError(isError, error, 'failed to load user views');

    if (!user || isPending || isAwaitingRefetch) return <Loading />;

    // Keep showing cached views when a background refetch fails. With no data, render nothing (matches legacy);
    // the 401 handler may also leave null data
    const userViews = userViewsResult?.Items;
    if (!userViews) return null;

    if (!userViews.length) {
        return <NoLibrariesMessage isAdministrator={!!user.Policy?.IsAdministrator} />;
    }

    return (
        <div className='sections homeSectionsContainer'>
            {sectionTypes.map((type, index) => {
                if (type === HomeSectionType.None) return null;

                const Section = SECTION_COMPONENTS[type] ?? LegacyHomeSection;

                return (
                    <Section
                        // eslint-disable-next-line react/no-array-index-key -- section slots are positional
                        key={`${index}-${type}`}
                        type={type}
                        index={index}
                        user={user}
                        userViews={userViews}
                    />
                );
            })}
        </div>
    );
};

export default HomeSections;
