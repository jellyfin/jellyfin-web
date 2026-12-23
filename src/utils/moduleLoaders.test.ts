import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

import { LEGACY_ADMIN_ROUTES } from 'apps/dashboard/routes/_legacyRoutes';
import { ASYNC_ADMIN_ROUTES } from 'apps/dashboard/routes/_asyncRoutes';
import * as legacyAsyncRoutes from 'apps/legacy/routes/asyncRoutes';
import * as legacyLegacyRoutes from 'apps/legacy/routes/legacyRoutes';
import * as modernAsyncRoutes from 'apps/modern/routes/asyncRoutes';
import * as modernLegacyRoutes from 'apps/modern/routes/legacyRoutes';
import type { AsyncRoute } from 'components/router/AsyncRoute';
import type { LegacyRoute } from 'components/router/LegacyRoute';
import config from 'config.json';
import { AppType } from 'constants/appType';
import locales from 'lib/globalize/locales';

import { normalizeModuleKey, type ModuleLoader } from './moduleKey';
import {
    importDashboardController,
    importDashboardRoute,
    importDashboardView,
    importLegacyController,
    importLegacyRoute,
    importLegacyView,
    importModernRoute,
    importPlugin,
    importStrings,
    importTvProvider,
    importTvProviderTemplate,
    importWizardController,
    importWizardView
} from './moduleLoaders';

const SRC_DIR = join(import.meta.dirname, '..');

// These locales request a lowercase file name, but the files are named `bn_BD.json` etc.
// They already failed to load before the switch to globs.
const KNOWN_MISSING_STRINGS = [ 'bn_bd.json', 'es_do.json', 'ur_pk.json' ];

/** Collects route arrays from a module namespace, failing on any export that is not an array. */
const routeArrays = <T>(namespace: Record<string, unknown>): T[] => {
    const values = Object.values(namespace);
    expect(values.length).toBeGreaterThan(0);
    for (const value of values) {
        expect(Array.isArray(value)).toBe(true);
    }
    return (values as T[][]).flat();
};

/**
 * Lists files under a `src` directory as paths relative to it, using `/` separators. Dotfiles and
 * dot-directories are skipped, as the glob implementations skip them too.
 */
const listFiles = (dir: string, recursive: boolean): string[] => {
    const root = join(SRC_DIR, dir);
    const walk = (current: string): string[] => readdirSync(current, { withFileTypes: true })
        .filter(entry => !entry.name.startsWith('.'))
        .flatMap(entry => {
            const fullPath = join(current, entry.name);
            if (entry.isDirectory()) return recursive ? walk(fullPath) : [];
            return entry.isFile() ? [ relative(root, fullPath).split(sep).join('/') ] : [];
        });
    return walk(root);
};

const isExcluded = (file: string) => /\.(test|stories)\.[^/]+$|\.d\.ts$/.test(file);

const asyncRoutes: AsyncRoute[] = [
    ...ASYNC_ADMIN_ROUTES,
    ...routeArrays<AsyncRoute>(legacyAsyncRoutes),
    ...routeArrays<AsyncRoute>(modernAsyncRoutes)
];

const legacyRoutes: LegacyRoute[] = [
    ...LEGACY_ADMIN_ROUTES,
    ...routeArrays<LegacyRoute>(legacyLegacyRoutes),
    ...routeArrays<LegacyRoute>(modernLegacyRoutes)
];

const routeLoaders = {
    [AppType.Dashboard]: importDashboardRoute,
    [AppType.Legacy]: importLegacyRoute,
    [AppType.Modern]: importModernRoute
};

const viewLoaders = {
    [AppType.Dashboard]: [ importDashboardController, importDashboardView ],
    [AppType.Legacy]: [ importLegacyController, importLegacyView ],
    [AppType.Wizard]: [ importWizardController, importWizardView ]
} as const;

/**
 * Each scanned directory, whether its glob is recursive, the files it should match, whether it
 * excludes test, story and type declaration files (only the code globs do), and its loader.
 */
const directories: [string, boolean, RegExp, boolean, ModuleLoader<unknown>][] = [
    [ 'apps/dashboard/routes', true, /\.(js|tsx?)$/, true, importDashboardRoute ],
    [ 'apps/modern/routes', true, /\.(js|tsx?)$/, true, importModernRoute ],
    [ 'apps/legacy/routes', true, /\.(js|tsx?)$/, true, importLegacyRoute ],
    [ 'apps/dashboard/controllers', true, /\.(js|ts)$/, true, importDashboardController ],
    [ 'apps/dashboard/controllers', true, /\.html$/, false, importDashboardView ],
    [ 'apps/wizard/controllers', true, /\.(js|ts)$/, true, importWizardController ],
    [ 'apps/wizard/controllers', true, /\.html$/, false, importWizardView ],
    [ 'apps/legacy/controllers', true, /\.(js|ts)$/, true, importLegacyController ],
    [ 'apps/legacy/controllers', true, /\.html$/, false, importLegacyView ],
    [ 'plugins', true, /\.(js|tsx?)$/, true, importPlugin ],
    [ 'strings', false, /\.json$/, false, importStrings ],
    [ 'components/tvproviders', false, /\.(js|ts)$/, true, importTvProvider ]
];

