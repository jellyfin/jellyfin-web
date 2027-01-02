import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type DateFnsLocaleModule = typeof import('./dateFnsLocale');

/** Gates that control when the mocked locale modules finish loading. */
const gates = vi.hoisted(() => {
    const createGate = () => {
        let open: () => void = () => undefined;
        const promise = new Promise<void>(resolve => {
            open = resolve;
        });
        return { promise, open };
    };
    return { de: createGate(), es: createGate(), fr: createGate() };
});

vi.mock('date-fns/locale/de/index.js', async () => {
    await gates.de.promise;
    return { code: 'de', default: { code: 'de' } };
});

vi.mock('date-fns/locale/fr/index.js', async () => {
    await gates.fr.promise;
    return { code: 'fr', default: { code: 'fr' } };
});

vi.mock('date-fns/locale/es/index.js', async () => {
    await gates.es.promise;
    return { code: 'es', default: { code: 'es' } };
});

vi.mock('date-fns/locale/fi/index.js', () => {
    throw new Error('network error');
});

/** Lets pending promise callbacks run. */
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Utils: dateFnsLocale (concurrent updates)', () => {
    let getLocale: DateFnsLocaleModule['getLocale'];
    let updateLocale: DateFnsLocaleModule['updateLocale'];
    let whenLocaleReady: DateFnsLocaleModule['whenLocaleReady'];

    beforeEach(async () => {
        // Fresh module state (locale, pending update, request counter) for every test
        vi.resetModules();
        ({ getLocale, updateLocale, whenLocaleReady } = await import('./dateFnsLocale'));
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('Should resolve whenLocaleReady immediately when no update is pending', async () => {
        await expect(whenLocaleReady()).resolves.toBeUndefined();
        expect(getLocale().code).toBe('en-US');
    });

    it('Should apply only the latest locale when updates finish out of order', async () => {
        vi.spyOn(console, 'debug').mockImplementation(() => undefined);

        const deUpdate = updateLocale('de');
        const frUpdate = updateLocale('fr');
        let ready = false;
        void whenLocaleReady().then(() => {
            ready = true;
        });

        // The latest request (fr) finishes first
        gates.fr.open();
        await frUpdate;
        await flush();
        expect(getLocale().code).toBe('fr');

        // The outdated request (de) finishing later must not replace it
        gates.de.open();
        await deUpdate;
        await flush();
        expect(getLocale().code).toBe('fr');
        expect(ready).toBe(true);
    });

    it('Should wait for an update started while waiting', async () => {
        vi.spyOn(console, 'debug').mockImplementation(() => undefined);
        // Locale modules are cached after the first load, so this test uses its own gated locale
        void updateLocale('en-us');
        let ready = false;
        const waiting = whenLocaleReady().then(() => {
            ready = true;
        });

        const esUpdate = updateLocale('es');
        await flush();
        expect(ready).toBe(false);

        gates.es.open();
        await esUpdate;
        await waiting;
        expect(ready).toBe(true);
        expect(getLocale().code).toBe('es');
    });

    it('Should keep the previous locale and not reject when loading fails', async () => {
        vi.spyOn(console, 'debug').mockImplementation(() => undefined);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const previousCode = getLocale().code;

        await expect(updateLocale('fi')).resolves.toBeUndefined();
        await expect(whenLocaleReady()).resolves.toBeUndefined();

        expect(getLocale().code).toBe(previousCode);
        expect(consoleError).toHaveBeenCalledWith(
            '[dateFnsLocale] failed to load date-fns locale', 'fi', expect.any(Error)
        );
    });
});
