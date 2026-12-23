/**
 * Key normalisation and lookup for the directory-scanning loaders in `moduleLoaders.ts`. It lives
 * in its own file so tests can import it without pulling in the loaders' globs.
 */

const MODULE_EXTENSION = /\.(?:[cm]?[jt]sx?|html|json)$/;

/**
 * Normalises a glob key or a runtime request into a lookup key: strips a query or hash, a
 * leading `./`, the extension, trailing slashes and a trailing `/index`, so that `quickConnect`
 * and `quickConnect/index` both resolve `quickConnect/index.tsx`.
 */
export const normalizeModuleKey = (modulePath: string): string => {
    let key = modulePath.replace(/\\/g, '/');

    const suffixIndex = key.search(/[?#]/);
    if (suffixIndex >= 0) key = key.slice(0, suffixIndex);

    if (key.startsWith('./')) key = key.slice(2);

    key = key.replace(MODULE_EXTENSION, '');
    while (key.endsWith('/')) key = key.slice(0, -1);

    if (key === 'index') return '';
    if (key.endsWith('/index')) key = key.slice(0, -'/index'.length);

    return key;
};

/**
 * Loads a module by request. `has` checks whether a request resolves without loading it, and
 * `keys` lists the normalised keys of every module the loader can resolve.
 */
export interface ModuleLoader<T> {
    (request: string): Promise<T>
    has: (request: string) => boolean
    keys: () => string[]
}

/**
 * Creates a loader that resolves a runtime request against the result of an `import.meta.glob`
 * call. `baseDir` is the directory prefix of the glob keys (for example `../strings/`), which is
 * removed before normalising. Requests are matched by normalised key, so `music/musicartists`,
 * `en-us.json` and `session/login/index.html` resolve the same files they did as dynamic
 * `import()` paths. Unknown requests reject, like a failed dynamic import.
 *
 * Throws when created if a glob key lies outside `baseDir`, or if two files normalise to the same
 * key (for example `foo.tsx` and `foo/index.tsx`), since either would make requests resolve to the
 * wrong module, or to none, without any other warning.
 */
export const createModuleLoader = <T>(
    modules: Record<string, () => Promise<T>>,
    baseDir: string
): ModuleLoader<T> => {
    if (!baseDir.endsWith('/')) {
        throw new Error(`Module base directory '${baseDir}' must end with '/'`);
    }

    const loaders = new Map<string, () => Promise<T>>();
    const sources = new Map<string, string>();
    for (const [ modulePath, load ] of Object.entries(modules)) {
        if (!modulePath.startsWith(baseDir)) {
            throw new Error(`Module '${modulePath}' is outside of base directory '${baseDir}'`);
        }

        const key = normalizeModuleKey(modulePath.slice(baseDir.length));
        const existing = sources.get(key);
        if (existing) {
            throw new Error(`Modules '${existing}' and '${modulePath}' both resolve as '${key}'`);
        }

        sources.set(key, modulePath);
        loaders.set(key, load);
    }

    // Async so that any failure, including a missing or malformed request, rejects like `import()`.
    const loader = async (request: string) => {
        const load = loaders.get(normalizeModuleKey(request));
        if (!load) {
            throw new Error(`Cannot find module '${request}' in ${baseDir}`);
        }
        return load();
    };
    loader.has = (request: string) => loaders.has(normalizeModuleKey(request));
    loader.keys = () => [ ...loaders.keys() ];

    return loader;
};
