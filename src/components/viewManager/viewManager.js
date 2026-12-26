import viewContainer from '../viewContainer';
import focusManager from '../focusManager';
import layoutManager from '../layoutManager';
import { getSectionTitleKeys } from '../router/pathTitles';
import globalize from '../../lib/globalize';
import { setDocumentTitle } from '../../utils/documentTitle';

let currentView;
let currentPath;
let dispatchPageEvents;

viewContainer.setOnBeforeChange(function (newView, isRestored, options) {
    const lastView = currentView;
    if (lastView) {
        const beforeHideResult = dispatchViewEvent(lastView, null, 'viewbeforehide', true);

        if (!beforeHideResult) {
            // todo: cancel
        }
    }

    const eventDetail = getViewEventDetail(newView, options, isRestored);

    if (!newView.initComplete) {
        newView.initComplete = true;

        if (typeof options.controllerFactory === 'function') {
            // eslint-disable-next-line new-cap
            new options.controllerFactory(newView, eventDetail.detail.params);
        } else if (options.controllerFactory && typeof options.controllerFactory.default === 'function') {
            new options.controllerFactory.default(newView, eventDetail.detail.params);
        }

        if (!options.controllerFactory || dispatchPageEvents) {
            dispatchViewEvent(newView, eventDetail, 'viewinit');
        }
    }

    dispatchViewEvent(newView, eventDetail, 'viewbeforeshow');
});

/** Sets the title that is defined in the HTML of a view, like the Page component does for React pages. */
function setInitialDocumentTitle(view) {
    // The title of the tab can be different from the title in the header, i.e. if the header displays the logo
    const title = view.getAttribute('data-document-title') || view.getAttribute('data-title');

    // A dash leaves the header blank, so it is not a title
    viewManager.setDocumentTitle(view, title === '-' ? '' : title);
}

function onViewChange(view, options, isRestore) {
    const lastView = currentView;
    if (lastView) {
        dispatchViewEvent(lastView, null, 'viewhide');
    }

    currentView = view;
    currentPath = options.url.split('?')[0];
    setInitialDocumentTitle(view);

    const eventDetail = getViewEventDetail(view, options, isRestore);

    if (!isRestore) {
        if (options.autoFocus !== false) {
            focusManager.autoFocus(view);
        }
    } else if (!layoutManager.mobile) {
        if (view.activeElement && document.body.contains(view.activeElement) && focusManager.isCurrentlyFocusable(view.activeElement)) {
            focusManager.focus(view.activeElement);
        } else {
            focusManager.autoFocus(view);
        }
    }

    view.dispatchEvent(new CustomEvent('viewshow', eventDetail));

    if (dispatchPageEvents) {
        view.dispatchEvent(new CustomEvent('pageshow', eventDetail));
    }
}

function getProperties(view) {
    const props = view.getAttribute('data-properties');

    if (props) {
        return props.split(',');
    }

    return [];
}

function dispatchViewEvent(view, eventInfo, eventName, isCancellable) {
    if (!eventInfo) {
        eventInfo = {
            detail: {
                type: view.getAttribute('data-type'),
                properties: getProperties(view)
            },
            bubbles: true,
            cancelable: isCancellable
        };
    }

    eventInfo.cancelable = isCancellable || false;

    const eventResult = view.dispatchEvent(new CustomEvent(eventName, eventInfo));

    if (dispatchPageEvents) {
        eventInfo.cancelable = false;
        view.dispatchEvent(new CustomEvent(eventName.replace('view', 'page'), eventInfo));
    }

    return eventResult;
}

function getViewEventDetail(view, { state, url, options = {} }, isRestored) {
    const index = url.indexOf('?');
    const searchParams = new URLSearchParams(url.substring(index + 1));
    const params = {};

    searchParams.forEach((value, key) => {
        params[key] = value;
    });

    return {
        detail: {
            type: view.getAttribute('data-type'),
            properties: getProperties(view),
            params,
            isRestored,
            state,
            // The route options
            options
        },
        bubbles: true,
        cancelable: false
    };
}

function resetCachedViews() {
    // Reset all cached views whenever the skin changes
    viewContainer.reset();
}

document.addEventListener('skinunload', resetCachedViews);

class ViewManager {
    loadView(options) {
        const lastView = currentView;

        // Record the element that has focus
        if (lastView) {
            lastView.activeElement = document.activeElement;
        }

        if (options.cancel) {
            return;
        }

        viewContainer.loadView(options).then(function (view) {
            onViewChange(view, options);
        });
    }

    hideView() {
        if (currentView) {
            dispatchViewEvent(currentView, null, 'viewbeforehide');
            dispatchViewEvent(currentView, null, 'viewhide');
            currentView.classList.add('hide');
            currentView = null;
        }
    }

    tryRestoreView(options, onViewChanging) {
        if (options.cancel) {
            return Promise.reject(Object.assign(new Error('operation cancelled'), { cancelled: true }));
        }

        // Record the element that has focus
        if (currentView) {
            currentView.activeElement = document.activeElement;
        }

        return viewContainer.tryRestoreView(options).then(function (view) {
            if (onViewChanging) onViewChanging();
            onViewChange(view, options, true);
        });
    }

    /**
     * Sets the title of the browser tab for a view. Views call this if their title depends on their content.
     * @param {HTMLElement} view The view.
     * @param {string} [title] The title of the view.
     * @param {...string} sections The titles of what the content belongs to, starting with the closest one.
     */
    setDocumentTitle(view, title, ...sections) {
        // The content may finish loading after the user has left the page
        if (view !== currentView) return;

        const pathSections = getSectionTitleKeys(currentPath).map(key => globalize.translate(key));
        setDocumentTitle(title, [ ...sections, ...pathSections ]);
    }

    currentView() {
        return currentView;
    }

    dispatchPageEvents(value) {
        dispatchPageEvents = value;
    }
}

const viewManager = new ViewManager();
viewManager.dispatchPageEvents(true);

export default viewManager;
