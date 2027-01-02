/**
 * MIT License
 *
 * Copyright (c) 2018 uupaa
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Adapted from @uupaa/dynamic-import-polyfill 1.0.2
// https://github.com/uupaa/dynamic-import-polyfill

/**
 * Resolves a url against the document base url.
 * @param url The url to resolve.
 * @returns The absolute url.
 */
const toAbsoluteUrl = (url: string) => {
    const a = document.createElement('a');
    a.setAttribute('href', url);
    return (a.cloneNode(false) as HTMLAnchorElement).href;
};

/**
 * Uses `noModule` support as a proxy for module script support.
 * Browsers without module support silently ignore `<script type="module">`
 * and fire neither `load` nor `error`, so they must be rejected up front.
 * This also excludes Safari 10.1-10.3, which support module scripts but not `noModule`.
 * @returns True if module scripts are supported.
 */
const supportsModuleScripts = () => 'noModule' in HTMLScriptElement.prototype;

/**
 * Imports an ES module at runtime without using the native `import()` syntax.
 * The bundle must parse on engines without dynamic `import()`, and the bundler would
 * rewrite it anyway, so the import happens in a generated module script instead.
 * The loader uses a static import, so it also works on browsers with module scripts
 * but without dynamic `import()`.
 * Modules using top-level await (directly or through a dependency) are not supported:
 * the loader fires `load` before they finish evaluating, so the import is rejected.
 * @param url The url of the module, absolute or relative to the document base url.
 * @returns A promise resolving with the module namespace object. Its shape is not validated against `T`.
 */
export const importModule = <T = unknown>(url: string): Promise<T> => {
    return new Promise((resolve, reject) => {
        if (!supportsModuleScripts()) {
            reject(new Error(`Failed to import: ${url} (module scripts are not supported)`));
            return;
        }

        // eslint-disable-next-line sonarjs/pseudo-random
        const vector = '$importModule$' + Math.random().toString(32).slice(2);
        const script = document.createElement('script');
        const globals = window as unknown as Record<string, unknown>;
        let module: { value: T } | undefined;

        const destructor = () => {
            delete globals[vector];
            script.onerror = null;
            script.onload = null;
            script.remove();
            URL.revokeObjectURL(script.src);
        };

        script.type = 'module';
        script.onerror = () => {
            reject(new Error(`Failed to import: ${url}`));
            destructor();
        };
        script.onload = () => {
            if (module) {
                resolve(module.value);
            } else {
                // Parse, link and evaluation errors are reported to window.onerror, but the loader
                // still fires load without calling back. A module using top-level await calls back
                // after load, once the callback is gone, which only logs a TypeError.
                reject(new Error(`Failed to import: ${url} (module failed to parse or evaluate, see console)`));
            }
            destructor();
        };

        // JSON.stringify escapes the url so it is always a valid string literal
        const loader = `import * as m from ${JSON.stringify(toAbsoluteUrl(url))}; window.${vector}(m);`;
        const blob = new Blob([loader], { type: 'text/javascript' });
        script.src = URL.createObjectURL(blob);

        // The loader hands the module back through this callback once it has evaluated
        globals[vector] = (m: T) => {
            module = { value: m };
        };
        document.head.appendChild(script);
    });
};
