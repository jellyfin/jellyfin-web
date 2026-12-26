/**
 * The single source of truth for the locales supported by the web client.
 *
 * Everything that needs a list of locales (translation loading, date-fns
 * locale mapping, the language and date/time locale pickers) derives it from
 * this table. `locales.test.ts` verifies the entries against the translation
 * files in `src/strings` and the locales shipped by date-fns.
 *
 * The entries live in `LOCALE_TABLE`, which keeps their literal types so
 * `DateFnsLocaleId` can be derived from it. Everything else reads `LOCALES`.
 */
export interface LocaleDefinition {
    /**
     * The value stored in the user settings.
     * NOTE: Changing this will reset the preference of existing users.
     */
    code: string;
    /** The name of the locale in its own language (endonym), shown in pickers */
    name: string;
    /**
     * The basename of the translation file in `src/strings`, if it differs
     * from `code`. Must match the file name exactly, including case.
     */
    file?: string;
    /**
     * The date-fns locale id, if it differs from `code`.
     * `null` means date-fns has no matching locale.
     */
    dateFns?: string | null;
    /** Whether the locale is offered as a date/time locale (default: true) */
    isOfferedForDateTime?: boolean;
}

/**
 * The locale entries. Add new locales here.
 * `as const` keeps the literal codes and ids for `DateFnsLocaleId`.
 */
const LOCALE_TABLE = [
    { code: 'af', name: 'Afrikaans' },
    { code: 'ar', name: 'العربية' },
    { code: 'be-BY', name: 'Беларуская', file: 'be-by', dateFns: 'be' },
    { code: 'bg-BG', name: 'Български', file: 'bg-bg', dateFns: 'bg' },
    { code: 'bn_BD', name: 'বাংলা (বাংলাদেশ)', dateFns: 'bn' },
    { code: 'bs', name: 'Bosanski' },
    { code: 'ca', name: 'Català' },
    { code: 'cs', name: 'Čeština' },
    { code: 'cy', name: 'Cymraeg' },
    { code: 'da', name: 'Dansk' },
    { code: 'de', name: 'Deutsch' },
    { code: 'el', name: 'Ελληνικά' },
    { code: 'en-GB', name: 'English (United Kingdom)', file: 'en-gb' },
    { code: 'en-US', name: 'English', file: 'en-us' },
    { code: 'eo', name: 'Esperanto' },
    { code: 'es', name: 'Español' },
    { code: 'es_419', name: 'Español americano', dateFns: 'es' },
    { code: 'es-AR', name: 'Español (Argentina)', file: 'es-ar', dateFns: 'es' },
    { code: 'es_DO', name: 'Español (Dominicana)', dateFns: 'es' },
    { code: 'es-MX', name: 'Español (México)', file: 'es-mx', dateFns: 'es' },
    { code: 'et', name: 'Eesti' },
    // NOTE: Euskara has never been offered as a date/time locale
    { code: 'eu', name: 'Euskara', isOfferedForDateTime: false },
    { code: 'fa', name: 'فارسی', dateFns: 'fa-IR' },
    { code: 'fi', name: 'Suomi' },
    { code: 'fil', name: 'Filipino', dateFns: null },
    { code: 'fo', name: 'Føroyskt', dateFns: null },
    { code: 'fr', name: 'Français' },
    { code: 'fr-CA', name: 'Français (Canada)', file: 'fr-ca' },
    { code: 'ga', name: 'Gaeilge', dateFns: null },
    { code: 'gl', name: 'Galego' },
    { code: 'gsw', name: 'Schwiizerdütsch', dateFns: 'de' },
    { code: 'he', name: 'עִבְרִית' },
    { code: 'hi-IN', name: 'हिन्दी', file: 'hi-in', dateFns: 'hi' },
    { code: 'hr', name: 'Hrvatski' },
    { code: 'hu', name: 'Magyar' },
    { code: 'id', name: 'Bahasa Indonesia' },
    { code: 'is-IS', name: 'Íslenska', file: 'is-is', dateFns: 'is' },
    { code: 'it', name: 'Italiano' },
    { code: 'ja', name: '日本語' },
    { code: 'kk', name: 'Qazaqşa' },
    { code: 'ko', name: '한국어' },
    { code: 'lb', name: 'Lëtzebuergesch' },
    { code: 'lt-LT', name: 'Lietuvių', file: 'lt-lt', dateFns: 'lt' },
    { code: 'lv', name: 'Latviešu' },
    { code: 'mk', name: 'Македонски' },
    { code: 'ml', name: 'മലയാളം', dateFns: null },
    { code: 'mn', name: 'Монгол хэл' },
    { code: 'mr', name: 'मराठी', dateFns: null },
    { code: 'ms', name: 'Bahasa Melayu' },
    { code: 'nb', name: 'Norsk bokmål' },
    { code: 'ne', name: 'नेपाली', dateFns: null },
    { code: 'nl', name: 'Nederlands' },
    { code: 'nn', name: 'Norsk nynorsk' },
    { code: 'pa', name: 'ਪੰਜਾਬੀ', dateFns: null },
    { code: 'pl', name: 'Polski' },
    { code: 'pr', name: 'Pirate', dateFns: null },
    { code: 'pt', name: 'Português' },
    { code: 'pt-BR', name: 'Português (Brasil)', file: 'pt-br' },
    { code: 'pt-PT', name: 'Português (Portugal)', file: 'pt-pt', dateFns: 'pt' },
    { code: 'ro', name: 'Românește' },
    { code: 'ru', name: 'Русский' },
    { code: 'sk', name: 'Slovenčina' },
    { code: 'sl-SI', name: 'Slovenščina', file: 'sl-si', dateFns: 'sl' },
    { code: 'sq', name: 'Shqip' },
    { code: 'sr', name: 'Српски' },
    { code: 'sv', name: 'Svenska' },
    { code: 'ta', name: 'தமிழ்' },
    { code: 'te', name: 'తెలుగు' },
    { code: 'th', name: 'ภาษาไทย' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'uk', name: 'Українська' },
    { code: 'ur_PK', name: 'اُردُو', dateFns: null },
    { code: 'vi', name: 'Tiếng Việt' },
    { code: 'zh-CN', name: '汉语 (简化字)', file: 'zh-cn' },
    { code: 'zh-HK', name: '廣東話 (香港)', file: 'zh-hk' },
    { code: 'zh-TW', name: '漢語 (繁体字)', file: 'zh-tw' }
] as const satisfies readonly LocaleDefinition[];

