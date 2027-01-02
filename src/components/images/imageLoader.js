import Worker from '@/components/images/blurhash.worker.ts'; // eslint-disable-line import/default
import * as lazyLoader from '@/components/lazyLoader/lazyLoaderIntersectionObserver';
import * as userSettings from '@/scripts/settings/userSettings';
import '@/components/images/style.scss';

const MAX_CONCURRENT_PRELOADS = 4;
const MAX_LOAD_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;
const UNLOAD_DELAY_MS = 5000;
// A preload holding a slot this long gives up its slot (it keeps loading, still applies and still counts as in flight)
const PRELOAD_SLOT_TIMEOUT_MS = 4000;
// Card preloads only start while fewer than this many requests are in flight, stalled ones included, so a slow
// server does not get a growing pile of requests. Kept below the HTTP/1.1 per-host connection limit (6) so
// one-off images and API requests still get a connection when card requests hang.
const MAX_IN_FLIGHT_PRELOADS = 5;
// A request in flight this long stops counting toward the in-flight cap (it keeps loading and still applies)
const PRELOAD_IN_FLIGHT_TIMEOUT_MS = 30000;

// Card jobs { elem, state } waiting for a preload slot, FIFO
const pendingQueue = [];
let activeCount = 0;
let inFlightCount = 0;

const worker = new Worker();
const targetDic = {};
worker.addEventListener(
    'message',
    ({ data: { pixels, hsh, width, height } }) => {
        const elems = targetDic[hsh];
        if (elems?.length) {
            for (const elem of elems) {
                drawBlurhash(elem, pixels, width, height);
            }
            delete targetDic[hsh];
        }
    }
);

export function lazyImage(elem, source = elem.getAttribute('data-src')) {
    if (!source) {
        return;
    }

    // One-off images (backdrop, logo, artwork) start right away, ahead of queued card images
    fillImageElement(elem, source, true);
}

function drawBlurhash(target, pixels, width, height) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(width, height);

    imgData.data.set(pixels);
    ctx.putImageData(imgData, 0, 0);

    requestAnimationFrame(() => {
        // This class is just an utility class, so users can customize the canvas using their own CSS.
        canvas.classList.add('blurhash-canvas');

        target.parentNode.insertBefore(canvas, target);
        target.classList.add('blurhashed');
        target.removeAttribute('data-blurhash');
    });
}

function itemBlurhashing(target, hash) {
    try {
        // Although the default values recommended by Blurhash developers is 32x32, a size of 20x20 seems to be the sweet spot for us,
        // improving the performance and reducing the memory usage, while retaining almost full blur quality.
        // Lower values had more visible pixelation
        const width = 20;
        const height = 20;
        targetDic[hash] = (targetDic[hash] || []).filter(item => item !== target);
        targetDic[hash].push(target);

        worker.postMessage({
            hash,
            width,
            height
        });
    } catch (err) {
        console.error(err);
        target.classList.add('non-blurhashable');
        return;
    }
}

export function fillImage(entry) {
    if (!entry) {
        throw new Error('entry cannot be null');
    }
    const target = entry.target;
    let source;

    if (target) {
        source = target.getAttribute('data-src');
    } else {
        source = entry;
    }

    if (entry.isIntersecting) {
        if (target) {
            clearUnloadTimer(target);
        }
        if (source) {
            fillImageElement(target, source);
        }
    } else if (target) {
        if (source) {
            // Not loaded yet (queued, in flight or retrying): stop it, do not unload
            cancelImageLoad(target);
        } else {
            const rect = entry.boundingClientRect;
            // A zero-sized rect means a hidden (display: none) view, keep the image
            if (!rect || rect.width !== 0 || rect.height !== 0) {
                scheduleUnload(target);
            }
        }
    }
}

