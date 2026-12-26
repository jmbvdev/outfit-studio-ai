# Outfit Studio AI

Outfit Studio is a text-only wardrobe planner. The interface is in Spanish and your wardrobe lives in this browser.

## Run locally

Use Node.js 22.12+ and npm. Run `npm ci` and `npm run dev`, then open the local address Vite prints.

Paste one item per line in **Añadir prendas**.

```text
Camisa blanca de lino
Vaqueros azules rectos
Zapatillas negras
Mocasines marrones
Pantalón beige
```

Choose **Revisar prendas** to correct names, categories, colors or details. The original line stays with each item. Search and filter your saved clothes in **Mi armario**.

## Development

The app uses React, TypeScript, Vite, CSS Modules and IndexedDB. Run `npm run lint`, `npm run typecheck` and `npm test` before committing. `npm run build` writes the static site to `dist/`.

## Put together an outfit

In **Crear conjunto**, try “algo casual para cenar con mi camisa blanca y sin zapatillas”. Check the filters and ask for a suggestion. The white shirt is required and sneakers are excluded, even when you swap shoes. Try changing the jeans to the beige trousers. Give the outfit a name and reopen it in **Guardados**.

The parser recognizes a limited Spanish vocabulary. It flags unfamiliar words for review. A complete outfit needs shoes and either a top and bottom or a dress or jumpsuit. Outerwear and accessories are added on request. The planner ranks eligible combinations by how many of their pieces match the preferred style, as a fraction of the outfit.

Saved outfits refer to the current garments. Edits are reflected in saved outfits. Deleting a garment also removes outfits that use it, after confirmation.