describe('Utils: moduleLoaders', () => {
    describe('Directory coverage', () => {
        it.each(directories)('Should resolve exactly the modules in %s (%s)', (dir, recursive, pattern, excludes, loader) => {
            const files = listFiles(dir, recursive).filter(file => pattern.test(file));
            expect(files.length).toBeGreaterThan(0);

            const included = files.filter(file => !excludes || !isExcluded(file));
            for (const file of files) {
                expect(loader.has(file), file).toBe(included.includes(file));
            }

            // Catches globs that match more than they should, such as a recursive glob over a
            // directory that is meant to be scanned one level deep.
            expect(new Set(loader.keys())).toEqual(new Set(included.map(normalizeModuleKey)));
        });

        it('Should resolve exactly the Live TV provider templates', () => {
            const types = listFiles('components/tvproviders', false)
                .filter(file => file.endsWith('.template.html'))
                .map(file => file.replace(/\.template\.html$/, ''));
            expect(types.length).toBeGreaterThan(0);

            for (const type of types) {
                expect(importTvProviderTemplate.has(type), type).toBe(true);
            }
            expect(new Set(importTvProviderTemplate.keys())).toEqual(new Set(types));
        });

        it.each([
            [ 'example.test.ts', true ],
            [ 'example/plugin.stories.tsx', true ],
            [ 'example/types.d.ts', true ],
            [ 'example/plugin.ts', false ],
            [ 'testing.ts', false ]
        ])('Should treat "%s" as excluded: %s', (file, excluded) => {
            expect(isExcluded(file)).toBe(excluded);
        });
    });

    describe('Route definitions', () => {
        it('Should find the route definitions', () => {
            expect(asyncRoutes.length).toBeGreaterThan(40);
            expect(legacyRoutes.length).toBeGreaterThan(25);
        });

        it.each(asyncRoutes.map(({ path, page, type = AppType.Legacy }) => [ type, page ?? path ]))(
            'Should resolve the %s route page "%s"',
            (type, page) => {
                expect(routeLoaders[type as keyof typeof routeLoaders].has(page)).toBe(true);
            }
        );

        it.each(legacyRoutes.map(({ pageProps: { appType = AppType.Legacy, controller, view } }) => [ appType, controller, view ]))(
            'Should resolve the %s controller "%s" and view "%s"',
            (appType, controller, view) => {
                const [ loadController, loadView ] = viewLoaders[appType as keyof typeof viewLoaders];
                expect(loadController.has(controller)).toBe(true);
                expect(loadView.has(view)).toBe(true);
            }
        );
    });

    describe('Plugins and translations', () => {
        it('Should find the built-in plugins and locales', () => {
            expect(config.plugins.length).toBeGreaterThan(10);
            expect(locales.length).toBeGreaterThan(50);
        });

        it.each(config.plugins)('Should resolve the built-in plugin "%s"', plugin => {
            expect(importPlugin.has(plugin)).toBe(true);
        });

        it.each(locales.map(({ path }) => path).filter(path => !KNOWN_MISSING_STRINGS.includes(path)))(
            'Should resolve the translation file "%s"',
            path => {
                expect(importStrings.has(path)).toBe(true);
            }
        );

        // Fails once the file names are fixed, so this list gets removed.
        it.each(KNOWN_MISSING_STRINGS)('Should still not resolve the known missing translation "%s"', path => {
            expect(locales.some(locale => locale.path === path)).toBe(true);
            expect(importStrings.has(path)).toBe(false);
        });

        it('Should load a translation file', async () => {
            const { default: strings } = await importStrings('en-us.json');
            expect(strings.ButtonOk).toBe('OK');
        });
    });

    describe('Loading modules', () => {
        it.each([
            [ 'legacy', importLegacyView, 'session/login/index.html', 'id="loginPage"' ],
            [ 'dashboard', importDashboardView, 'livetvtuner.html', 'id="liveTvTunerPage"' ],
            [ 'wizard', importWizardView, 'start/index.html', 'id="wizardStartPage"' ]
        ])('Should load the %s view "%s" as a string', async (_app, loader, view, marker) => {
            const { default: html } = await loader(view);
            expect(typeof html).toBe('string');
            expect(html).toContain(marker);
        });

        // Controllers, providers and plugins are not loaded here: they pull in app modules that
        // need the bundler's build-time defines. Their resolution is covered by `has` above.
        it('Should load a Live TV provider template', async () => {
            const { default: html } = await importTvProviderTemplate('xmltv');
            expect(html).toContain('class="chkAllTuners"');
        });

        it('Should reject unknown Live TV provider templates', async () => {
            expect(importTvProviderTemplate.has('missing')).toBe(false);
            await expect(importTvProviderTemplate('missing')).rejects.toThrow('Cannot find module');
        });
    });
});
