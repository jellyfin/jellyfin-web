let defaultTitle = 'Jellyfin';
/** The titles of the current page and its sections. */
let pageTitles: string[] = [];

function updateDocumentTitle() {
    const titles = [ ...pageTitles, defaultTitle ].filter(Boolean);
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
    pageTitles = [];
    updateDocumentTitle();
}
