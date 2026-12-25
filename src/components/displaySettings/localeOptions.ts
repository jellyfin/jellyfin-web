import escapeHtml from 'escape-html';

import type { LocaleDefinition } from 'constants/locales';

/** Appends an option for each locale to a locale picker */
export function appendLocaleOptions(select: HTMLSelectElement, locales: readonly LocaleDefinition[]) {
    select.insertAdjacentHTML('beforeend', locales.map(({ code, name }) => (
        `<option value="${escapeHtml(code)}">${escapeHtml(name)}</option>`
    )).join(''));
}
