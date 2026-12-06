import { getPlaylistApi } from '@jellyfin/sdk/lib/utils/api/playlist-api';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';
import 'webcomponents.js/webcomponents-lite';
import Sortable from 'sortablejs';

import { PlaybackManagerEvent } from 'apps/legacy/features/playback/constants/playbackManagerEvent';
import focusManager from 'components/focusManager';
import imageLoader from 'components/images/imageLoader';
import layoutManager from 'components/layoutManager';
import loading from 'components/loading/loading';
import { playbackManager } from 'components/playback/playbackmanager';
import itemShortcuts from 'components/shortcuts';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import browser from 'scripts/browser';
import inputManager from 'scripts/inputManager';
import dom from 'utils/dom';
import Events from 'utils/events';

import { PLAYBACK_REPORTED_REFRESH_DELAY_MS, REFRESH_DELAY_MS, USER_DATA_REFRESH_DELAY_MS } from './constants';

const ItemsContainerPrototype = Object.create(HTMLDivElement.prototype);

function onClick(e) {
    const itemsContainer = this;
    const multiSelect = itemsContainer.multiSelect;

    if (multiSelect?.onContainerClick.call(itemsContainer, e) === false) {
        return;
    }

    itemShortcuts.onClick.call(itemsContainer, e);
}

function disableEvent(e) {
    e.preventDefault();
    e.stopPropagation();
    return false;
}

function onContextMenu(e) {
    const target = e.target;
    const card = dom.parentWithAttribute(target, 'data-id');

    // check for serverId, it won't be present on selectserver
    if (card?.getAttribute('data-serverid')) {
        inputManager.handleCommand('menu', {
            sourceElement: card
        });

        e.preventDefault();
        e.stopPropagation();
        return false;
    }
}

function getShortcutOptions() {
    return {
        click: false
    };
}

ItemsContainerPrototype.enableMultiSelect = function (enabled) {
    const current = this.multiSelect;

    if (!enabled) {
        if (current) {
            current.destroy();
            this.multiSelect = null;
        }
        return;
    }

    if (current) {
        return;
    }

    const self = this;
    import('../../components/multiSelect/multiSelect').then(({ default: MultiSelect }) => {
        self.multiSelect = new MultiSelect({
            container: self,
            bindOnClick: false
        });
    });
};

function onDrop(evt, itemsContainer) {
    const el = evt.item;

    const newIndex = evt.newIndex;
    const itemId = el.getAttribute('data-playlistitemid');
    const playlistId = el.getAttribute('data-playlistid');

    if (!playlistId) {
        const oldIndex = evt.oldIndex;
        el.dispatchEvent(new CustomEvent('itemdrop', {
            detail: {
                oldIndex: oldIndex,
                newIndex: newIndex,
                playlistItemId: itemId
            },
            bubbles: true,
            cancelable: false
        }));
        return;
    }

    const serverId = el.getAttribute('data-serverid');
    const api = ServerConnections.getApi(serverId);

    loading.show();

    getPlaylistApi(api).moveItem({
        playlistId,
        itemId,
        newIndex
    })
        .catch(function () {
            // NOTE: This must be called within a normal function so refreshItems has the correct `this` context
            itemsContainer.refreshItems();
        })
        .finally(loading.hide);
}

ItemsContainerPrototype.enableDragReordering = function (enabled) {
    const current = this.sortable;
    if (!enabled) {
        if (current) {
            current.destroy();
            this.sortable = null;
        }
        return;
    }

    if (current) {
        return;
    }

    const self = this;
    self.sortable = new Sortable(self, {
        draggable: '.listItem',
        handle: '.listViewDragHandle',

        // dragging ended
        onEnd: function (evt) {
            return onDrop(evt, self);
        }
    });
};

function onUserDataChanged({ Data }, itemsContainer) {
    import('../../components/cardbuilder/cardBuilder').then((cardBuilder) => {
        for (const userData of Data?.UserDataList ?? []) {
            cardBuilder.onUserDataChanged(userData, itemsContainer);
        }
    });

    const eventsToMonitor = getEventsToMonitor(itemsContainer);

    // TODO: Check user data change reason?
    if (eventsToMonitor.indexOf('markfavorite') !== -1
            || eventsToMonitor.indexOf('markplayed') !== -1
    ) {
        itemsContainer.notifyRefreshNeeded(false, USER_DATA_REFRESH_DELAY_MS);
    }
}

