# Poster thumbnails in the live server status menu

**Branch:** `pr/status-menu-posters`  
**Base:** `af96661` (shared plumbing stacked on #8994)  
**Commit:** `9a85bc5`  
**Patch:** `change.patch`  
**Screenshot:** `screenshot.png`

> **Screenshot note:** component preview, not a live capture. Replace with a live authenticated capture before submitting.

## Summary

Each active stream in the admin Status menu now shows a poster thumbnail and a compact circular progress wheel with percent watched, so the popover reads more like a media queue and less like a text log. The row keeps the user/device secondary text and the playback-method chip; the poster falls back to the series/album/parent image when the now-playing item has no primary image. The dashboard device tiles keep their existing linear progress bar; no wheel was added there.

## Files

- `src/apps/modern/components/AppToolbar/StatusMenu.tsx` — poster URL selection and `Avatar`
- `src/utils/sessionsSummary.ts` + test — session summary used by the menu
- `src/utils/sessionStreamDetails.ts` — shared helpers
- `src/apps/modern/components/AppToolbar/index.tsx` — mount the menu
- `src/strings/en-us.json` — status menu strings

## Tests

- `src/utils/sessionsSummary.test.ts` (2)
- `tsc --noEmit` clean
- Targeted ESLint clean

## Notes

- This branch is stacked on the shared session-hook refactor and #8994. If #8994 is not merged, keep the stack.
- Poster URLs normalize to primary/series/album/parent images; a stream with no recognizable image falls back to the play icon.
- Recommended before submit: check a movie, an episode, an album, and a stream with no image.
