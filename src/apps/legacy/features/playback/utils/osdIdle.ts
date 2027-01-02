/**
 * Determines whether an opened dialog should block the video OSD from auto-hiding.
 *
 * Screensavers are shown in a slideshow dialog. While it closes, the dialog remains
 * in the DOM with the "opened" class during its exit animation, which should not
 * prevent the OSD hide timer from starting again.
 * @param dialog The currently opened dialog, if any
 * @returns Whether the dialog should block the OSD auto-hide timer
 */
export function isOsdIdleBlockedByDialog(dialog: Element | null): boolean {
    return dialog !== null && !dialog.classList.contains('slideshowDialog');
}
