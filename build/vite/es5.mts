import { createRequire } from 'node:module';

import { transformAsync } from '@babel/core';
import presetEnv from '@babel/preset-env';
import { minify as terser } from 'terser';
import type { Plugin } from 'vite';

import { isLegacyBundle } from './legacy.mts';

const CORE_JS_VERSION: string = createRequire(import.meta.url)('core-js/package.json').version;

const LEGACY_POLYFILL_CHUNK = /(?:^|\/)polyfills-legacy-[^/]+\.js$/;
const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const CORE_JS_FILE = /[\\/]node_modules[\\/]core-js[\\/]/;

export interface Es5Options {
    /** Browserslist targets */
    targets: string[]
    minify: boolean
}

interface SourceMap {
    mappings: string
}

/**
 * Transpiles a self-contained classic script (no imports or exports) for the given targets.
 * Returns a source map of the change when `sourceMaps` is set, for builds without minification.
 */
async function toEs5Script(code: string, filename: string, { targets, minify }: Es5Options, sourceMaps = false) {
    const result = await transformAsync(code, {
        babelrc: false,
        browserslistConfigFile: false,
        configFile: false,
        comments: false,
        compact: true,
        filename,
        presets: [ [ presetEnv, { bugfixes: true, modules: false, targets, useBuiltIns: false } ] ],
        sourceMaps: sourceMaps && !minify,
        sourceType: 'script'
    });
    if (!result?.code) throw new Error(`Babel produced no output for ${filename}`);

    // Babel adds its helpers at the top level, which would make them globals in a classic script.
    // The wrapper's first line shifts the code down one line, so the map does too.
    const wrapped = `!function(){\n${result.code}\n}();`;
    if (!minify) {
        const map = result.map as SourceMap | null | undefined;
        return { code: wrapped, map: map ? { ...map, mappings: `;${map.mappings}` } : null };
    }

    const minified = await terser(wrapped, { ecma: 5, safari10: true });
    if (!minified.code) throw new Error(`Terser produced no output for ${filename}`);
    return { code: minified.code, map: null };
}

/**
 * Builds workers for the legacy targets, which @vitejs/plugin-legacy does not process.
 * Goes in `worker.plugins`, with `worker.format: 'iife'` so workers run as classic scripts.
 *
 * Workers do not get the legacy polyfill chunk, so the ES polyfills they use are bundled into them.
 */
export const es5WorkerPlugin = (options: Es5Options): Plugin => ({
    name: 'jellyfin:es5-worker',
    apply: 'build',
    transform: {
        // After Vite has compiled TypeScript
        order: 'post',
        async handler(code, id) {
            const file = id.split('?', 1)[0];
            if (id.startsWith('\0') || !SCRIPT_FILE.test(file) || CORE_JS_FILE.test(file)) return null;

            const result = await transformAsync(code, {
                babelrc: false,
                browserslistConfigFile: false,
                configFile: false,
                filename: file,
                presets: [ [ presetEnv, {
                    bugfixes: true,
                    corejs: CORE_JS_VERSION,
                    modules: false,
                    targets: options.targets,
                    useBuiltIns: 'usage'
                } ] ],
                sourceMaps: true,
                sourceType: 'module'
            });
            if (!result?.code) throw new Error(`Babel produced no output for ${file}`);
            return { code: result.code, map: result.map };
        }
    },
    async renderChunk(code, chunk, outputOptions) {
        if (!chunk.isEntry) return null;
        if (outputOptions.format !== 'iife') {
            throw new Error(`Worker ${chunk.fileName} must be built as an IIFE classic script`);
        }
        return toEs5Script(code, chunk.fileName, options, !!outputOptions.sourcemap);
    }
});

/**
 * Transpiles the legacy polyfill chunk, which @vitejs/plugin-legacy builds without Babel,
 * so the DOM polyfills it bundles can still contain ES2015+ syntax.
 * https://github.com/vitejs/vite/issues/10284
 */
export const es5LegacyPolyfillPlugin = (options: Es5Options): Plugin => ({
    name: 'jellyfin:es5-legacy-polyfills',
    apply: 'build',
    generateBundle: {
        // After plugin-legacy has added the polyfill chunk to the bundle
        order: 'post',
        async handler(_outputOptions, bundle) {
            if (!isLegacyBundle(bundle)) return;

            // Fail loudly if a plugin-legacy update renames or moves the chunk
            const polyfills = Object.values(bundle).filter(output => (
                output.type === 'chunk' && LEGACY_POLYFILL_CHUNK.test(output.fileName)
            ));
            if (polyfills.length !== 1 || polyfills[0].type !== 'chunk') {
                this.error(`Expected one legacy polyfill chunk, found ${polyfills.length}`);
            }

            const [ chunk ] = polyfills;
            // plugin-legacy emits the chunk's source map as a separate asset, which would no
            // longer match. Transpiling drops the sourceMappingURL comment, so drop the map too.
            delete bundle[`${chunk.fileName}.map`];
            chunk.code = (await toEs5Script(chunk.code, chunk.fileName, options)).code;
        }
    }
});
