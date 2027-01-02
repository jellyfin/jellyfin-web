import React, { type FC, useEffect, useState } from 'react';

import { useUserTheme } from 'hooks/useUserTheme';
import { getDefaultTheme } from 'scripts/settings/webSettings';
import themeManager from 'scripts/themeManager';

interface ThemeCssProps {
    dashboard?: boolean
}

// Vite compiles each theme to its own stylesheet, which builds emit as `themes/<id>/theme.css`
const THEME_URLS = import.meta.glob<string>('../themes/*/theme.scss', {
    eager: true,
    import: 'default',
    query: '?url'
});

// Themes that are not bundled (e.g. added to config.json by an admin) use the path they always had
const getThemeUrl = (id: string) => THEME_URLS[`../themes/${id}/theme.scss`] ?? `themes/${id}/theme.css`;

const DEFAULT_THEME_URL = getThemeUrl(getDefaultTheme().id);

const ThemeCss: FC<ThemeCssProps> = ({
    dashboard = false
}) => {
    const { theme, dashboardTheme } = useUserTheme();
    const [ themeUrl, setThemeUrl ] = useState(DEFAULT_THEME_URL);

    useEffect(() => {
        const id = dashboard ? dashboardTheme : theme;
        if (id) {
            setThemeUrl(getThemeUrl(id));
            void themeManager.setTheme(id);
        }
    }, [dashboard, dashboardTheme, theme]);

    return (
        <link
            rel='stylesheet'
            type='text/css'
            href={themeUrl}
        />
    );
};

export default ThemeCss;
