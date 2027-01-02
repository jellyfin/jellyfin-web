import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { importModule } from '@/utils/importModule';

const TEST_URL = 'https://example.com/web/controller.js';

const globals = window as unknown as Record<string, unknown>;

const getLoaderScripts = () => Array.from(document.head.querySelectorAll<HTMLScriptElement>('script[type="module"]'));

const getLoaderSource = (blob: Blob) => new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
});

/** Gets the url the loader imports, by parsing the string literal in its source. */
const getImportedUrl = (source: string) => {
    const literal = /^import \* as m from (".*"); window\./.exec(source)?.[1];
    expect(literal).toBeDefined();
    return JSON.parse(literal as string) as string;
};

const getVector = (source: string) => {
    const vector = /window\.(\$importModule\$\w+)\(m\);$/.exec(source)?.[1];
    expect(vector).toBeDefined();
    return vector as string;
};

/** Simulates the loader module evaluating and calling back with the module. */
const callBack = (vector: string, module: unknown) => {
    (globals[vector] as (m: unknown) => void)(module);
};

const dispatch = (script: HTMLScriptElement | undefined, type: 'load' | 'error') => {
    expect(script).toBeDefined();
    script?.dispatchEvent(new Event(type));
};

describe('importModule', () => {
    let blobs: Blob[];

    beforeEach(() => {
        blobs = [];
        Object.defineProperty(HTMLScriptElement.prototype, 'noModule', { configurable: true, value: false });
        vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
            blobs.push(blob as Blob);
            return `blob:test-${blobs.length}`;
        });
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete (HTMLScriptElement.prototype as Partial<HTMLScriptElement>).noModule;
        document.head.innerHTML = '';
    });

    /** Fails the pending import, so the test does not leave it unsettled. */
    const failImport = async (promise: Promise<unknown>) => {
        dispatch(getLoaderScripts()[0], 'error');
        await expect(promise).rejects.toThrow();
    };

    it('should resolve with the module passed back by the loader', async () => {
        const promise = importModule(TEST_URL);
        const vector = getVector(await getLoaderSource(blobs[0]));
        const module = { default: () => null };
        const [script] = getLoaderScripts();

        callBack(vector, module);
        dispatch(script, 'load');

        await expect(promise).resolves.toBe(module);
        expect(getLoaderScripts()).toHaveLength(0);
        expect(vector in globals).toBe(false);
        expect(script.onload).toBeNull();
        expect(script.onerror).toBeNull();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-1');
    });

    it('should reject and clean up when the loader does not call back before load', async () => {
        const promise = importModule(TEST_URL);
        const vector = getVector(await getLoaderSource(blobs[0]));
        dispatch(getLoaderScripts()[0], 'load');

        await expect(promise).rejects.toThrow('module failed to parse or evaluate');
        expect(getLoaderScripts()).toHaveLength(0);
        expect(vector in globals).toBe(false);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-1');
    });

    it('should stay rejected when a module using top-level await calls back after load', async () => {
        const promise = importModule(TEST_URL);
        const vector = getVector(await getLoaderSource(blobs[0]));
        dispatch(getLoaderScripts()[0], 'load');
        await expect(promise).rejects.toThrow('module failed to parse or evaluate');

        // The loader calls a callback that no longer exists, which only throws in the loader
        expect(() => callBack(vector, {})).toThrow(TypeError);
        await expect(promise).rejects.toThrow('module failed to parse or evaluate');
        expect(vector in globals).toBe(false);
    });

    it('should reject and clean up when the module fails to load', async () => {
        const promise = importModule(TEST_URL);
        const vector = getVector(await getLoaderSource(blobs[0]));
        dispatch(getLoaderScripts()[0], 'error');

        await expect(promise).rejects.toThrow(`Failed to import: ${TEST_URL}`);
        expect(getLoaderScripts()).toHaveLength(0);
        expect(vector in globals).toBe(false);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test-1');
    });

    it('should reject without loading anything when module scripts are not supported', async () => {
        delete (HTMLScriptElement.prototype as Partial<HTMLScriptElement>).noModule;

        await expect(importModule(TEST_URL)).rejects.toThrow(`Failed to import: ${TEST_URL} (module scripts are not supported)`);
        expect(getLoaderScripts()).toHaveLength(0);
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    it('should settle concurrent imports independently', async () => {
        const first = importModule(TEST_URL);
        const second = importModule(TEST_URL);
        const firstVector = getVector(await getLoaderSource(blobs[0]));
        const secondVector = getVector(await getLoaderSource(blobs[1]));
        const module = {};

        expect(firstVector).not.toBe(secondVector);

        const [firstScript, secondScript] = getLoaderScripts();
        callBack(firstVector, module);
        dispatch(firstScript, 'load');
        dispatch(secondScript, 'error');

        await expect(first).resolves.toBe(module);
        await expect(second).rejects.toThrow('Failed to import');
        expect(getLoaderScripts()).toHaveLength(0);
    });

    it('should resolve relative urls against the document base url', async () => {
        const base = document.createElement('base');
        base.href = 'https://example.com/web/';
        document.head.appendChild(base);

        const promise = importModule('controllers/foo.js');

        expect(getImportedUrl(await getLoaderSource(blobs[0]))).toBe('https://example.com/web/controllers/foo.js');
        await failImport(promise);
    });

    it.each([
        ['a backslash', 'https://example.com/web/configurationpage?name=a\\b'],
        ['a quote', 'https://example.com/web/configurationpage?name=a"b'],
        ['a newline', 'https://example.com/web/configuration\npage?name=a'],
        ['a script end tag', 'https://example.com/web/configurationpage?name=</script>']
    ])('should import the url unchanged when it contains %s', async (_, url) => {
        const promise = importModule(url);

        expect(getImportedUrl(await getLoaderSource(blobs[0]))).toBe(new URL(url).href);
        await failImport(promise);
    });
});
