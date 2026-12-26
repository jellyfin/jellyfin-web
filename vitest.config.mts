// eslint-disable-next-line import/no-unresolved -- eslint-plugin-import cannot resolve `exports` (fixed by #8976)
import { defineConfig } from 'vitest/config';

// Kept separate from vite.config.mts so tests don't load the build-only plugins (legacy, static copy).
export default defineConfig({
    resolve: {
        tsconfigPaths: true
    },
    test: {
        coverage: {
            include: [ 'src' ]
        },
        environment: 'jsdom',
        restoreMocks: true,
        setupFiles: [ 'src/test/setup.ts' ]
    }
});
