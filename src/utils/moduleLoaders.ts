/**
 * Loaders for modules that are selected by name at runtime: route pages, legacy view controllers
 * and their HTML views, built-in plugins, translation files and Live TV provider editors.
 *
 * Each directory is scanned with `import.meta.glob`, which webpack (5.109+) and Vite both support
 * with the same syntax. Every matched file becomes its own lazily loaded chunk.
 *
 * Route globs skip the route tables (`routes.tsx`, `asyncRoutes/`, `legacyRoutes/`, …) and pages
 * the routers import statically: they are never loaded by name, and a module that is also imported
 * statically stays in its importer's chunk, so listing it here only adds an unused loader.
 */

import type { ComponentType } from 'react';

import { createModuleLoader, type ModuleLoader } from './moduleKey';

/** A lazily imported React Router route module (the page component as the default export). */
export interface RouteModule {
    default: ComponentType
    [exportName: string]: unknown
}

/** A legacy view controller module (a constructor as the default export). */
export interface ControllerModule {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    default: new (...args: any[]) => any
    [exportName: string]: unknown
}

/** A built-in plugin module (a plugin constructor as the default export). */
export type PluginModule = ControllerModule;

/** An HTML template imported as a string (the markup as the default export). */
export interface HtmlModule {
    default: string
}

/** A translation file (`strings/<culture>.json`): translation keys mapped to strings. */
export interface StringsModule {
    default: Record<string, string>
    [key: string]: unknown
}

/** Loads a dashboard route page from `apps/dashboard/routes`. */
export const importDashboardRoute = createModuleLoader(
    import.meta.glob<RouteModule>([
        '../apps/dashboard/routes/**/*.js',
        '../apps/dashboard/routes/**/*.ts',
        '../apps/dashboard/routes/**/*.tsx',
        '!../apps/dashboard/routes/routes.tsx',
        '!../apps/dashboard/routes/_asyncRoutes.ts',
        '!../apps/dashboard/routes/_legacyRoutes.ts',
        '!../apps/dashboard/routes/**/*.test.*',
        '!../apps/dashboard/routes/**/*.stories.*',
        '!../apps/dashboard/routes/**/*.d.ts'
    ]),
    '../apps/dashboard/routes/'
);

/** Loads an experimental (modern) route page from `apps/modern/routes`. */
export const importModernRoute = createModuleLoader(
    import.meta.glob<RouteModule>([
        '../apps/modern/routes/**/*.js',
        '../apps/modern/routes/**/*.ts',
        '../apps/modern/routes/**/*.tsx',
        '!../apps/modern/routes/routes.tsx',
        '!../apps/modern/routes/asyncRoutes/**',
        '!../apps/modern/routes/legacyRoutes/**',
        // Imported by routes.tsx, since it combines new controls with the legacy view
        '!../apps/modern/routes/video/**',
        '!../apps/modern/routes/**/*.test.*',
        '!../apps/modern/routes/**/*.stories.*',
        '!../apps/modern/routes/**/*.d.ts'
    ]),
    '../apps/modern/routes/'
);

/** Loads a legacy route page from `apps/legacy/routes`. */
export const importLegacyRoute = createModuleLoader(
    import.meta.glob<RouteModule>([
        '../apps/legacy/routes/**/*.js',
        '../apps/legacy/routes/**/*.ts',
        '../apps/legacy/routes/**/*.tsx',
        '!../apps/legacy/routes/routes.tsx',
        '!../apps/legacy/routes/asyncRoutes/**',
        '!../apps/legacy/routes/legacyRoutes/**',
        '!../apps/legacy/routes/**/*.test.*',
        '!../apps/legacy/routes/**/*.stories.*',
        '!../apps/legacy/routes/**/*.d.ts'
    ]),
    '../apps/legacy/routes/'
);

