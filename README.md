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