function getEventsToMonitor(itemsContainer) {
    const monitor = itemsContainer.getAttribute('data-monitor');
    if (monitor) {
        return monitor.split(',');
    }

    return [];
}

function onTimerCreated({ Data }, itemsContainer) {
    if (getEventsToMonitor(itemsContainer).indexOf('timers') !== -1) {
        itemsContainer.notifyRefreshNeeded();
        return;
    }

    const programId = Data?.ProgramId;
    // This could be null, not supported by all tv providers
    const newTimerId = Data?.Id;

    import('../../components/cardbuilder/cardBuilder').then((cardBuilder) => {
        cardBuilder.onTimerCreated(programId, newTimerId, itemsContainer);
    });
}

function onSeriesTimerCreated(_, itemsContainer) {
    if (getEventsToMonitor(itemsContainer).indexOf('seriestimers') !== -1) {
        itemsContainer.notifyRefreshNeeded();
    }
}

function onTimerCancelled({ Data }, itemsContainer) {
    if (getEventsToMonitor(itemsContainer).indexOf('timers') !== -1) {
        itemsContainer.notifyRefreshNeeded();
        return;
    }

    import('../../components/cardbuilder/cardBuilder').then((cardBuilder) => {
        cardBuilder.onTimerCancelled(Data?.Id, itemsContainer);
    });
}

function onSeriesTimerCancelled({ Data }, itemsContainer) {
    if (getEventsToMonitor(itemsContainer).indexOf('seriestimers') !== -1) {
        itemsContainer.notifyRefreshNeeded();
        return;
    }

    import('../../components/cardbuilder/cardBuilder').then((cardBuilder) => {
        cardBuilder.onSeriesTimerCancelled(Data?.Id, itemsContainer);
    });
}

function onLibraryChanged({ Data }, itemsContainer) {
    const eventsToMonitor = getEventsToMonitor(itemsContainer);
    if (eventsToMonitor.indexOf('seriestimers') !== -1 || eventsToMonitor.indexOf('timers') !== -1) {
        // yes this is an assumption
        return;
    }

    const itemsAdded = Data?.ItemsAdded ?? [];
    const itemsRemoved = Data?.ItemsRemoved ?? [];
    if (!itemsAdded.length && !itemsRemoved.length) {
        return;
    }

    const parentId = itemsContainer.getAttribute('data-parentid');
    if (parentId) {
        const foldersAddedTo = Data?.FoldersAddedTo ?? [];
        const foldersRemovedFrom = Data?.FoldersRemovedFrom ?? [];
        const collectionFolders = Data?.CollectionFolders ?? [];

        if (foldersAddedTo.indexOf(parentId) === -1 && foldersRemovedFrom.indexOf(parentId) === -1 && collectionFolders.indexOf(parentId) === -1) {
            return;
        }
    }

    itemsContainer.notifyRefreshNeeded();
}

function onPlaybackStopped(e, stopInfo) {
    const itemsContainer = this;
    const state = stopInfo.state;

    const eventsToMonitor = getEventsToMonitor(itemsContainer);
    // The stop report is still in flight when this event fires, so delay the refresh to give the server time to
    // record it. onPlaybackReported refreshes again once the report has been sent.
    if (state.NowPlayingItem && state.NowPlayingItem.MediaType === 'Video') {
        if (eventsToMonitor.indexOf('videoplayback') !== -1) {
            itemsContainer.notifyRefreshNeeded(false, USER_DATA_REFRESH_DELAY_MS);
            return;
        }
    } else if (state.NowPlayingItem?.MediaType === 'Audio' && eventsToMonitor.indexOf('audioplayback') !== -1) {
        itemsContainer.notifyRefreshNeeded(false, USER_DATA_REFRESH_DELAY_MS);
        return;
    }
}

