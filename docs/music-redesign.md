# Music redesign

The Music section now uses a midnight purple palette, translucent controls, and a quiet artwork-driven ambient background. Home adds quick picks and recent audio downloads. Search uses one entry point with debounced requests, filters, a top result, keyboard song selection, and loading placeholders. The expanded player shows artwork beside Lyrics, Up next, and Details on desktop; the mobile sheet retains swipe-down closing. Track rows show playback state and support right-click actions. Song and artist labels are cleaned before display, and the player prefers the media element's duration when available.

## Verification

- `npm test`: 11 passing tests, including metadata cleanup and paused queue restore.
- `npm run build`: passed after each phase.
- Earlier desktop and mobile captures are in `artifacts/ux-review/` and `docs/assets/`.

## Visual review still needed

New after screenshots could not be captured because the browser access host was unavailable. Review at desktop and mobile widths, then add rendered before/after captures to `docs/assets/`. In particular, check the desktop player panel height, mobile overlay spacing, and artwork colors for images served by different providers.
