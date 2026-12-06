/** Delay before refreshing an items container after a background change. */
export const REFRESH_DELAY_MS = 10000;

/** Delay before refreshing an items container after a user data change, so the change shows up promptly. */
export const USER_DATA_REFRESH_DELAY_MS = 1000;

/**
 * Delay before refreshing an items container after the playback stop report has been sent. Deferring the refresh to
 * a new task, even with no delay, makes it run after every other handler of the same event, including the query
 * invalidation in QueryClientEventHandler.
 */
export const PLAYBACK_REPORTED_REFRESH_DELAY_MS = 0;
