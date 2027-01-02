export interface OsdButtonState {
    hidden: boolean
    disabled: boolean
}

export function getChapterButtonState(alwaysShow: boolean, hasChapters: boolean): OsdButtonState {
    return {
        hidden: !alwaysShow && !hasChapters,
        disabled: !hasChapters
    };
}

export function getTrackButtonState(alwaysShow: boolean, hasMultipleItems: boolean, hidden: boolean): OsdButtonState {
    if (alwaysShow) {
        return {
            hidden: false,
            disabled: !hasMultipleItems
        };
    }

    if (hasMultipleItems) {
        return {
            hidden: false,
            disabled: false
        };
    }

    return {
        hidden,
        disabled: hidden
    };
}
