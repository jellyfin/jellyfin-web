import { describe, expect, it, vi } from 'vitest';

import { createModuleLoader, normalizeModuleKey } from './moduleKey';

/** Builds a fake `import.meta.glob` result whose loaders resolve to the given values. */
const fixture = <T>(entries: [string, T][]): Record<string, () => Promise<T>> =>
    Object.fromEntries(entries.map(([ modulePath, value ]) => [ modulePath, () => Promise.resolve(value) ]));

describe('Utils: moduleKey', () => {
    describe('Function: normalizeModuleKey', () => {
        it.each([
            [ 'quickConnect/index.tsx?raw', 'quickConnect' ],
            [ 'quickConnect/index.tsx#hash', 'quickConnect' ],
            [ './a/index.tsx?x#y', 'a' ],
            [ 'a#b?c', 'a' ],
            [ './itemDetails/index', 'itemDetails' ],
            [ 'itemDetails/index.html', 'itemDetails' ],
            [ 'itemDetails/', 'itemDetails' ],
            [ 'a//', 'a' ],
            [ 'a/index/', 'a' ],
            [ 'user\\settings.tsx', 'user/settings' ],
            [ 'user/settings.tsx', 'user/settings' ],
            [ 'x.js', 'x' ],
            [ 'x.jsx', 'x' ],
            [ 'x.mjs', 'x' ],
            [ 'x.cjs', 'x' ],
            [ 'x.ts', 'x' ],
            [ 'x.cts', 'x' ],
            [ 'schedulesdirect.template.html', 'schedulesdirect.template' ],
            [ 'a.test.tsx', 'a.test' ],
            [ 'foo.d.ts', 'foo.d' ],
            [ 'style.scss', 'style.scss' ],
            [ 'en-us.json', 'en-us' ],
            [ 'index.tsx', '' ],
            [ 'index', '' ],
            [ '', '' ]
        ])('Should normalise "%s" to "%s"', (modulePath, expected) => {
            expect(normalizeModuleKey(modulePath)).toBe(expected);
        });
    });

    describe('Function: createModuleLoader', () => {
        const modules = fixture([
            [ '../controllers/home.js', 'home' ],
            [ '../controllers/music/musicartists.js', 'musicartists' ],
            [ '../controllers/session/login/index.js', 'login' ],
            [ '../controllers/index.js', 'root' ]
        ]);
        const load = createModuleLoader(modules, '../controllers/');

        it.each([
            [ 'home', 'home' ],
            [ 'home.js', 'home' ],
            [ './home', 'home' ],
            [ 'music/musicartists', 'musicartists' ],
            [ 'music\\musicartists', 'musicartists' ],
            [ 'session/login/index', 'login' ],
            [ 'session/login', 'login' ],
            [ 'index', 'root' ],
            [ '', 'root' ]
        ])('Should resolve "%s"', async (request, expected) => {
            expect(load.has(request)).toBe(true);
            await expect(load(request)).resolves.toBe(expected);
        });

        it('Should list the normalised keys', () => {
            expect(new Set(load.keys())).toEqual(new Set([ '', 'home', 'music/musicartists', 'session/login' ]));
        });

        it('Should reject unknown requests', async () => {
            expect(load.has('missing')).toBe(false);
            await expect(load('missing')).rejects.toThrow('Cannot find module \'missing\' in ../controllers/');
        });

        it('Should match requests case-sensitively', async () => {
            expect(load.has('Home')).toBe(false);
            await expect(load('Home')).rejects.toThrow('Cannot find module');
        });

        it('Should not resolve paths outside the base directory', async () => {
            expect(load.has('../controllers/home')).toBe(false);
            await expect(load('../controllers/home')).rejects.toThrow();
        });

        it('Should reject, not throw, for a missing request', async () => {
            const result = load(undefined as unknown as string);
            expect(result).toBeInstanceOf(Promise);
            await expect(result).rejects.toThrow();
        });

        it('Should pass on a rejection from the module itself', async () => {
            const error = new Error('chunk failed to load');
            const failing = createModuleLoader(Object.fromEntries([ [ '../x/a.js', () => Promise.reject(error) ] ]), '../x/');
            await expect(failing('a')).rejects.toBe(error);
        });

        it('Should call the module loader on every request', async () => {
            const loadModule = vi.fn(() => Promise.resolve('a'));
            const loader = createModuleLoader(Object.fromEntries([ [ '../x/a.js', loadModule ] ]), '../x/');
            await loader('a');
            await loader('a');
            expect(loadModule).toHaveBeenCalledTimes(2);
        });

        it('Should handle an empty glob result', async () => {
            const empty = createModuleLoader({}, '../x/');
            expect(empty.keys()).toEqual([]);
            expect(empty.has('')).toBe(false);
            expect(empty.has('a')).toBe(false);
            await expect(empty('a')).rejects.toThrow('Cannot find module');
        });

        it.each([
            [ 'a file and a directory index', '../routes/users.tsx', '../routes/users/index.tsx', 'users' ],
            [ 'two extensions', '../routes/users.js', '../routes/users.ts', 'users' ]
        ])('Should throw when %s resolve to the same key', (_label, first, second, key) => {
            expect(() => createModuleLoader(fixture([
                [ first, 'first' ],
                [ second, 'second' ]
            ]), '../routes/')).toThrow(`both resolve as '${key}'`);
        });

        it('Should throw when a module is outside the base directory', () => {
            expect(() => createModuleLoader(fixture([
                [ '../strings/en-us.json', {} ]
            ]), '../plugins/')).toThrow('outside of base directory');
        });

        it('Should throw when the base directory has no trailing slash', () => {
            expect(() => createModuleLoader(fixture([
                [ '../plugins/syncPlay/plugin.ts', {} ]
            ]), '../plugins')).toThrow('must end with \'/\'');
        });
    });
});
