/// <reference types="vitest" />
/// <reference types="vite/client" />
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
    plugins: [
        tsconfigPaths(),
        {
            // Import HTML templates as strings, like the html-loader of webpack does
            name: 'html-template',
            enforce: 'pre',
            transform(code, id) {
                if (id.endsWith('.html')) {
                    return { code: `export default ${JSON.stringify(code)};`, map: null };
                }
            }
        }
    ],
    test: {
        coverage: {
            include: [ 'src' ]
        },
        environment: 'jsdom',
        restoreMocks: true,
        setupFiles: [ 'src/test/setup.ts' ]
    }
});
