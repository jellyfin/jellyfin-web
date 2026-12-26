import type { ConfigEnv, Plugin } from 'vite';
import { viteStaticCopy, type Target } from 'vite-plugin-static-copy';

// Paths are relative to Vite's root (`src`)

/** Files loaded by URL at runtime, copied as-is into `libraries/` */
const LIBRARIES = [
    'native-promise-only/npo.js',
    'libarchive.js/dist/worker-bundle.js',
    'libarchive.js/dist/libarchive.wasm',
    '@jellyfin/libass-wasm/dist/js/default.woff2',
    '@jellyfin/libass-wasm/dist/js/subtitles-octopus-worker.js',
    '@jellyfin/libass-wasm/dist/js/subtitles-octopus-worker.wasm',
    '@jellyfin/libass-wasm/dist/js/subtitles-octopus-worker-legacy.js',
    'pdfjs-dist/build/pdf.worker.js'
];

/** Copied from node_modules, so the dev server needs to serve them too */
const PACKAGE_TARGETS: Target[] = [
    {
        src: '../node_modules/@jellyfin/ux-web/favicons/{favicon.ico,touchicon*.png}',
        dest: 'favicons',
        rename: { stripBase: true }
    },
    {
        src: LIBRARIES.map(library => `../node_modules/${library}`),
        dest: 'libraries',
        rename: { stripBase: true }
    }
];

/** Files from `src`, which the dev server already serves from its root */
const SOURCE_TARGETS: Target[] = [
    { src: 'assets', dest: '.' },
    { src: [ 'config.json', 'manifest.json', 'robots.txt' ], dest: '.' }
];

export const staticFilesPlugin = (command: ConfigEnv['command']): Plugin[] => viteStaticCopy({
    targets: command === 'build' ? [ ...SOURCE_TARGETS, ...PACKAGE_TARGETS ] : PACKAGE_TARGETS
});