function scheduleUnload(elem) {
    if (elem.imageUnloadTimer) {
        return;
    }

    elem.imageUnloadTimer = setTimeout(() => {
        elem.imageUnloadTimer = null;

        if (elem.isConnected === false) {
            return;
        }
        if (elem.getClientRects().length === 0) {
            return;
        }
        if (elem.hasAttribute('data-src')) {
            return;
        }

        emptyImageElement(elem);
    }, UNLOAD_DELAY_MS);
}

function clearUnloadTimer(elem) {
    if (elem.imageUnloadTimer) {
        clearTimeout(elem.imageUnloadTimer);
    }
    elem.imageUnloadTimer = null;
}

function onAnimationEnd(event) {
    const elem = event.target;
    requestAnimationFrame(() => {
        const canvas = elem.previousSibling;
        if (elem.classList.contains('blurhashed') && canvas?.tagName === 'CANVAS') {
            canvas.classList.add('lazy-hidden');
        }

        // HACK: Hide the content of the card padder
        elem.parentNode?.querySelector('.cardPadder')?.classList.add('lazy-hidden-children');
    });
    elem.removeEventListener('animationend', onAnimationEnd);
}

function fillImageElement(elem, url, priority = false) {
    if (url === undefined) {
        throw new TypeError('url cannot be undefined');
    }

    const existing = elem.imageLoadState;
    if (existing) {
        if (existing.url === url) {
            if (existing.retryTimer) {
                // Waiting for a retry: restart right away
                clearTimeout(existing.retryTimer);
                existing.retryTimer = null;
                existing.retries = 0;
                elem.classList.add('lazy-hidden');
                enqueueJob(elem, existing);
            }
            // Otherwise it is already queued, in flight or waiting for a frame
            return;
        }
        cancelImageLoad(elem);
    }

    const state = {
        url,
        retries: 0,
        preloader: null,
        detach: null,
        retryTimer: null,
        slotTimer: null,
        inFlight: false,
        inFlightTimer: null,
        queued: false,
        slotHeld: false,
        priority: !!priority
    };
    elem.imageLoadState = state;

    elem.classList.add('lazy-hidden');
    elem.addEventListener('animationend', onAnimationEnd);

    enqueueJob(elem, state);
}

function enqueueJob(elem, state) {
    if (state.priority) {
        // One-off images start right away, skipping both caps, so queued card preloads cannot hold them back.
        // They still take a slot and count as in flight, so card preloads back off meanwhile.
        startJob(elem, state);
        return;
    }

    state.queued = true;
    pendingQueue.push({ elem, state });
    pumpQueue();
}

function pumpQueue() {
    while (activeCount < MAX_CONCURRENT_PRELOADS && inFlightCount < MAX_IN_FLIGHT_PRELOADS && pendingQueue.length) {
        const job = pendingQueue.shift();
        job.state.queued = false;

        // Skip cards that left view or were superseded
        if (job.elem.imageLoadState !== job.state) {
            continue;
        }

        startJob(job.elem, job.state);
    }
}

function startJob(elem, state) {
    activeCount++;
    state.slotHeld = true;
    startPreload(elem, state);
}

function releaseInFlight(state) {
    if (state.inFlightTimer) {
        clearTimeout(state.inFlightTimer);
        state.inFlightTimer = null;
    }
    if (state.inFlight) {
        state.inFlight = false;
        inFlightCount--;
        // A stalled request finishing may unblock a queue held back only by the in-flight cap
        pumpQueue();
    }
}

// Load and error release the in-flight count (through detach) and then the slot; each pumps, which is harmless
function releaseSlot(state) {
    if (state.slotHeld) {
        state.slotHeld = false;
        activeCount--;
        pumpQueue();
    }
}