function onPlaybackReported(e, isServerItem, method) {
    if (!isServerItem || method !== 'reportPlaybackStopped') {
        return;
    }

    const eventsToMonitor = getEventsToMonitor(this);
    if (eventsToMonitor.indexOf('videoplayback') !== -1 || eventsToMonitor.indexOf('audioplayback') !== -1) {
        // Events handlers run synchronously, so deferring the refresh makes it run after QueryClientEventHandler has
        // invalidated the cached queries, regardless of the order the handlers were registered in
        this.notifyRefreshNeeded(false, PLAYBACK_REPORTED_REFRESH_DELAY_MS);
    }
}

function addNotificationEvent(instance, name, handler, owner) {
    const localHandler = handler.bind(instance);
    Events.on(owner, name, localHandler);
    instance['event_' + name] = localHandler;
}

function removeNotificationEvent(instance, name, owner) {
    const handler = instance['event_' + name];
    if (handler) {
        Events.off(owner, name, handler);
        instance['event_' + name] = null;
    }
}

ItemsContainerPrototype.createdCallback = function () {
    this.classList.add('itemsContainer');
};

ItemsContainerPrototype.attachedCallback = function () {
    this.addEventListener('click', onClick);

    if (browser.touch) {
        this.addEventListener('contextmenu', disableEvent);
    } else if (this.getAttribute('data-contextmenu') !== 'false') {
        this.addEventListener('contextmenu', onContextMenu);
    }

    if (layoutManager.desktop || layoutManager.mobile && this.getAttribute('data-multiselect') !== 'false') {
        this.enableMultiSelect(true);
    }

    if (layoutManager.tv) {
        this.classList.add('itemsContainer-tv');
    }

    itemShortcuts.on(this, getShortcutOptions());

    const subscribeToApiClient = apiClient => apiClient ? [
        apiClient.subscribe([OutboundWebSocketMessageType.UserDataChanged], (msg) => onUserDataChanged(msg, this)),
        apiClient.subscribe([OutboundWebSocketMessageType.TimerCreated], (msg) => onTimerCreated(msg, this)),
        apiClient.subscribe([OutboundWebSocketMessageType.SeriesTimerCreated], (msg) => onSeriesTimerCreated(msg, this)),
        apiClient.subscribe([OutboundWebSocketMessageType.TimerCancelled], (msg) => onTimerCancelled(msg, this)),
        apiClient.subscribe([OutboundWebSocketMessageType.SeriesTimerCancelled], (msg) => onSeriesTimerCancelled(msg, this)),
        apiClient.subscribe([OutboundWebSocketMessageType.LibraryChanged], (msg) => onLibraryChanged(msg, this))
    ].filter(Boolean) : [];

    this._wsUnsubscribers = subscribeToApiClient(ServerConnections.currentApiClient());

    addNotificationEvent(this, PlaybackManagerEvent.PlaybackStop, onPlaybackStopped, playbackManager);
    addNotificationEvent(this, PlaybackManagerEvent.ReportPlayback, onPlaybackReported, playbackManager);

    if (this.getAttribute('data-dragreorder') === 'true') {
        this.enableDragReordering(true);
    }
};

ItemsContainerPrototype.detachedCallback = function () {
    clearRefreshInterval(this);

    this.enableMultiSelect(false);
    this.enableDragReordering(false);
    this.removeEventListener('click', onClick);
    this.removeEventListener('contextmenu', onContextMenu);
    this.removeEventListener('contextmenu', disableEvent);

    itemShortcuts.off(this, getShortcutOptions());

    this._wsUnsubscribers?.forEach(unsub => {
        unsub();
    });
    this._wsUnsubscribers = [];

    removeNotificationEvent(this, PlaybackManagerEvent.PlaybackStop, playbackManager);
    removeNotificationEvent(this, PlaybackManagerEvent.ReportPlayback, playbackManager);

    if (this.refreshTimeout) {
        clearTimeout(this.refreshTimeout);
        this.refreshTimeout = null;
    }

    this.fetchData = null;
    this.getItemsHtml = null;
    this.parentContainer = null;
};

ItemsContainerPrototype.pause = function () {
    clearRefreshInterval(this, true);
    this.paused = true;
};