// `extends string | null` lets an explicit `dateFns: undefined` fall back to `code`, as `getDateFnsLocaleId` does
type DateFnsLocaleIdOf<L> = L extends { dateFns: infer Id extends string | null }
    ? Extract<Id, string>
    : L extends { code: infer Code extends string } ? Code : never;

/**
 * Every date-fns locale id used by `LOCALES`: the `dateFns` id of each entry,
 * or its `code` when `dateFns` is not set. Entries with `dateFns: null` add none.
 */
export type DateFnsLocaleId = DateFnsLocaleIdOf<(typeof LOCALE_TABLE)[number]>;

/**
 * Every locale supported by the web client.
 * Typed wide on purpose, so consumers don't get a union of every entry.
 * Entries are added to `LOCALE_TABLE`.
 */
export const LOCALES: readonly LocaleDefinition[] = LOCALE_TABLE;

/** Normalizes a locale code for comparisons (e.g. `pt_BR` -> `pt-br`) */
export function normalizeLocaleCode(code: string) {
    return code.replace(/_/g, '-').toLowerCase();
}

/** The basename of the translation file in `src/strings` */
export function getTranslationFile(locale: LocaleDefinition) {
    return locale.file ?? locale.code;
}

/** The date-fns locale id, or `null` if date-fns does not support the locale */
export function getDateFnsLocaleId(locale: LocaleDefinition) {
    return locale.dateFns === undefined ? locale.code : locale.dateFns;
}

/** The locales offered in the date/time locale picker */
export const DATE_TIME_LOCALES = LOCALES.filter(locale => locale.isOfferedForDateTime !== false);
