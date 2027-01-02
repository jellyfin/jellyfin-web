import { createHash } from 'node:crypto';
import path from 'node:path';

// eslint-disable-next-line import/no-unresolved
import { cspHashes } from '@vitejs/plugin-legacy';
import type { Plugin } from 'vite';

import { isLegacyBundle, isLegacyChunk } from './legacy.mts';

/**
 * The classic script index.html loads. Clients that embed the web client look for this name:
 * jellyfin-android intercepts its request to inject the native shell first, and jellyfin-tizen
 * inserts its scripts before `script[src^=main]`.
 */
const LOADER_FILE = 'main.jellyfin.bundle.js';
const MODERN_FLAG = '__jellyfinModernBuild';
const MODERN_ENTRY_DIR = 'assets';

const SCRIPT_TAG = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const MODULE_PRELOAD_TAG = /<link\b[^>]*\brel=(["'])modulepreload\1[^>]*>/g;
/** Marks removed tags, so the lines they leave empty can be dropped */
const REMOVED = '\0';
const ATTRIBUTE = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
/** The `import'data:…'` plugin-legacy prepends to modern entry chunks, with either quote style */
const DATA_URL_GUARD = /import\s*(?:'data:text\/javascript,(?:[^'\\]|\\.)*'|"data:text\/javascript,(?:[^"\\]|\\.)*")\s*;?/g;
const DATA_URL_IMPORT = /import\(?["'`]data:/;
const CROSSORIGIN_ATTRIBUTE = / crossorigin(?:=(["'])[^"']*\1)?/;

const contentHash = (source: string) => createHash('sha256').update(source).digest('base64url').slice(0, 8);

function parseAttributes(source: string) {
    const attributes: Record<string, string> = {};
    for (const [ , name, doubleQuoted, singleQuoted, unquoted ] of source.matchAll(ATTRIBUTE)) {
        attributes[name.toLowerCase()] = doubleQuoted ?? singleQuoted ?? unquoted ?? '';
    }
    return attributes;
}

/** Output file name of a URL index.html uses, which is relative to the page (`base: './'`) */
const toFileName = (url: string) => path.posix.normalize(url);

/** Import specifier for `target`, from a module in the directory `fromDir` */
function relativeSpecifier(fromDir: string, target: string) {
    const relative = path.posix.relative(fromDir, target);
    return relative.startsWith('.') ? relative : `./${relative}`;
}

interface Entries {
    modernScripts: string[]
    modulePreloads: string[]
    legacyPolyfills: string
    legacyEntry: string
}

/** Takes the tags plugin-legacy injected out of index.html */
function extractEntries(html: string): { html: string, entries: Entries } {
    const modernScripts: string[] = [];
    const modulePreloads: string[] = [];
    const inlineScripts = new Set<string>();
    let legacyPolyfills: string | undefined;
    let legacyEntry: string | undefined;

    html = html.replace(SCRIPT_TAG, (_tag, attributeSource: string, content: string) => {
        const attributes = parseAttributes(attributeSource);

        if (attributes.id === 'vite-legacy-polyfill') legacyPolyfills = attributes.src;
        else if (attributes.id === 'vite-legacy-entry') legacyEntry = attributes['data-src'];
        else if (attributes.type === 'module' && attributes.src) modernScripts.push(attributes.src);
        else if (attributes.src) throw new Error(`Unexpected script in index.html: ${attributes.src}`);

        if (content.trim()) {
            const hash = createHash('sha256').update(content).digest('base64');
            if (!cspHashes.includes(hash)) {
                throw new Error(`Unexpected inline script in index.html: ${content.slice(0, 80)}`);
            }
            inlineScripts.add(hash);
        }
        return REMOVED;
    });

    html = html.replace(MODULE_PRELOAD_TAG, tag => {
        const { href } = parseAttributes(tag.slice('<link'.length));
        if (href) modulePreloads.push(href);
        return REMOVED;
    });

    html = html
        .split('\n')
        .filter(line => line.replaceAll(REMOVED, '').trim() || !line.includes(REMOVED))
        .join('\n')
        .replaceAll(REMOVED, '');

    // Fail loudly if a plugin-legacy update changes how it loads the builds
    if (!legacyPolyfills || !legacyEntry || !modernScripts.length || inlineScripts.size !== cspHashes.length) {
        throw new Error('index.html does not have the scripts @vitejs/plugin-legacy is expected to inject');
    }

    return { html, entries: { modernScripts, modulePreloads, legacyPolyfills, legacyEntry } };
}

/**
 * The modern build's entry: runs plugin-legacy's feature checks, then imports the modern chunks.
 * Older engines fail to parse or run it, before downloading any of the modern build.
 */
function createModernEntry({ modernScripts, modulePreloads }: Entries) {
    const specifier = (url: string) => relativeSpecifier(MODERN_ENTRY_DIR, toFileName(url));
    const [ first, ...rest ] = modernScripts.map(specifier);
    const preloads = [ ...rest, ...modulePreloads.map(specifier) ];
    const imports = rest.reduce(
        (chain, next) => `${chain}.then(()=>import(${JSON.stringify(next)}))`,
        `import(${JSON.stringify(first)})`
    );

    return 'if(!import.meta.resolve)throw Error("import.meta.resolve not supported");'
        + 'import.meta.url;import("_").catch(()=>1);(async function*(){})().next();'
        + `window.${MODERN_FLAG}=true;`
        + `for(const u of ${JSON.stringify(preloads)}){const l=document.createElement("link");`
        + 'l.rel="modulepreload";l.href=new URL(u,import.meta.url).href;document.head.appendChild(l)}'
        // Once the checks pass, the legacy build cannot take over a partly run modern one
        + `${imports}.catch(e=>console.error("Failed to load the modern build",e));\n`;
}

/** The classic ES5 script that picks a build, so index.html needs no inline scripts */
function createLoader(modernEntryUrl: string, { legacyPolyfills, legacyEntry }: Entries) {
    return `(function () {
    var legacyStarted = false;

    function startLegacy() {
        if (legacyStarted) return;
        legacyStarted = true;

        var polyfills = document.createElement('script');
        polyfills.src = ${JSON.stringify(legacyPolyfills)};
        polyfills.onload = function () {
            System.import(${JSON.stringify(legacyEntry)});
        };
        document.head.appendChild(polyfills);
    }

    var script = document.createElement('script');
    // Safari 10.1 runs modules without supporting nomodule, so it gets the legacy build too
    if (!('noModule' in script)) {
        startLegacy();
        return;
    }

    // The modern entry sets the flag once its checks pass. When the engine fails to parse or run
    // it, or to load it at all (e.g. module scripts from file://), the legacy build starts instead.
    script.type = 'module';
    script.onload = script.onerror = function () {
        if (!window.${MODERN_FLAG}) startLegacy();
    };
    script.src = ${JSON.stringify(modernEntryUrl)};
    document.head.appendChild(script);
}());
`;
}

/**
 * Replaces the scripts @vitejs/plugin-legacy injects into index.html with one classic script,
 * `main.jellyfin.bundle.js`, that loads the modern or the legacy build.
 *
 * - No inline scripts or `data:` imports, so a Content Security Policy needs neither
 *   `'unsafe-inline'` nor `data:` in `script-src`.
 * - Engines that support modules but not the modern build only download the small modern entry
 *   before the legacy build, instead of the whole modern entry chunk.
 * - Embedding clients find the script they expect (see LOADER_FILE).
 */
export const entryLoaderPlugin = (): Plugin => {
    let files: { fileName: string, source: string }[] | undefined;

    return {
        name: 'jellyfin:entry-loader',
        apply: 'build',
        configResolved({ base }) {
            // The loader and the modern entry use URLs relative to index.html and to each other
            if (base !== './') throw new Error(`The entry loader needs \`base: './'\`, not ${base}`);
        },
        renderStart() {
            files = undefined;
        },
        transformIndexHtml: {
            // After plugin-legacy has injected its tags
            order: 'post',
            handler(source, { chunk }) {
                // Each output renders index.html; the modern one, rendered last, writes it
                if (!chunk || isLegacyChunk(chunk.fileName)) return;

                const { html, entries } = extractEntries(source);

                const modernEntrySource = createModernEntry(entries);
                const modernEntry = `${MODERN_ENTRY_DIR}/entry-modern-${contentHash(modernEntrySource)}.js`;
                const loader = createLoader(`./${modernEntry}`, entries);
                files = [
                    { fileName: modernEntry, source: modernEntrySource },
                    { fileName: LOADER_FILE, source: loader }
                ];

                return html
                    // Same-origin requests do not need CORS mode, which file:// pages cannot use
                    .replace(/<link\b[^>]*>/g, tag => tag.replace(CROSSORIGIN_ATTRIBUTE, ''))
                    // Attributes Vite removed (e.g. vite-ignore) leave double spaces behind
                    .replace(/<(link|meta)\s{2,}/g, '<$1 ')
                    .replace('</head>', `  <script defer src="${LOADER_FILE}?${contentHash(loader)}"></script>\n</head>`);
            }
        },
        generateBundle: {
            order: 'post',
            handler(_outputOptions, bundle) {
                if (isLegacyBundle(bundle)) return;
                const chunks = Object.values(bundle).filter(output => output.type === 'chunk');

                if (!files) this.error('index.html was not processed for the modern build');
                for (const file of files) this.emitFile({ type: 'asset', ...file });

                // The modern entry runs plugin-legacy's import.meta.resolve check, which modern
                // chunks also import as a `data:` URL that CSPs without `data:` would block
                let guards = 0;
                for (const chunk of chunks) {
                    chunk.code = chunk.code.replace(DATA_URL_GUARD, guard => {
                        guards++;
                        // Spaces keep the columns of the source map, when there is one
                        return chunk.map ? ' '.repeat(guard.length) : '';
                    });
                    if (DATA_URL_IMPORT.test(chunk.code)) {
                        this.error(`${chunk.fileName} still imports a data: URL`);
                    }
                }
                if (!guards) this.error('Found no plugin-legacy guard in the modern chunks');
            }
        }
    };
};