/** Loads a view controller from `apps/dashboard/controllers`. */
export const importDashboardController = createModuleLoader(
    import.meta.glob<ControllerModule>([
        '../apps/dashboard/controllers/**/*.js',
        '../apps/dashboard/controllers/**/*.ts',
        '!../apps/dashboard/controllers/**/*.test.*',
        '!../apps/dashboard/controllers/**/*.stories.*',
        '!../apps/dashboard/controllers/**/*.d.ts'
    ]),
    '../apps/dashboard/controllers/'
);

/** Loads an HTML view (for example `livetvtuner.html`) from `apps/dashboard/controllers`. */
export const importDashboardView = createModuleLoader(
    import.meta.glob<HtmlModule>('../apps/dashboard/controllers/**/*.html', { query: '?raw' }),
    '../apps/dashboard/controllers/'
);

/** Loads a view controller from `apps/wizard/controllers`. */
export const importWizardController = createModuleLoader(
    import.meta.glob<ControllerModule>([
        '../apps/wizard/controllers/**/*.js',
        '../apps/wizard/controllers/**/*.ts',
        '!../apps/wizard/controllers/**/*.test.*',
        '!../apps/wizard/controllers/**/*.stories.*',
        '!../apps/wizard/controllers/**/*.d.ts'
    ]),
    '../apps/wizard/controllers/'
);

/** Loads an HTML view (for example `start/index.html`) from `apps/wizard/controllers`. */
export const importWizardView = createModuleLoader(
    import.meta.glob<HtmlModule>('../apps/wizard/controllers/**/*.html', { query: '?raw' }),
    '../apps/wizard/controllers/'
);

/**
 * Loads a view controller from `apps/legacy/controllers`. Tab controllers in subdirectories pass
 * the directory prefix, for example `music/musicartists`.
 */
export const importLegacyController = createModuleLoader(
    import.meta.glob<ControllerModule>([
        '../apps/legacy/controllers/**/*.js',
        '../apps/legacy/controllers/**/*.ts',
        '!../apps/legacy/controllers/**/*.test.*',
        '!../apps/legacy/controllers/**/*.stories.*',
        '!../apps/legacy/controllers/**/*.d.ts'
    ]),
    '../apps/legacy/controllers/'
);

/** Loads an HTML view (for example `session/login/index.html`) from `apps/legacy/controllers`. */
export const importLegacyView = createModuleLoader(
    import.meta.glob<HtmlModule>('../apps/legacy/controllers/**/*.html', { query: '?raw' }),
    '../apps/legacy/controllers/'
);

/**
 * Loads a built-in plugin, for example `playAccessValidation/plugin`. Only the `plugin` entry of
 * each plugin directory is a plugin; the other files are its own modules.
 */
export const importPlugin = createModuleLoader(
    import.meta.glob<PluginModule>([
        '../plugins/*/plugin.js',
        '../plugins/*/plugin.ts',
        '../plugins/*/plugin.tsx'
    ]),
    '../plugins/'
);

/** Loads a translation file, for example `en-us.json`. */
export const importStrings = createModuleLoader(
    import.meta.glob<StringsModule>('../strings/*.json'),
    '../strings/'
);

/** Loads a Live TV guide provider editor, for example `xmltv`. */
export const importTvProvider = createModuleLoader(
    import.meta.glob<ControllerModule>([
        '../components/tvproviders/*.js',
        '../components/tvproviders/*.ts',
        '!../components/tvproviders/*.test.*',
        '!../components/tvproviders/*.stories.*',
        '!../components/tvproviders/*.d.ts'
    ]),
    '../components/tvproviders/'
);

const loadTvProviderTemplate = createModuleLoader(
    import.meta.glob<HtmlModule>('../components/tvproviders/*.template.html', { query: '?raw' }),
    '../components/tvproviders/'
);

/** Loads the HTML template of a Live TV guide provider editor, for example `xmltv`. */
export const importTvProviderTemplate: ModuleLoader<HtmlModule> = Object.assign(
    (type: string) => loadTvProviderTemplate(`${type}.template`),
    {
        has: (type: string) => loadTvProviderTemplate.has(`${type}.template`),
        keys: () => loadTvProviderTemplate.keys().map(key => key.replace(/\.template$/, ''))
    }
);
