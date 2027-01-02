import enUS from 'date-fns/locale/en-US';

const LOCALE_MAP: Record<string, string> = {
    'af': 'af',
    'ar': 'ar-DZ',
    'be-by': 'be',
    'bg-bg': 'bg',
    'bn': 'bn',
    'ca': 'ca',
    'cs': 'cs',
    'cy': 'cy',
    'da': 'da',
    'de': 'de',
    'el': 'el',
    'en-gb': 'en-GB',
    'en-us': 'en-US',
    'eo': 'eo',
    'es': 'es',
    'es-ar': 'es',
    'es-do': 'es',
    'es-mx': 'es',
    'et': 'et',
    'eu': 'eu',
    'fa': 'fa-IR',
    'fi': 'fi',
    'fr': 'fr',
    'fr-ca': 'fr-CA',
    'gl': 'gl',
    'gsw': 'de',
    'he': 'he',
    'hi-in': 'hi',
    'hr': 'hr',
    'hu': 'hu',
    'id': 'id',
    'is': 'is',
    'it': 'it',
    'ja': 'ja',
    'kk': 'kk',
    'ko': 'ko',
    'lt-lt': 'lt',
    'lv': 'lv',
    'ms': 'ms',
    'nb': 'nb',
    'nl': 'nl',
    'nn': 'nn',
    'pl': 'pl',
    'pt': 'pt',
    'pt-br': 'pt-BR',
    'pt-pt': 'pt',
    'ro': 'ro',
    'ru': 'ru',
    'sk': 'sk',
    'sl-si': 'sl',
    'sv': 'sv',
    'ta': 'ta',
    'th': 'th',
    'tr': 'tr',
    'uk': 'uk',
    'vi': 'vi',
    'zh-cn': 'zh-CN',
    'zh-hk': 'zh-HK',
    'zh-tw': 'zh-TW'
};

const DEFAULT_LOCALE = 'en-US';

let locale = enUS;

export function fetchLocale(localeName: string) {
    return import(`date-fns/locale/${localeName}/index.js`);
}

export function normalizeLocale(localeName: string) {
    return LOCALE_MAP[localeName]
        || LOCALE_MAP[localeName.replace(/-.*/, '')]
        || DEFAULT_LOCALE;
}

let latestRequestId = 0;
let pendingUpdate: Promise<void> = Promise.resolve();

/**
 * Loads and activates the date-fns locale for the given culture.
 * Only the most recent request is applied, even if an earlier one finishes later.
 * The returned promise never rejects: on failure the previous locale is kept.
 */
export function updateLocale(newLocale: string) {
    console.debug('[dateFnsLocale] updating date-fns locale', newLocale);
    const requestedLocale = normalizeLocale(newLocale);
    console.debug('[dateFnsLocale] mapped to date-fns locale', requestedLocale);

    const requestId = ++latestRequestId;
    const update = fetchLocale(requestedLocale)
        .then(newLocaleModule => {
            if (requestId !== latestRequestId) {
                console.debug('[dateFnsLocale] ignoring outdated date-fns locale', requestedLocale);
                return;
            }
            locale = newLocaleModule;
        })
        .catch(err => {
            console.error('[dateFnsLocale] failed to load date-fns locale', requestedLocale, err);
        });

    pendingUpdate = update;
    return update;
}

/**
 * Resolves once the most recent locale update has settled. If another update is
 * started while waiting, waits for that one too.
 */
export function whenLocaleReady(): Promise<void> {
    const current = pendingUpdate;
    return current.then(() => (current === pendingUpdate ? undefined : whenLocaleReady()));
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
