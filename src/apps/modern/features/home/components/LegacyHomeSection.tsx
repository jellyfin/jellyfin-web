import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import React, { type FC, useEffect, useRef } from 'react';

import { loadRecordings } from '@/components/homesections/sections/activeRecordings';
import { loadLibraryButtons } from '@/components/homesections/sections/libraryButtons';
import { loadLibraryTiles } from '@/components/homesections/sections/libraryTiles';
import { loadLiveTV } from '@/components/homesections/sections/liveTv';
import { loadNextUp } from '@/components/homesections/sections/nextUp';
import { loadRecentlyAdded } from '@/components/homesections/sections/recentlyAdded';
import { loadResume } from '@/components/homesections/sections/resume';
import type { SectionOptions } from '@/components/homesections/sections/section';
import { HomeSectionType } from '@/constants/homeSectionType';
import { ServerConnections } from '@/lib/jellyfin-apiclient';
import { currentSettings as userSettings } from '@/scripts/settings/userSettings';

import type { HomeSectionProps, SectionUser } from '../types';

import '@/elements/emby-button/emby-button';
import '@/elements/emby-button/paper-icon-button-light';
import '@/elements/emby-itemscontainer/emby-itemscontainer';
import '@/elements/emby-scroller/emby-scroller';
import '@/components/homesections/homesections.scss';

/**
 * The parts of the legacy `emby-itemscontainer` element that the adapter touches. `fetchData`,
 * `getItemsHtml` and `parentContainer` are not cleared here: the element's `detachedCallback` already
 * does that (and unsubscribes its listeners) when `elem.remove()` detaches it.
 */
type LegacyItemsContainer = Element & {
    resume?: (options: { refresh?: boolean }) => Promise<unknown>;
    pause?: () => void;
};

const SECTION_OPTIONS: SectionOptions = { enableOverflow: true };

type ApiClient = NonNullable<ReturnType<typeof ServerConnections.currentApiClient>>;

/** Inputs a section may read. A section only receives, and reloads on changes to, the inputs it declares. */
interface SectionInputs {
    user: SectionUser;
    userViews: BaseItemDto[];
}

interface SectionLoader {
    uses: ReadonlyArray<keyof SectionInputs>;
    load: (elem: HTMLElement, apiClient: ApiClient, inputs: Partial<SectionInputs>) => Promise<void> | void;
}

/**
 * Ties a loader to the inputs it declares, so the type checker rejects reading an undeclared input.
 * `NoInfer` stops an annotated `inputs` parameter from widening the declared list; an explicit type argument
 * can still bypass it.
 */
const defineLoader = <K extends keyof SectionInputs = never>(
    uses: readonly K[],
    load: (elem: HTMLElement, apiClient: ApiClient, inputs: Pick<SectionInputs, NoInfer<K>>) => Promise<void> | void
): SectionLoader => ({
    uses,
    // Safe: the adapter fills every declared input, and the props that supply them are required
    load: (elem, apiClient, inputs) => load(elem, apiClient, inputs as Pick<SectionInputs, K>)
});

/** Renders a section into an element using the legacy loaders. Mirrors `loadSection` in `homesections.js`. */
const SECTION_LOADERS: Record<HomeSectionType, SectionLoader> = {
    [HomeSectionType.None]: defineLoader([], () => undefined),
    [HomeSectionType.ActiveRecordings]: defineLoader([], (elem, apiClient) => (
        loadRecordings(elem, true, apiClient, SECTION_OPTIONS)
    )),
    [HomeSectionType.LatestMedia]: defineLoader([ 'user', 'userViews' ], (elem, apiClient, { user, userViews }) => (
        loadRecentlyAdded(elem, apiClient, user, userViews, SECTION_OPTIONS)
    )),
    [HomeSectionType.LibraryButtons]: defineLoader([ 'userViews' ], (elem, _apiClient, { userViews }) => (
        loadLibraryButtons(elem, userViews)
    )),
    [HomeSectionType.LiveTv]: defineLoader([ 'user' ], (elem, apiClient, { user }) => (
        loadLiveTV(elem, apiClient, user, SECTION_OPTIONS)
    )),
    [HomeSectionType.NextUp]: defineLoader([], (elem, apiClient) => (
        loadNextUp(elem, apiClient, userSettings, SECTION_OPTIONS)
    )),
    [HomeSectionType.Resume]: defineLoader([], (elem, apiClient) => (
        loadResume(elem, apiClient, 'HeaderContinueWatching', 'Video', userSettings, SECTION_OPTIONS)
    )),
    [HomeSectionType.ResumeAudio]: defineLoader([], (elem, apiClient) => (
        loadResume(elem, apiClient, 'HeaderContinueListening', 'Audio', userSettings, SECTION_OPTIONS)
    )),
    [HomeSectionType.ResumeBook]: defineLoader([], (elem, apiClient) => (
        loadResume(elem, apiClient, 'HeaderContinueReading', 'Book', userSettings, SECTION_OPTIONS)
    )),
    [HomeSectionType.SmallLibraryTiles]: defineLoader([ 'userViews' ], (elem, _apiClient, { userViews }) => (
        loadLibraryTiles(elem, userViews, SECTION_OPTIONS)
    ))
};

const getItemsContainers = (elem: HTMLElement) => (
    Array.from(elem.querySelectorAll<LegacyItemsContainer>('.itemsContainer'))
);

/**
 * Temporary adapter that renders one home section with the legacy loaders.
 * Replace each section type with a React component as it is migrated.
 */
const LegacyHomeSection: FC<HomeSectionProps> = ({ type, index, user, userViews }) => {
    const host = useRef<HTMLDivElement>(null);

    // Only depend on the inputs this type reads, so a refetch of unrelated data does not reload the section
    const { uses } = SECTION_LOADERS[type];
    const sectionUser = uses.includes('user') ? user : undefined;
    const sectionViews = uses.includes('userViews') ? userViews : undefined;

    useEffect(() => {
        const hostElem = host.current;
        if (!hostElem) return;

        let isActive = true;

        // The loaders take over the element (classes, innerHTML, async writes), so each run gets its own
        // element that React does not manage. A late async write from a previous run lands on a detached node.
        const elem = document.createElement('div');
        elem.className = `verticalSection section${index}`;
        hostElem.appendChild(elem);

        Promise.resolve()
            .then(() => {
                if (!isActive) return;

                const apiClient = ServerConnections.currentApiClient();
                if (!apiClient) throw new Error('No ApiClient available');

                return SECTION_LOADERS[type].load(elem, apiClient, { user: sectionUser, userViews: sectionViews });
            })
            // Timeout lets custom elements created by the loaders upgrade before resume is called
            .then(() => new Promise(resolve => setTimeout(resolve, 0)))
            .then(() => {
                if (!isActive) return;
                return Promise.all(
                    getItemsContainers(elem).map(container => container.resume?.({ refresh: true }))
                );
            })
            .catch(err => {
                console.error(`[LegacyHomeSection] failed to load section "${type}"`, err);
            });

        return () => {
            isActive = false;

            // Mirrors pause and destroySections in homesections.js
            for (const container of getItemsContainers(elem)) {
                container.pause?.();
            }

            elem.remove();
        };
    }, [ index, type, sectionUser, sectionViews ]);

    return <div ref={host} />;
};

export default LegacyHomeSection;
