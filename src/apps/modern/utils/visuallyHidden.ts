import type { CSSProperties } from 'react';

/**
 * Hides an element visually while keeping it available to assistive technology. Usable as sx and as style.
 * The element is clipped instead of hidden with display: none, so it stays in the accessibility tree and
 * password managers still see it. Absolute positioning (with display stated for tools that only read declared
 * styles) keeps its text apart from the text around it in accessible names. The lengths carry a unit, since sx
 * would read bare numbers as spacing units and a fraction of the parent, and make a scrollable box of it.
 */
export const VISUALLY_HIDDEN_STYLE = {
    position: 'absolute',
    display: 'block',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
    border: 0
} as const satisfies CSSProperties;
