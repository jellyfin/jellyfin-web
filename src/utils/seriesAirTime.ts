import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import { DayOfWeek } from '@jellyfin/sdk/lib/generated-client/models/day-of-week';
import { SeriesStatus } from '@jellyfin/sdk/lib/generated-client/models/series-status';
import { format, isValid, parse, type Locale } from 'date-fns';

import globalize from 'lib/globalize';
import { getLocale } from 'utils/dateFnsLocale';

/** Days of the week in JS `Date#getDay()` order. */
const DAYS_OF_WEEK: DayOfWeek[] = [
    DayOfWeek.Sunday,
    DayOfWeek.Monday,
    DayOfWeek.Tuesday,
    DayOfWeek.Wednesday,
    DayOfWeek.Thursday,
    DayOfWeek.Friday,
    DayOfWeek.Saturday
];

/**
 * Formats the server may return for `AirTime`. The value is a free-form string
 * coming from metadata providers, so a few common English forms are accepted.
 */
const AIR_TIME_FORMATS = [
    'H:mm',
    'H:mm:ss',
    'h:mm a',
    'h:mma',
    'h a',
    'ha'
];

// A fixed, DST-free reference date used only to carry the parsed time of day
const REFERENCE_DATE = new Date(2000, 0, 1);

/**
 * Localizes a free-form air time (e.g. "20:00" or "8:00 PM").
 * Returns the original string if it cannot be parsed.
 */
export function localizeAirTime(airTime: string, locale: Locale = getLocale()) {
    const value = airTime.trim();

    for (const timeFormat of AIR_TIME_FORMATS) {
        const date = parse(value, timeFormat, REFERENCE_DATE);
        if (isValid(date)) {
            return format(date, 'p', { locale });
        }
    }

    return value;
}

/** Returns the matching `DayOfWeek` for a (case-insensitive) day name, if any. */
function toDayOfWeek(value: string) {
    const lowerValue = value.trim().toLowerCase();
    return DAYS_OF_WEEK.find(day => day.toLowerCase() === lowerValue);
}

/**
 * Returns the localized name of a day of the week, in the formatting (in-sentence)
 * form, since it is substituted into a sentence.
 */
export function localizeDayOfWeek(dayOfWeek: DayOfWeek, locale: Locale = getLocale()) {
    const dayIndex = DAYS_OF_WEEK.indexOf(dayOfWeek);
    if (dayIndex === -1) throw new RangeError(`Invalid day of week: ${dayOfWeek}`);

    const date = new Date(REFERENCE_DATE);
    // Move the reference date to the requested weekday
    date.setDate(date.getDate() + dayIndex - date.getDay());
    return format(date, 'EEEE', { locale });
}

interface ListFormatLike {
    format: (list: string[]) => string
}

type ListFormatConstructor = new (
    locales?: string,
    options?: { style?: 'long' | 'short' | 'narrow', type?: 'conjunction' | 'disjunction' | 'unit' }
) => ListFormatLike;

/** Joins a list using the locale's conjunction rules when `Intl.ListFormat` is available. */
function formatList(list: string[], localeCode: string | undefined) {
    // Intl.ListFormat is not in the ES2015 lib, is missing on some supported browsers and is
    // not polyfilled by core-js. It is read at call time so tests can stub it.
    const ListFormat = (Intl as { ListFormat?: ListFormatConstructor }).ListFormat;

    if (typeof ListFormat === 'function') {
        try {
            return new ListFormat(localeCode, { style: 'long', type: 'conjunction' }).format(list);
        } catch {
            // Invalid or unsupported locale tag (RangeError): fall through to the basic join
        }
    }

    return list.join(', ');
}

/** Returns a sorted, de-duplicated list of air days, starting at the locale's first day of the week. */
function sortAirDays(airDays: string[], locale: Locale) {
    const weekStartsOn = locale.options?.weekStartsOn ?? 0;
    const getOffset = (day: DayOfWeek) => (DAYS_OF_WEEK.indexOf(day) - weekStartsOn + 7) % 7;
    const days = new Set<DayOfWeek>();

    for (const airDay of airDays) {
        const day = toDayOfWeek(airDay);
        if (day) days.add(day);
    }

    return Array.from(days).sort((a, b) => getOffset(a) - getOffset(b));
}

/**
 * Translation keys for each combination. Keys are written out in full so they can be
 * found by the string tooling (scripts/unused.py).
 */
export const AIR_TIME_KEYS = {
    aired: {
        at: 'SeriesAiredAt',
        daily: 'SeriesAiredDaily',
        dailyAt: 'SeriesAiredDailyAt',
        on: 'SeriesAiredOn',
        onAt: 'SeriesAiredOnAt'
    },
    airs: {
        at: 'SeriesAirsAt',
        daily: 'SeriesAirsDaily',
        dailyAt: 'SeriesAirsDailyAt',
        on: 'SeriesAirsOn',
        onAt: 'SeriesAirsOnAt'
    }
} as const;

/**
 * Builds the localized "Airs …" / "Aired …" text for a series.
 * Returns an empty string when there is no schedule information.
 */
export function getSeriesAirTimeText(
    item: Pick<BaseItemDto, 'AirTime' | 'Status'> & { AirDays?: string[] | null },
    locale: Locale = getLocale()
) {
    const keys = item.Status === SeriesStatus.Ended ? AIR_TIME_KEYS.aired : AIR_TIME_KEYS.airs;
    const airDays = sortAirDays(item.AirDays || [], locale);
    const airTime = item.AirTime?.trim() ? localizeAirTime(item.AirTime, locale) : '';

    if (airDays.length === DAYS_OF_WEEK.length) {
        return airTime ? globalize.translate(keys.dailyAt, airTime) : globalize.translate(keys.daily);
    }

    if (airDays.length) {
        // The conjunction is part of the sentence, so it follows the UI language
        const days = formatList(
            airDays.map(day => localizeDayOfWeek(day, locale)),
            globalize.getCurrentLocale()
        );
        return airTime ? globalize.translate(keys.onAt, days, airTime) : globalize.translate(keys.on, days);
    }

    return airTime ? globalize.translate(keys.at, airTime) : '';
}
