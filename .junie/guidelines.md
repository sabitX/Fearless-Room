# Project Guidelines

## App
Fearless Room helps League of Legends coaches prepare best-of-series drafts. It shows opponent tendencies, suggests bans, and provides a live Fearless draft room and printable pre-match brief.

## Layout
- `scripts/`: Python utilities to build match statistics and demo data.
- `web/`: React + TypeScript + Vite application.
- `web/src/`: app entry points, shared types, styles, and components.
- `web/src/components/`: UI features and draft-room components.
- `web/src/lib/`: draft/stat calculations, data loading, and hooks.
- `web/public/data/`: app data and demo fallback.

## Commands
Run from the `web/` directory:
```sh
npm test
npm run lint
npm run build
```

## Data, art, and calculations
- Never commit GRID data or `web/public/data/stats.json` (or derived GRID datasets).
- Do not use Riot art; the app uses champion names and initials, not Riot images or artwork.
- Put calculations in `web/src/lib` as small pure functions and cover them with Vitest tests.