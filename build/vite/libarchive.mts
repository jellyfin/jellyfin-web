import type { Plugin } from 'vite';

const LIBARCHIVE_ENTRY = /[\\/]node_modules[\\/]libarchive\.js[\\/]dist[\\/]libarchive\.js$/;
const FALLBACK_WORKER_URL = /\bnew\s+URL\s*\(\s*(['"]\.\/worker-bundle\.js['"])\s*,\s*import\.meta\.url\s*\)/g;

/**
 * Stops Vite from bundling libarchive.js's fallback worker.
 * The comics player always passes the `workerUrl` of the copy in `libraries/` (see staticFiles.mts),
 * while bundling the fallback would build that prebuilt module worker a second time.
 */
export const libarchiveWorkerPlugin = (): Plugin => ({
    name: 'jellyfin:libarchive-worker',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
        if (!LIBARCHIVE_ENTRY.test(id.split('?', 1)[0])) return null;

        const matches = [ ...code.matchAll(FALLBACK_WORKER_URL) ];
        // Fail loudly if a libarchive.js update changes the pattern, instead of bundling the worker
        if (matches.length !== 1) {
            throw new Error(`Expected one libarchive.js fallback worker URL, found ${matches.length}`);
        }

        return {
            code: code.replace(FALLBACK_WORKER_URL, 'new URL(/* @vite-ignore */ $1, import.meta.url)'),
            map: null
        };
    }
});
