// eslint-plugin-import cannot resolve packages that only declare `exports` (fixed by #8976)
// eslint-disable-next-line import/no-unresolved
import legacy from '@vitejs/plugin-legacy';
// eslint-disable-next-line import/no-unresolved
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { visualizer } from 'rollup-plugin-visualizer';
// eslint-disable-next-line import/no-unresolved
import { defineConfig, type Rolldown } from 'vite';

import { entryLoaderPlugin } from './build/vite/entryLoader.mts';
import { es5LegacyPolyfillPlugin, es5WorkerPlugin } from './build/vite/es5.mts';
import { legacyUrlCheckPlugin, renderLegacyFontUrl } from './build/vite/legacy.mts';
import { libarchiveWorkerPlugin } from './build/vite/libarchive.mts';
import { staticFilesPlugin } from './build/vite/staticFiles.mts';
import packageJson from './package.json' with { type: 'json' };

const TARGETS = packageJson.browserslist;
const SRC = path.resolve(import.meta.dirname, 'src');

function getCommitSha() {
    try {
        // eslint-disable-next-line sonarjs/no-os-command-from-path
        return execFileSync('git', [ 'describe', '--always', '--dirty' ], { encoding: 'utf8' }).trim();
    } catch (error) {
        console.warn('Failed to get commit sha. Is git installed?', error);
        return '';
    }
}

/**
 * Files from `src/assets` and `src/themes` keep their path, as with webpack, and theme stylesheets
 * their `themes/<id>/theme.css` URL, which custom CSS and embedding clients may reference.
 */
function assetFileNames({ originalFileNames }: Rolldown.PreRenderedAsset) {
    const [ source ] = originalFileNames;
    if (source) {
        const file = path.relative(SRC, path.resolve(SRC, source)).split(path.sep).join('/');
        const theme = /^themes\/([^/]+)\/theme\.scss$/.exec(file);
        if (theme) return `themes/${theme[1]}/theme.css`;
        if (/^(?:assets|themes)\//.test(file)) return file;
    }
    return 'assets/[name]-[hash][extname]';
}

export default defineConfig(({ command, mode }) => {
    // `analyze` builds are production builds
    const isProduction = mode !== 'development';
    const es5Options = { targets: TARGETS, minify: isProduction };

    return {
        root: 'src',
        // For `.env.development`, which makes `build:development` a development build
        envDir: '..',
        // Relative URLs, so the client works from any path the server hosts it under
        base: './',
        define: {
            __COMMIT_SHA__: JSON.stringify(getCommitSha()),
            __JF_BUILD_VERSION__: JSON.stringify(
                command === 'serve' ? 'Dev Server' : process.env.JELLYFIN_VERSION || 'Release'
            ),
            __PACKAGE_JSON_NAME__: JSON.stringify(packageJson.name),
            __PACKAGE_JSON_VERSION__: JSON.stringify(packageJson.version),
            __USE_SYSTEM_FONTS__: JSON.stringify(Boolean(JSON.parse(process.env.USE_SYSTEM_FONTS || '0')))
        },
        resolve: {
            tsconfigPaths: true
        },
        json: {
            // Default exports only: named exports for every translation key slow the build and
            // bloat the legacy bundle. Large files are still emitted as `JSON.parse()` by default.
            namedExports: false
        },
        server: {
            port: 8080
        },
        plugins: [
            libarchiveWorkerPlugin(),
            staticFilesPlugin(command),
            react(),
            legacy({
                targets: TARGETS,
                // Usage-based ES polyfills for the modern build, since the code relies on core-js
                // for anything newer than the modern baseline (Chrome 105, Safari 16.4)
                modernPolyfills: true,
                // DOM APIs, which preset-env cannot detect from usage. Browsers that get the modern
                // build already have them all, so only the legacy build needs these.
                additionalLegacyPolyfills: [
                    // whatwg-fetch and abortcontroller-polyfill check for these when they load, before
                    // the usage-based core-js polyfills (which come after this list)
                    'core-js/modules/es.symbol.js',
                    'core-js/modules/es.symbol.iterator.js',
                    'core-js/modules/es.symbol.to-string-tag.js',
                    'core-js/modules/web.url-search-params.js',
                    'element-closest-polyfill',
                    'fast-text-encoding',
                    'intersection-observer',
                    'classlist.js',
                    'whatwg-fetch',
                    // Patches fetch, so it must come after whatwg-fetch
                    'abortcontroller-polyfill',
                    'proxy-polyfill',
                    // regenerator-runtime falls back to a CSP-incompatible `Function` call without globalThis
                    'core-js/proposals/global-this'
                ]
            }),
            es5LegacyPolyfillPlugin(es5Options),
            legacyUrlCheckPlugin(),
            entryLoaderPlugin(),
            mode === 'analyze' && visualizer({
                // The modern build, which is generated after the legacy one and replaces its report
                filename: 'dist/stats.html',
                gzipSize: true
            })
        ],
        build: {
            outDir: '../dist',
            emptyOutDir: true,
            // Files, as with webpack: a CSP may not allow `data:` fonts or images
            assetsInlineLimit: 0,
            // Terser, not Oxc: plugin-legacy minifies legacy chunks with Oxc for an ES2015 target, which
            // rewrites strings as template literals. Terser keeps them ES5 for the oldest targets.
            minify: isProduction ? 'terser' : false,
            sourcemap: !isProduction,
            rolldownOptions: {
                output: { assetFileNames }
            }
        },
        experimental: {
            renderBuiltUrl: renderLegacyFontUrl
        },
        worker: {
            // Classic workers, which every target supports
            format: 'iife',
            plugins: () => [ es5WorkerPlugin(es5Options) ],
            // es5WorkerPlugin minifies workers. Rolldown would otherwise reprint them after it,
            // for an esnext target (e.g. turning `{ Map: Map }` into `{ Map }`).
            rolldownOptions: {
                output: { minify: false }
            }
        }
    };
});
