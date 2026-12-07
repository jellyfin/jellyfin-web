import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';

import { whenLocaleReady } from 'utils/dateFnsLocale';
import { getSeriesAirTimeText } from 'utils/seriesAirTime';

/** The latest render request per element, used to drop outdated asynchronous renders. */
const latestRenders = new WeakMap<Element, symbol>();

/**
 * Renders the localized air schedule of a series into `element`, hiding it when
 * the item is not a series or has no schedule. Waits for the date-fns locale so
 * weekdays and times are not rendered in the fallback locale.
 */
export function renderSeriesAirTime(element: HTMLElement, item: BaseItemDto) {
    const renderId = Symbol('renderSeriesAirTime');
    latestRenders.set(element, renderId);

    if (item.Type !== BaseItemKind.Series) {
        element.classList.add('hide');
        return Promise.resolve();
    }

    return whenLocaleReady().then(() => {
        // The element was re-rendered (e.g. for another item) while waiting
        if (latestRenders.get(element) !== renderId) return;

        let text = '';
        try {
            text = getSeriesAirTimeText(item);
        } catch (err) {
            console.error('[renderSeriesAirTime] failed to format the air time', err);
        }

        if (text) {
            element.textContent = text;
            element.classList.remove('hide');
        } else {
            element.classList.add('hide');
        }
    });
}
