import { describe, expect, it } from 'vitest';

import { getTargetUrl } from '@/apps/modern/features/session/utils/targetUrl';

describe('getTargetUrl', () => {
    it('returns app-relative paths', () => {
        expect(getTargetUrl('/movies?topParentId=abc')).toBe('/movies?topParentId=abc');
    });

    it('allows encoded characters', () => {
        expect(getTargetUrl('/search?query=star%20wars%5C')).toBe('/search?query=star%20wars%5C');
    });

    it.each([
        [ 'missing', undefined ],
        [ 'null', null ],
        [ 'empty', '' ],
        [ 'absolute', 'https://example.com/home' ],
        [ 'protocol-relative', '//example.com/home' ],
        [ 'backslash protocol-relative', '/\\example.com/home' ],
        [ 'relative', 'home' ],
        [ 'tab protocol-relative', '/\t/example.com/home' ],
        [ 'newline protocol-relative', '/\n/example.com/home' ],
        [ 'carriage return', '/\r/example.com/home' ],
        [ 'NUL', '/movies\0/home' ],
        [ 'DEL', '/home\x7f' ],
        [ 'space', '/ /example.com/home' ],
        [ 'backslash', '/movies\\..\\example.com' ],
        // eslint-disable-next-line sonarjs/code-eval -- hostile urls are the input under test
        [ 'javascript', 'javascript:alert(1)' ],
        // eslint-disable-next-line sonarjs/code-eval -- hostile urls are the input under test
        [ 'mixed case javascript', 'JaVaScRiPt:alert(1)' ],
        [ 'javascript with a leading space', ' javascript:alert(1)' ],
        [ 'javascript with a tab in the scheme', 'java\tscript:alert(1)' ],
        [ 'data', 'data:text/html,<script>alert(1)</script>' ],
        [ 'protocol-relative with a very long path', `//example.com/${'a'.repeat(100_000)}` ],
        [ 'very long with an unsafe character at the end', `/${'a'.repeat(100_000)} ` ]
    ])('falls back to the home page for %s urls', (_, url) => {
        expect(getTargetUrl(url)).toBe('/home');
    });

    // These are kept as they are. They are app paths for the router: the app uses hash urls, so nothing in a path
    // can leave the app, and neither of them is decoded or stripped into a host by the url parser
    it.each([
        [ 'an encoded slash', '/%2F/example.com' ],
        [ 'an encoded backslash', '/%5Cexample.com' ],
        [ 'a line separator', '/\u2028/example.com' ],
        [ 'a paragraph separator', '/\u2029/example.com' ],
        [ 'a no-break space', '/\u00a0/example.com' ],
        [ 'an ideographic space', '/\u3000/example.com' ],
        [ 'a zero-width space', '/\u200b/example.com' ]
    ])('keeps a path with %s on the app origin', (_, url) => {
        const target = getTargetUrl(url);

        expect(target).toBe(url);
        expect(new URL(target, 'https://app.example').origin).toBe('https://app.example');
    });

    it('keeps a very long path', () => {
        const url = `/${'a'.repeat(100_000)}`;

        expect(getTargetUrl(url)).toBe(url);
    });
});
