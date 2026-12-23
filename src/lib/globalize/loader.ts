import { getTranslationFile, LOCALES } from 'constants/locales';

import globalize from './index';

const translations = LOCALES.map(locale => ({
    lang: locale.code,
    path: `${getTranslationFile(locale)}.json`
}));

export function loadCoreDictionary() {
    globalize.defaultModule('core');
    return globalize.loadStrings({
        name: 'core',
        translations
    });
}
