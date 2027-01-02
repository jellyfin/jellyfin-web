import type { Plugin } from 'vite';

const LEGACY_CHUNK = /-legacy-[^/]*\.js$/;
const FONT_FILE = /\.(?:woff2?|ttf|otf|eot)$/;
/** `new URL("./…", import.meta.url)` as it is rendered in legacy (SystemJS) chunks */
const PAGE_RELATIVE_URL = /new URL\("\.\/[^"]*",\s*""\s*\+\s*\w+\.meta\.url\)/;

/** Chunks @vitejs/plugin-legacy builds, which it names `[name]-legacy-[hash].js` */
export const isLegacyChunk = (fileName: string) => LEGACY_CHUNK.test(fileName);

/** Whether the bundle is the legacy output, from its entry chunks */
export const isLegacyBundle = (bundle: Record<string, { type: string, fileName: string, isEntry?: boolean }>) => (
    Object.values(bundle).some(output => output.type === 'chunk' && output.isEntry && isLegacyChunk(output.fileName))
);

/**
 * For `experimental.renderBuiltUrl`. Legacy chunks inject their CSS as a string, which concatenates
 * a runtime `new URL(…, import.meta.url)` for each url(). The Noto fonts have over a thousand,
 * which overflows Babel's stack in plugin-legacy, so their URLs are made relative to index.html,
 * at the root of the output, instead. Other files keep URLs relative to the chunk, which code
 * can resolve with `new URL(…, import.meta.url)`.
 */
export function renderLegacyFontUrl(filename: string, { hostId, hostType }: { hostId: string, hostType: string }) {
    if (hostType === 'js' && isLegacyChunk(hostId) && FONT_FILE.test(filename)) return { relative: false };
}

/** Fails the build if a URL relative to index.html is resolved against a legacy chunk's URL */
export const legacyUrlCheckPlugin = (): Plugin => ({
    name: 'jellyfin:legacy-url-check',
    apply: 'build',
    generateBundle(_outputOptions, bundle) {
        if (!isLegacyBundle(bundle)) return;

        for (const output of Object.values(bundle)) {
            const match = output.type === 'chunk' && PAGE_RELATIVE_URL.exec(output.code);
            if (match) {
                this.error(`${output.fileName} resolves ${match[0]} against the chunk, not index.html`);
            }
        }
    }
});