ItemsContainerPrototype.resume = function (options) {
    this.paused = false;

    const refreshIntervalEndTime = this.refreshIntervalEndTime;
    if (refreshIntervalEndTime) {
        const remainingMs = refreshIntervalEndTime - new Date().getTime();
        if (remainingMs > 0 && !this.needsRefresh) {
            resetRefreshInterval(this, remainingMs);
        } else {
            this.needsRefresh = true;
            this.refreshIntervalEndTime = null;
        }
    }

    if (this.needsRefresh || (options?.refresh)) {
        return this.refreshItems();
    }

    return Promise.resolve();
};

ItemsContainerPrototype.refreshItems = function () {
    if (!this.fetchData) {
        return Promise.resolve();
    }

    if (this.paused) {
        this.needsRefresh = true;
        return Promise.resolve();
    }

    this.needsRefresh = false;

    return this.fetchData().then(onDataFetched.bind(this));
};

ItemsContainerPrototype.notifyRefreshNeeded = function (isInForeground, delayMs = REFRESH_DELAY_MS) {
    if (this.paused) {
        this.needsRefresh = true;
        return;
    }

    // Don't let a change with a longer delay (i.e. a background change) postpone a pending refresh with a shorter delay
    // (i.e. a user data change). Changes with the same or a shorter delay still debounce the pending refresh.
    if (isInForeground !== true && this.refreshTimeout && this.refreshTimeoutDelay < delayMs) {
        return;
    }

    const timeout = this.refreshTimeout;
    if (timeout) {
        clearTimeout(timeout);
        this.refreshTimeout = null;
    }

    if (isInForeground === true) {
        this.refreshItems();
    } else {
        this.refreshTimeoutDelay = delayMs;
        this.refreshTimeout = setTimeout(() => {
            this.refreshTimeout = null;
            this.refreshItems();
        }, delayMs);
    }
};

function clearRefreshInterval(itemsContainer, isPausing) {
    if (itemsContainer.refreshInterval) {
        clearInterval(itemsContainer.refreshInterval);
        itemsContainer.refreshInterval = null;

        if (!isPausing) {
            itemsContainer.refreshIntervalEndTime = null;
        }
    }
}

function resetRefreshInterval(itemsContainer, intervalMs) {
    clearRefreshInterval(itemsContainer);

    if (!intervalMs) {
        intervalMs = parseInt(itemsContainer.getAttribute('data-refreshinterval') || '0', 10);
    }

    if (intervalMs) {
        itemsContainer.refreshInterval = setInterval(itemsContainer.notifyRefreshNeeded.bind(itemsContainer), intervalMs);
        itemsContainer.refreshIntervalEndTime = new Date().getTime() + intervalMs;
    }
}

function onDataFetched(result) {
    // Skip updating if getItemsHtml is not defined.
    // This happens when the view is unloaded while the request is still pending.
    if (!this.getItemsHtml) return;

    const items = result.Items || result;

    const parentContainer = this.parentContainer;
    if (parentContainer) {
        if (items.length) {
            parentContainer.classList.remove('hide');
        } else {
            parentContainer.classList.add('hide');
        }
    }

    const activeElement = document.activeElement;
    let focusId;
    let hasActiveElement;

    if (this.contains(activeElement)) {
        hasActiveElement = true;
        focusId = activeElement.getAttribute('data-id');
    }

    this.innerHTML = this.getItemsHtml(items);

    imageLoader.lazyChildren(this);

    if (hasActiveElement) {
        setFocus(this, focusId);
    }

    resetRefreshInterval(this);

    if (this.afterRefresh) {
        this.afterRefresh(result);
    }
}

function setFocus(itemsContainer, focusId) {
    if (focusId) {
        const newElement = itemsContainer.querySelector('[data-id="' + focusId + '"]');
        if (newElement) {
            try {
                focusManager.focus(newElement);
                return;
            } catch (err) {
                console.error(err);
            }
        }
    }

    focusManager.autoFocus(itemsContainer);
}

document.registerElement('emby-itemscontainer', {
    prototype: ItemsContainerPrototype,
    extends: 'div'
});
