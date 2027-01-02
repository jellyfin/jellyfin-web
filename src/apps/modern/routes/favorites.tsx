import React, { useEffect, useRef } from 'react';

import FavoritesTab from '@/apps/legacy/controllers/favorites';
import { clearBackdrop } from '@/components/backdrop/backdrop';
import Page from '@/components/Page';
import globalize from '@/lib/globalize';

/**
 * Temporary adapter that mounts the legacy favorites controller in a React page.
 * Replace with React sections once favorites is migrated.
 */
const Favorites = () => {
    const element = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const view = element.current;
        if (!view) return;

        clearBackdrop();

        const controller = new FavoritesTab(view, null);
        controller.onResume({ refresh: true });

        return () => {
            controller.onPause();
            controller.destroy();
        };
    }, []);

    return (
        <Page
            id='favoritesPage'
            title={globalize.translate('Favorites')}
            className='mainAnimatedPage libraryPage'
            isBackButtonEnabled={false}
        >
            <div ref={element} className='pageTabContent is-active'>
                <div className='sections'></div>
            </div>
        </Page>
    );
};

export default Favorites;
