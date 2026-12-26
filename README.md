# Outfit Studio AI

Outfit Studio is a small wardrobe planner for putting together outfits from clothes you already own. Start by typing a few things from your closet, one per line:

```text
White linen shirt
Straight-leg blue jeans
Black sneakers
```

You can review the details before saving each item. Later, ask for something like “a casual dinner outfit with my white shirt, no sneakers.” The app will show how it read the request and suggest a combination from your wardrobe. You can swap a piece or save the outfit for later.

## First version

- Add, edit, and search for clothes by name, category, or color.
- Ask for an outfit in plain language and review the filters before applying them.
- Swap items in a suggested outfit and save combinations you want to wear again.
- Export and import your wardrobe and saved outfits as a JSON backup.

The first version uses text entry and a small set of rules for common clothing terms, colors, and requests. Wardrobe data stays in the browser. Photo import could come later as a shortcut for filling in garment details.

## Planned stack

React, TypeScript, and Vite for the app, with IndexedDB for local storage. The plan is to deploy it as a static site on Cloudflare Pages.

## Status

The project is at the planning stage. This repository currently contains the README.
