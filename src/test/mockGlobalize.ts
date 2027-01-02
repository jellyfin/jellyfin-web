/**
 * Creates the module that replaces globalize in tests. Translations come out as `translated:<key>`, followed by
 * the arguments, so tests can tell the strings apart without loading them. Use it as
 * `vi.mock('@/lib/globalize', async () => (await import('@/test/mockGlobalize')).mockGlobalize())`, which
 * works with the hoisting of vi.mock.
 */
export const mockGlobalize = () => ({
    default: {
        translate: (key: string, ...args: unknown[]) => [ `translated:${key}`, ...args ].join(' ')
    }
});
