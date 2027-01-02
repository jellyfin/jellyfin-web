import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import React, { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import HomeSections from '@/apps/modern/features/home/components/HomeSections';
import { clearBackdrop } from '@/components/backdrop/backdrop';
import Page from '@/components/Page';

const Home = () => {
    useEffect(() => {
        let isMounted = true;

        // Reset the header title; Home has no data-title so libraryMenu won't do it.
        // libraryMenu is imported dynamically because loading it renders the legacy header.
        void import('@/scripts/libraryMenu')
            .then(({ default: libraryMenu }) => {
                if (!isMounted) return;
                libraryMenu.setTitle(null);
            })
            .catch(err => {
                console.error('[Home] failed to set title', err);
            });

        clearBackdrop();

        return () => {
            isMounted = false;
        };
    }, []);

    return (
        <Page
            id='indexPage'
            className='mainAnimatedPage homePage libraryPage allLibraryPage'
            isBackButtonEnabled={false}
            backDropType={[
                BaseItemKind.Movie,
                BaseItemKind.Series,
                BaseItemKind.Book
            ]}
        >
            <div className='pageTabContent is-active' id='homeTab'>
                <HomeSections />
            </div>
        </Page>
    );
};

/**
 * Favorites used to be the second home tab. Redirect old `/home?tab=1` links
 * (bookmarks, history, `appRouter.showFavorites`) to the favorites page.
 */
const HomeRoute = () => {
    const [ searchParams ] = useSearchParams();

    if (searchParams.get('tab') === '1') {
        return <Navigate replace to='/favorites' />;
    }

    return <Home />;
};

export default HomeRoute;
