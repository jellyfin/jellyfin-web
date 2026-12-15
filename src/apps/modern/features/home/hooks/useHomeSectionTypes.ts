import { useMemo } from 'react';

import { DEFAULT_SECTIONS, HomeSectionType } from '@/constants/homeSectionType';
import { useApi } from '@/hooks/useApi';
import { currentSettings as userSettings } from '@/scripts/settings/userSettings';

const SECTION_TYPES: string[] = Object.values(HomeSectionType);

const isHomeSectionType = (value: string): value is HomeSectionType => SECTION_TYPES.includes(value);

const getSectionType = (index: number): HomeSectionType => {
    const value = userSettings.get(`homesection${index}`) || DEFAULT_SECTIONS[index];

    // 'folders' is a removed section type; it is shown as the first default section instead
    if (value === 'folders') return DEFAULT_SECTIONS[0];

    return isHomeSectionType(value) ? value : HomeSectionType.None;
};

/**
 * Returns the home section types configured by the current user, in display order.
 * Mirrors `getAllSectionsToShow` in `components/homesections/homesections.js`, without the TV-only extras.
 *
 * Settings are read on mount (per user). The home screen settings live on a separate route, so Home
 * remounts after any change.
 */
export const useHomeSectionTypes = () => {
    const { user } = useApi();
    const userId = user?.Id;

    return useMemo<HomeSectionType[]>(() => {
        if (!userId) return [];

        // One entry per configurable slot (`homesection0` onwards); the defaults define the slot count
        return Array.from({ length: DEFAULT_SECTIONS.length }, (_, index) => getSectionType(index));
    }, [ userId ]);
};
