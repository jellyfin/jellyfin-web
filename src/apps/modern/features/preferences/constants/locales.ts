import { DATE_TIME_LOCALES, LOCALES } from 'constants/locales';
import globalize from 'lib/globalize';

const AUTO_OPTION = { value: 'auto', label: globalize.translate('Auto') };

export const LANGUAGE_OPTIONS = [
    AUTO_OPTION,
    ...LOCALES.map(({ code, name }) => ({ value: code, label: name }))
];

export const DATE_LOCALE_OPTIONS = [
    AUTO_OPTION,
    ...DATE_TIME_LOCALES.map(({ code, name }) => ({ value: code, label: name }))
];
