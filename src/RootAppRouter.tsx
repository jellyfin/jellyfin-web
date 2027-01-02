import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { type Theme, ThemeProvider } from '@mui/material/styles';
import React, { useMemo } from 'react';
import {
    RouterProvider,
    createHashRouter,
    Outlet,
    useLocation
} from 'react-router-dom';
import { prefixer } from 'stylis';

import { DASHBOARD_APP_PATHS, DASHBOARD_APP_ROUTES } from '@/apps/dashboard/routes/routes';
import { APP_ROUTES as MODERN_APP_ROUTES } from '@/apps/modern/routes/routes';
import { APP_ROUTES as LEGACY_APP_ROUTES } from '@/apps/legacy/routes/routes';
import { WIZARD_APP_ROUTES } from '@/apps/wizard/routes/routes';
import AppHeader from '@/components/AppHeader';
import Backdrop from '@/components/Backdrop';
import layoutManager from '@/components/layoutManager';
import BangRedirect from '@/components/router/BangRedirect';
import { createRouterHistory } from '@/components/router/routerHistory';
import { useLocale } from '@/hooks/useLocale';
import { rtlTransformer } from '@/lib/stylis-plugin-rtl';
import appTheme from '@/themes';
import { ThemeStorageManager } from '@/themes/themeStorageManager';

const ltrCache = createCache({
    key: 'mui'
});

const rtlCache = createCache({
    key: 'mui-rtl',
    stylisPlugins: [ prefixer, rtlTransformer ]
});

const router = createHashRouter([
    {
        element: <RootAppLayout />,
        children: [
            ...(layoutManager.modern ? MODERN_APP_ROUTES : LEGACY_APP_ROUTES),
            ...DASHBOARD_APP_ROUTES,
            ...WIZARD_APP_ROUTES,
            {
                path: '!/*',
                Component: BangRedirect
            }
        ]
    }
]);

export const history = createRouterHistory(router);

export default function RootAppRouter() {
    return <RouterProvider router={router} />;
}

/**
 * Layout component that renders legacy components required on all pages.
 * NOTE: The app will crash if these get removed from the DOM.
 */
function RootAppLayout() {
    const { isRtl } = useLocale();
    // Set the theme direction based on the locale
    const theme = useMemo<Theme>(() => ({
        ...appTheme,
        direction: isRtl ? 'rtl' : 'ltr'
    }), [ isRtl ]);

    const location = useLocation();
    const isNewLayoutPath = Object.values(DASHBOARD_APP_PATHS)
        .some(path => location.pathname.startsWith(`/${path}`));

    return (
        <CacheProvider value={isRtl ? rtlCache : ltrCache}>
            <ThemeProvider
                theme={theme}
                defaultMode='dark'
                storageManager={ThemeStorageManager}
            >
                <Backdrop />
                <AppHeader isHidden={layoutManager.modern || isNewLayoutPath} />

                <Outlet />
            </ThemeProvider>
        </CacheProvider>
    );
}