function startPreload(elem, state) {
    const url = state.url;
    const preloaderImg = new Image();
    state.preloader = preloaderImg;

    // Runs at most once per request (on load, error or cancel). A request that never settles is released by its timers.
    const detach = () => {
        preloaderImg.removeEventListener('load', onLoad);
        preloaderImg.removeEventListener('error', onError);
        state.preloader = null;
        state.detach = null;
        releaseInFlight(state);
    };
    state.detach = detach;

    function onLoad() {
        clearSlotTimer(state);
        detach();
        releaseSlot(state);

        if (elem.imageLoadState !== state) {
            return;
        }

        requestAnimationFrame(() => {
            if (elem.imageLoadState !== state) {
                return;
            }

            if (elem.tagName !== 'IMG') {
                elem.style.backgroundImage = "url('" + url + "')";
            } else {
                elem.setAttribute('src', url);
            }
            elem.removeAttribute('data-src');

            if (userSettings.enableFastFadein()) {
                elem.classList.add('lazy-image-fadein-fast');
            } else {
                elem.classList.add('lazy-image-fadein');
            }
            elem.classList.remove('lazy-hidden');
            elem.imageLoadState = null;
        });
    }

    function onError() {
        clearSlotTimer(state);
        detach();
        releaseSlot(state);

        if (elem.imageLoadState !== state) {
            return;
        }

        // Clear an image applied by an earlier load so the fallback is shown, not stale art
        if (elem.tagName !== 'IMG') {
            elem.style.backgroundImage = '';
        } else {
            elem.setAttribute('src', '');
        }

        // Restore the fallback (blurhash/placeholder) and keep data-src
        elem.classList.remove('lazy-hidden');

        if (state.retries < MAX_LOAD_RETRIES) {
            const delay = RETRY_BASE_DELAY_MS * Math.pow(2, state.retries);
            state.retries++;
            state.retryTimer = setTimeout(() => onRetry(elem, state), delay);
        } else {
            elem.imageLoadState = null;
        }
    }

    preloaderImg.addEventListener('load', onLoad);
    preloaderImg.addEventListener('error', onError);
    // Free the slot of a stalled request without cancelling it, so a late load still applies the image
    state.slotTimer = setTimeout(() => {
        state.slotTimer = null;
        releaseSlot(state);
    }, PRELOAD_SLOT_TIMEOUT_MS);
    // Likewise stop counting a hung request toward the in-flight cap, or a few could block cards for good
    inFlightCount++;
    state.inFlight = true;
    state.inFlightTimer = setTimeout(() => {
        state.inFlightTimer = null;
        releaseInFlight(state);
    }, PRELOAD_IN_FLIGHT_TIMEOUT_MS);

    preloaderImg.src = url;
}

function clearSlotTimer(state) {
    if (state.slotTimer) {
        clearTimeout(state.slotTimer);
        state.slotTimer = null;
    }
}

function onRetry(elem, state) {
    state.retryTimer = null;

    // Detached element (e.g. a destroyed view's backdrop or logo): nothing to retry.
    // Strict check so browsers without isConnected (Chrome < 54) fall through.
    if (elem.isConnected === false) {
        if (elem.imageLoadState === state) {
            elem.imageLoadState = null;
        }
        return;
    }

    if (elem.imageLoadState === state) {
        elem.classList.add('lazy-hidden');
        enqueueJob(elem, state);
    }
}

function cancelImageLoad(elem) {
    const state = elem.imageLoadState;
    if (!state) {
        return;
    }

    // Invalidate any pending callbacks
    elem.imageLoadState = null;

    if (state.retryTimer) {
        clearTimeout(state.retryTimer);
        state.retryTimer = null;
    }

    if (state.queued) {
        const index = pendingQueue.findIndex(job => job.state === state);
        if (index !== -1) {
            pendingQueue.splice(index, 1);
        }
        state.queued = false;
    }

    clearSlotTimer(state);

    const preloaderImg = state.preloader;
    if (preloaderImg) {
        state.detach?.();
        preloaderImg.src = '';
        state.preloader = null;
    }

    releaseSlot(state);

    if (elem.hasAttribute('data-src')) {
        elem.classList.remove('lazy-hidden');
    }
}

