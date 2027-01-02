# Home artwork countdown badges

**Branch:** `pr/home-artwork-badges`  
**Base:** upstream `origin/master`  
**Commit:** `b452fe6`  
**Patch:** `change.patch`  
**Screenshot:** `screenshot.png`

> **Screenshot note:** this is a component preview rendered from the implemented styles and representative card data. Replace with a live capture from the authenticated Home screen before submitting the PR.

## Summary

Continue Watching and Next Up cards now show the remaining time as a translucent badge on the artwork instead of a footer line. The badge includes a circular completion ring (the “time complete wheel”) so the user can see progress and time left at a glance.

The home skeleton cards reserve the same space and include a badge placeholder, and episode cards without their own image fall back to the series poster.

## Files

- `src/utils/duration.ts` + test — compact `1h 30m` formatting
- `src/types/cardOptions.ts` — `showTimeLeftBadge`
- `src/components/homesections/sections/resume.ts` — badge option
- `src/components/homesections/sections/nextUp.ts` — badge option
- `src/components/cardbuilder/cardBuilder.js` — legacy card overlay badge with SVG ring
- `src/components/cardbuilder/Card/CardImageContainer.tsx` — React card badge
- `src/components/cardbuilder/card.scss` — badge and ring styling
- `src/components/homesections/sections/skeleton.ts` + `homesections.scss` — skeleton badge placeholder
- `src/components/homesections/sections/recentlyAdded.ts` — skeleton injection
- `src/components/cardbuilder/utils/url.ts` — series-poster fallback
- `src/strings/en-us.json` — `LabelTimeLeft`

## Tests

- `src/utils/duration.test.ts` (2)
- `tsc --noEmit` clean
- Targeted ESLint/Stylelint clean
- Recommended before submit: Home visual check at phone/tablet/desktop and with an episode that has no image.

## Risks

- Badge position uses bottom-left; verify it does not collide with the card’s progress bar or overlay title on unusual shapes.
- The legacy card builder and React card component both implement the badge; keep them in sync.
