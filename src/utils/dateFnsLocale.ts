import enUS from 'date-fns/locale/en-US';

import { getDateFnsLocaleId, LOCALES, normalizeLocaleCode } from 'constants/locales';

/**
 * Maps normalized locale codes to date-fns locale ids.
 * Base languages (e.g. `bn` for `bn_BD`) are also mapped when every locale of
 * that language uses the same date-fns locale, so browser languages resolve.
 */
function buildLocaleMap() {
    const map: Record<string, string> = {};
    const baseLanguages: Record<string, Set<string>> = {};

    for (const locale of LOCALES) {
        const id = getDateFnsLocaleId(locale);
        if (!id) continue;

        const code = normalizeLocaleCode(locale.code);
        map[code] = id;

        const base = code.replace(/-.*/, '');
        baseLanguages[base] ??= new Set();
        baseLanguages[base].add(id);
    }

    for (const [ base, ids ] of Object.entries(baseLanguages)) {
        if (!map[base] && ids.size === 1) {
            map[base] = [ ...ids ][0];
        }
    }

    return map;
}

const LOCALE_MAP = buildLocaleMap();

const DEFAULT_LOCALE = 'en-US';

let locale = enUS;
// Incremented by every `updateLocale` call, so only the most recent request is applied
let latestRequest = 0;

export function fetchLocale(localeName: string) {
    return import(`date-fns/locale/${localeName}/index.js`);
}

export function normalizeLocale(localeName: string) {
    const code = normalizeLocaleCode(localeName);
    return LOCALE_MAP[code]
        || LOCALE_MAP[code.replace(/-.*/, '')]
        || DEFAULT_LOCALE;
}

export async function updateLocale(newLocale: string) {
    const request = ++latestRequest;
    console.debug('[dateFnsLocale] updating date-fns locale', newLocale);
    const localeString = normalizeLocale(newLocale);
    console.debug('[dateFnsLocale] mapped to date-fns locale', localeString);
    const fetchedLocale = await fetchLocale(localeString);

    // A newer request was made while this one was loading
    if (request !== latestRequest) {
        console.debug('[dateFnsLocale] discarding outdated date-fns locale', localeString);
        return;
    }

    locale = fetchedLocale;
}

export function getLocale() {
    return locale;
}

export function getLocaleWithSuffix() {
    return {
        addSuffix: true,
        locale
    };
}
