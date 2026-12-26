let defaultTitle = 'Jellyfin';
/** The titles of the current React page, or null if a legacy page is displayed. */
let pageTitles: string[] | null = null;

function updateDocumentTitle() {
    const titles = [ ...(pageTitles ?? []), defaultTitle ].filter(Boolean);
    // Remove duplicates, since a page can have the same title as its section or the server
    document.title = [ ...new Set(titles) ].join(' | ');
}

/**
 * Sets the title that is added after all other titles, or used alone if there are none. Usually the server name.
 * @param title The default title.
 */
export function setDefaultDocumentTitle(title?: string | null) {
    if (title) defaultTitle = title;
    updateDocumentTitle();
}

/**
 * Sets the browser title for the current page.
 * @param title The page title. It is left out if this is empty.
 * @param sections The titles of the sections that the page belongs to, starting with the closest one.
 */
export function setDocumentTitle(title?: string | null, sections: string[] = []) {
    pageTitles = [ title || '', ...sections ];
    updateDocumentTitle();
}

/** Clears the browser title when the current page is closed. */
export function resetDocumentTitle() {
    pageTitles = null;
    updateDocumentTitle();
}

/**
 * Sets the browser title for a legacy page. React pages set their own title, so this does nothing for them.
 * @param title The page title. The default title is used if this is empty.
 */
export function setLegacyDocumentTitle(title?: string | null) {
    if (!pageTitles) document.title = title || defaultTitle;
}
