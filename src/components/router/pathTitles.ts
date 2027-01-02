/** Path prefixes of the pages in a section, and the translation key for the title of the section. */
const SECTION_TITLE_KEYS: [string, string][] = [
    ['/configurationpage', 'TabPlugins'],
    ['/dashboard/libraries/', 'HeaderLibraries'],
    ['/dashboard/livetv/', 'LiveTV'],
    ['/dashboard/logs/', 'TabLogs'],
    ['/dashboard/playback/', 'TitlePlayback'],
    ['/dashboard/plugins/', 'TabPlugins'],
    ['/dashboard/tasks/', 'TabScheduledTasks'],
    ['/dashboard/users/', 'HeaderUsers'],
    // The dashboard must be after the sections that are part of it
    ['/configurationpage', 'TabDashboard'],
    ['/dashboard', 'TabDashboard'],
    ['/metadata', 'TabDashboard'],
    ['/mypreferences', 'Settings'],
    ['/queue', 'Queue'],
    ['/search', 'Search']
];

/**
 * Paths of the pages that display a library created by an administrator.
 * Collections, playlists, and live TV are left out, since these are built-in sections of the app.
 */
const LIBRARY_PATHS = new Set([
    '/books',
    '/homevideos',
    '/mixed',
    '/movies',
    '/music',
    '/musicvideos',
    '/tv'
]);

/**
 * Gets the translation keys for the titles of the sections that a page belongs to.
 * @param pathname The path of the page.
 * @returns The translation keys, starting with the closest section.
 */
export function getSectionTitleKeys(pathname: string) {
    if (LIBRARY_PATHS.has(pathname)) return [ 'Library' ];

    return SECTION_TITLE_KEYS
        .filter(([ prefix ]) => pathname.startsWith(prefix))
        .map(([ , key ]) => key);
}
