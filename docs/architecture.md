# Vesti.ai architecture

Vesti is a client-side React application. `src/main.tsx` sets up the locale, starts the release watcher, and loads the IndexedDB record before rendering the studio.

## Source layout

Before the migration, all 105 tracked files in `src` were at its root, including the workers, UI, rules, persistence, styles, and tests. The reorganized tree has 112 files. Counts below describe files directly inside each directory.

```text
src/
  main.tsx
  app/                 5   Studio composition, welcome, and release watcher
  catalog/             8   Reference assets, matching index, and image rendering
  data/                4   IndexedDB, backup files, and preference storage
  domain/             24   Garment and outfit rules, learning, and contracts
  features/
    backup/            1   Backup dialog
    outfits/           7   Planner, saved outfits, and learning settings
    wardrobe/          7   Wardrobe screens, gallery, controls, and views
      photo/          31   Image intake, local inference, workers, and crop tools
      review/         13   Garment drafts, duplicate review, and edit controls
  shared/
    i18n/              3   Translation catalog and context
    text/              1   Text normalization
    ui/                6   Dialog, picker, responsive hook, and shared styles
  tests/               1   Localization checks across features
```

Tests live next to their implementation when they cover a single area. The cross-feature localization test has its own home. The shared studio stylesheet keeps the existing selector order and serves the whole application. The choice picker keeps its own CSS module.

## Dependencies and data flow

The app composes features. Features can consume domain rules, adapters in `data`, catalog utilities, and shared UI. The wardrobe owns both photo intake and human review. Review consumes photo results without depending on the placement of the wardrobe screen or on the outfit UI. The domain depends only on shared primitives. Presentation and domain code use neutral wardrobe types instead of importing IndexedDB or another screen for those types.

When a photo enters the wardrobe, `features/wardrobe/photo/recognizePhoto.ts` runs inference in a local worker and returns proposed garments. The review feature combines those proposals with the original photo and any edits. The studio then sends the accepted wardrobe to the data adapter, which checks the revision before committing. Saved outfits, backups, and duplicate handling share the same wardrobe contract.

The database remains `outfit-studio` v1 with the `wardrobe` store and the `current` and `learning.v1` keys. Draft and preference keys, backup versions, and the public URLs for models and artwork stay compatible. The catalog generators now read and write their source index in `src/catalog`.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Use the production preview to check welcome, wardrobe, planner, saved outfits, and the backup dialog. With a fictional image, verify automatic recognition and point-guided cropping. Keep model assets same-origin when serving the build.

The migration check resolved static local imports and re-exports, explicit type imports, literal dynamic imports, and worker entry points. It found no missing local references, forbidden layer crossings, or runtime import cycles. This source-level check covers repository code and literal paths.

The production build passed the browser checks in Firefox at 1280 and 390 CSS pixels with fictional data. The checks covered keyboard dismissal and focus return in Backup, restoring a wardrobe, generating and saving an outfit, and keeping the wardrobe after reload. A local catalog image also reached the garment review screen. The guided crop loaded both MobileSAM models and produced a cutout using only keyboard input.