function emptyImageElement(elem) {
    clearUnloadTimer(elem);
    elem.removeEventListener('animationend', onAnimationEnd);
    const canvas = elem.previousSibling;
    if (canvas?.tagName === 'CANVAS') {
        canvas.classList.remove('lazy-hidden');
    }

    // HACK: Unhide the content of the card padder
    elem.parentNode?.querySelector('.cardPadder')?.classList.remove('lazy-hidden-children');

    let url;

    if (elem.tagName !== 'IMG') {
        url = elem.style.backgroundImage.slice(4, -1).replace(/"/g, '');
        elem.style.backgroundImage = 'none';
    } else {
        url = elem.getAttribute('src');
        elem.setAttribute('src', '');
    }
    elem.setAttribute('data-src', url);

    elem.classList.remove('lazy-image-fadein-fast', 'lazy-image-fadein');
    elem.classList.add('lazy-hidden');
}

export function lazyChildren(elem) {
    if (userSettings.enableBlurhash()) {
        for (const lazyElem of elem.querySelectorAll('.lazy')) {
            const blurhashstr = lazyElem.getAttribute('data-blurhash');
            if (!lazyElem.classList.contains('blurhashed', 'non-blurhashable') && blurhashstr) {
                itemBlurhashing(lazyElem, blurhashstr);
            } else if (!blurhashstr && !lazyElem.classList.contains('blurhashed')) {
                lazyElem.classList.add('non-blurhashable');
            }
        }
    }

    lazyLoader.lazyChildren(elem, fillImage);
}

export function getPrimaryImageAspectRatio(items) {
    const values = [];

    for (let i = 0, length = items.length; i < length; i++) {
        const ratio = items[i].PrimaryImageAspectRatio || 0;

        if (!ratio) {
            continue;
        }

        values[values.length] = ratio;
    }

    if (!values.length) {
        return null;
    }

    // Use the median
    values.sort(function (a, b) {
        return a - b;
    });

    const half = Math.floor(values.length / 2);

    let result;

    if (values.length % 2) {
        result = values[half];
    } else {
        result = (values[half - 1] + values[half]) / 2.0;
    }

    // If really close to 2:3 (poster image), just return 2:3
    const aspect2x3 = 2 / 3;
    if (Math.abs(aspect2x3 - result) <= 0.15) {
        return aspect2x3;
    }

    // If really close to 16:9 (episode image), just return 16:9
    const aspect16x9 = 16 / 9;
    if (Math.abs(aspect16x9 - result) <= 0.2) {
        return aspect16x9;
    }

    // If really close to 1 (square image), just return 1
    if (Math.abs(1 - result) <= 0.15) {
        return 1;
    }

    // If really close to 4:3 (poster image), just return 2:3
    const aspect4x3 = 4 / 3;
    if (Math.abs(aspect4x3 - result) <= 0.15) {
        return aspect4x3;
    }

    return result;
}

export function setLazyImage(element, url) {
    element.classList.add('lazy');
    element.setAttribute('data-src', url);
    lazyImage(element);
}

/**
 * Stops a pending load of an element filled with lazyImage/setLazyImage.
 * Call it before clearing such an element, so a queued, in-flight or retrying
 * load cannot apply a stale image afterwards.
 * @param {HTMLElement} elem
 */
export function cancelLazyImage(elem) {
    if (!elem.imageLoadState) {
        return;
    }
    cancelImageLoad(elem);
    // cancelImageLoad only removes this when data-src is set, one-off images have none
    elem.classList.remove('lazy-hidden');
}

export default {
    cancelLazyImage: cancelLazyImage,
    setLazyImage: setLazyImage,
    fillImage: fillImage,
    lazyImage: lazyImage,
    lazyChildren: lazyChildren,
    getPrimaryImageAspectRatio: getPrimaryImageAspectRatio
};
