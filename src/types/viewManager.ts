/** The reason a view could not be restored from the cache. */
export type RestoreViewFailResponse = Error & {
    /** Set when the navigation was cancelled, rather than the view not being cached */
    cancelled?: boolean
};

/** The query string parameters of the view url, passed to the view controller. */
export type ViewControllerParams = Record<string, string>;

/**
 * A view controller, constructed once with `new` when the view is first shown.
 * Plugin controllers are typically a default exported `function (view, params)`.
 * The constructed instance is not used.
 */
export type ViewController = new (view: HTMLElement, params: ViewControllerParams) => unknown;

/**
 * The imported controller module of a view, or the controller itself.
 * A module without a default export has no controller, and only receives the view events.
 */
export type ViewControllerFactory = ViewController | { default?: ViewController };

/** A view element, with the flag viewManager sets once its controller is constructed. */
export type ViewElement = HTMLElement & { initComplete?: boolean };

/** The history state of the view's location. */
export interface ViewHistoryState {
    /** The hashes of the dialogs opened over the view, set by dialogHelper */
    dialogs?: string[]
}

/** Options used when restoring a cached view. */
export interface ViewOptions {
    url: string
    type?: string
    /** The history state of the location, null when nothing set it */
    state?: ViewHistoryState | null
    autoFocus?: boolean
    fullscreen?: boolean
    transition?: string
    cancel?: boolean
    /** The imported controller module (or constructor) for the view */
    controllerFactory?: ViewControllerFactory
    /** The route options */
    options?: {
        supportsThemeMedia?: boolean
        enableMediaControl?: boolean
    }
}

/** Options used when loading a new view. */
export interface LoadViewOptions extends ViewOptions {
    /** The view HTML */
    view: string
}

export type BeforeChangeHandler = (view: HTMLElement, isRestored: boolean, options: ViewOptions) => void;
