import type { Locale } from 'date-fns';
import enUS from 'date-fns/locale/en-US';

import { type DateFnsLocaleId, getDateFnsLocaleId, LOCALES, normalizeLocaleCode } from 'constants/locales';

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

export const LOCALE_MAP: Readonly<Record<string, string>> = buildLocaleMap();

const DEFAULT_LOCALE = 'en-US';

type LocaleImporter = () => Promise<{ default: Locale }>;

// One literal import per date-fns locale used by LOCALES: the bundler emits one chunk per locale
// instead of one for every locale date-fns ships, and the dev server can pre-bundle them.
// `satisfies` keeps this in sync with LOCALES: a missing or unused id is a type error.
// TODO(vite): drop `/index.js` to use the ESM build. The splitChunks `name()` in webpack.common.js
// would currently name every ESM locale `node_modules.date-fns.esm`, merging them all into that
// initial bundle instead of emitting one chunk per locale.
/* eslint-disable @typescript-eslint/naming-convention -- keys are date-fns locale codes */
const LOCALE_IMPORTERS = {
    af: () => import('date-fns/locale/af/index.js'),
    ar: () => import('date-fns/locale/ar/index.js'),
    be: () => import('date-fns/locale/be/index.js'),
    bg: () => import('date-fns/locale/bg/index.js'),
    bn: () => import('date-fns/locale/bn/index.js'),
    bs: () => import('date-fns/locale/bs/index.js'),
    ca: () => import('date-fns/locale/ca/index.js'),
    cs: () => import('date-fns/locale/cs/index.js'),
    cy: () => import('date-fns/locale/cy/index.js'),
    da: () => import('date-fns/locale/da/index.js'),
    de: () => import('date-fns/locale/de/index.js'),
    el: () => import('date-fns/locale/el/index.js'),
    'en-GB': () => import('date-fns/locale/en-GB/index.js'),
    // The default locale is already bundled through the static import above.
    'en-US': () => Promise.resolve({ default: enUS }),
    eo: () => import('date-fns/locale/eo/index.js'),
    es: () => import('date-fns/locale/es/index.js'),
    et: () => import('date-fns/locale/et/index.js'),
    eu: () => import('date-fns/locale/eu/index.js'),
    'fa-IR': () => import('date-fns/locale/fa-IR/index.js'),
    fi: () => import('date-fns/locale/fi/index.js'),
    fr: () => import('date-fns/locale/fr/index.js'),
    'fr-CA': () => import('date-fns/locale/fr-CA/index.js'),
    gl: () => import('date-fns/locale/gl/index.js'),
    he: () => import('date-fns/locale/he/index.js'),
    hi: () => import('date-fns/locale/hi/index.js'),
    hr: () => import('date-fns/locale/hr/index.js'),
    hu: () => import('date-fns/locale/hu/index.js'),
    id: () => import('date-fns/locale/id/index.js'),
    is: () => import('date-fns/locale/is/index.js'),
    it: () => import('date-fns/locale/it/index.js'),
    ja: () => import('date-fns/locale/ja/index.js'),
    kk: () => import('date-fns/locale/kk/index.js'),
    ko: () => import('date-fns/locale/ko/index.js'),
    lb: () => import('date-fns/locale/lb/index.js'),
    lt: () => import('date-fns/locale/lt/index.js'),
    lv: () => import('date-fns/locale/lv/index.js'),
    mk: () => import('date-fns/locale/mk/index.js'),
    mn: () => import('date-fns/locale/mn/index.js'),
    ms: () => import('date-fns/locale/ms/index.js'),
    nb: () => import('date-fns/locale/nb/index.js'),
    nl: () => import('date-fns/locale/nl/index.js'),
    nn: () => import('date-fns/locale/nn/index.js'),
    pl: () => import('date-fns/locale/pl/index.js'),
    pt: () => import('date-fns/locale/pt/index.js'),
    'pt-BR': () => import('date-fns/locale/pt-BR/index.js'),
    ro: () => import('date-fns/locale/ro/index.js'),
    ru: () => import('date-fns/locale/ru/index.js'),
    sk: () => import('date-fns/locale/sk/index.js'),
    sl: () => import('date-fns/locale/sl/index.js'),
    sq: () => import('date-fns/locale/sq/index.js'),
    sr: () => import('date-fns/locale/sr/index.js'),
    sv: () => import('date-fns/locale/sv/index.js'),
    ta: () => import('date-fns/locale/ta/index.js'),
    te: () => import('date-fns/locale/te/index.js'),
    th: () => import('date-fns/locale/th/index.js'),
    tr: () => import('date-fns/locale/tr/index.js'),
    uk: () => import('date-fns/locale/uk/index.js'),
    vi: () => import('date-fns/locale/vi/index.js'),
    'zh-CN': () => import('date-fns/locale/zh-CN/index.js'),
    'zh-HK': () => import('date-fns/locale/zh-HK/index.js'),
    'zh-TW': () => import('date-fns/locale/zh-TW/index.js')
} satisfies Record<DateFnsLocaleId, LocaleImporter>;
/* eslint-enable @typescript-eslint/naming-convention */

let locale = enUS;
// Incremented by every `updateLocale` call, so only the most recent request is applied
let latestRequest = 0;

function isSupportedLocale(localeName: string): localeName is DateFnsLocaleId {
    return Object.prototype.hasOwnProperty.call(LOCALE_IMPORTERS, localeName);
}

export async function fetchLocale(localeName: string): Promise<Locale> {
    if (!isSupportedLocale(localeName)) throw new Error(`Unsupported date-fns locale: ${localeName}`);
    return (await LOCALE_IMPORTERS[localeName]()).default;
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
