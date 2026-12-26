# vesti.ai

vesti.ai is a wardrobe planner with text entry, optional photographs and a local clothing catalog. The interface is in Spanish and your wardrobe lives in this browser.

## Run locally

Use Node.js 22.12+ on the 22.x line, Node.js 24 LTS or Node.js 26 and npm. Run `npm ci` and `npm run dev`, then open the local address Vite prints.

Start with **Añadir mis prendas** to build your wardrobe from descriptions or photos. **Probar con prendas de ejemplo** opens a preview with nine sample garments and outfit recommendations. The preview stays separate from your wardrobe and ends when you choose **Salir del ejemplo**. If an earlier version saved sample garments to your wardrobe, use **Quitar prendas de ejemplo** to review their removal. The confirmation shows how many saved outfits use those items.

Use **Añadir prendas** (the plus on mobile) and paste one item per line.

```text
Camisa blanca de lino
Vaqueros azules rectos
Zapatillas negras
Mocasines marrones
Pantalón beige
```

Choose **Revisar prendas** to correct names, categories, colors or details. The original line stays with each item. Search and filter your saved clothes in **Mi armario**.

Search by synonym, material or cut. For example, enter **Bambas blancas** and search for **zapatillas**. A broad request like “sin botas” also rules out Chelsea boots. Try “camisa de lino y pantalón cargo sin botas” with matching clothes. Materials, cuts and patterns are editable under **Editar filtros**.

Existing items keep their original categories and manual corrections. To apply the latest vocabulary to an old entry, open it and choose **Volver a interpretar el nombre**. Review the fields before saving.

Color families work in the wardrobe and outfit filters. “Algo azul” includes sky blue and navy, while “azul marino” selects navy alone. For **Camisa de rayas blancas y azul marino**, check both colors in the review form. Either color can exclude the shirt, even during swaps. Two-tone previews approximate color blocking, stripes, checks and dots.

## Development

The app uses React, TypeScript, Vite, CSS Modules and IndexedDB. Run `npm run lint`, `npm run typecheck` and `npm test` before committing. `npm run build` writes the static site to `dist/`.

## Put together an outfit

Open **Crear** on mobile or use the right pane on desktop. In **Crear conjunto**, try “algo casual para cenar con mi camisa blanca y sin zapatillas”. Review the chips, adjust filters with the sliders and send the request. The white shirt is required and sneakers are excluded, even when you swap shoes. Try changing the jeans to the beige trousers. Give the outfit a name and reopen it in **Guardados**.

Try “una tarde soleada”, “un día de invierno” or “cena con compañeros del trabajo sin zapatillas”. The planner infers situations from the request. It never uses location or a weather service. Remove a chip to ignore a situation or open **Editar filtros** to see how each one affects the ranking. A sunny winter day still favors warm clothes. A work dinner favors smart casual pieces. For cold, rain or changeable weather, the planner can add a suitable outer layer when available.

The parser recognizes Spanish and English clothing terms. It flags unfamiliar words for review. A complete outfit needs shoes and either a top and bottom or a dress or jumpsuit. Explicit filters apply before ranking and remain active during swaps. The planner keeps up to 12 candidates per set of outstanding requirements at each step. It balances individual style, occasion, season and fabric scores with pairwise color and print compatibility. Both garment colors count. Neutrals, related hues and complementary accents work well together. This bounded search can miss the highest-scoring combination in a large wardrobe.

Try “cena de trabajo con lluvia a 8 °C” and “paseo a 30 grados”. Temperatures up to 12 °C favor warm layers, 25 °C and above favor light fabrics, and intermediate values suggest transitional clothing. Explicit Fahrenheit units work too. These are editable preferences. A less suitable wardrobe can still produce a suggestion. Open **Por qué este conjunto** to check which pieces fit and what to reconsider. Swap options use the same scoring rules with the other pieces held fixed. The explanation updates after each swap. If the wardrobe cannot complete the outfit, the planner can pair items you own with ideas from a small local catalog. It prioritizes your own pieces, respects explicit filters, and labels each missing garment. Save the idea as an outfit while some pieces are still missing. Under **Guardados**, open it to see which pieces you own and which are pending. Suggestions are stored with the outfit only. Choose **Editar conjunto** to rename it or use **Cambiar** on a piece. For an owned piece, choose another garment in your wardrobe. For a pending piece, choose another suggestion. Use **Añadir prenda** to include another item from your wardrobe, or **Quitar** to remove a piece from the outfit. Keep at least one piece. Removing a piece also drops any inclusion rule it was the last to satisfy. Save the changes to the same outfit. Newly saved outfits retain their interpreted filters for future swaps. Older outfits use the saved pieces to rank replacements. If you later add an exact match to your wardrobe, it appears as owned in the saved outfit.

To make a variant, open an outfit in **Guardados** and choose **Duplicar conjunto**. The app saves a separate copy with the same wardrobe links, pending pieces, and filters, then opens it for editing. Cancelling an edit keeps the saved copy.

Linked variants appear under their original in **Guardados**. Choose **Comparar** beside a variant to see what was swapped, added, or removed from that original. Copies of variants stay in the same group. Deleting the original keeps the variants in **Guardados**.

You can also choose **Comparar conjuntos** inside a saved outfit. New variants open their original by default, even if it has been renamed. From an original, the comparison opens its newest variant when available. Earlier copies without a saved link remain standalone. To compare one, choose the original manually. You can also choose a different reference when the original has been deleted. Manual comparisons pair different pieces only when there is one unmatched item from each outfit in the same category.

Tap a garment to edit or delete it. The bundled WebP cutouts represent typical garments. Every recognized type has a local cutout. The browser blends a neutral texture with the chosen colors while retaining highlights and shadows. Shapes and fabrics are illustrative. A tag stands in for an unknown shape.

Saved outfits refer to the current garments. Edits are reflected in saved outfits. Deleting a garment also removes outfits that use it, after confirmation.

## Local learning

Save an outfit or confirm a garment swap to influence future suggestions. The planner starts with this wardrobe's saved outfits. It favors selected items and, slightly, similar items in the same slot. A swap lowers the priority of the replaced item. Repeating the same swap does not increase its weight. Preferences count most in similar situations, and explicit filters still apply first. Look under **Por qué este conjunto** for pieces favored by earlier choices.

Open **Preferencias de moda → Aprendizaje local** to pause learning and stop applying the history. You can also clear the history while keeping your clothes and saved outfits. The last 60 distinct choices stay in IndexedDB. They do not include request text or photos and are not exported with wardrobe backups. The sample wardrobe does not contribute to learning.

## Languages and preferences

Try **Something casual for a rainy afternoon**, **Un look oversize con mis black sneakers**, or **Quiero algo minimalista, sin vaqueros ni colores claros**. Light and dark exclusions use the brightness of either shade. The parser uses bilingual phrase lists, including collection-qualified names, and flags unknown words.

Under **Preferencias de moda**, select one or more collections to prioritize. A single preference fills the optional field for new garments. **Todas** resets the preference. A request like **Something feminine and minimalist** overrides the default for that outfit. Use the wardrobe filters to find unclassified items. Material and cut selectors edit the details field.

## Drafts

The current request, filter corrections, swaps and unsaved name survive navigation and reloads in the same tab using session storage. Saving the outfit or replacing the wardrobe clears the draft. Only saved outfits are included in backups. If you remove **Sol** from “una tarde soleada”, changing the punctuation keeps it off. Change “soleada” to “con sol” or choose **Volver a interpretar el texto** to restore it.

## Photos

Choose **Añadir prendas → Por foto**. Select one JPEG, PNG or WebP up to 20 MB or use the camera on supported devices. The first automatic cutout loads about 16 MB of assets before compression. Photos that already have a transparent background can skip that step. The image stays in the browser. Review the cutout or keep the original background. For a photo of someone wearing the garment, use **Ajustar encuadre** to trim the image before saving. Choose **Prenda puesta** before uploading to open the guided cutout directly. **Aislar prenda por puntos** also opens it from a photo preview or an existing garment. Mark a point on the garment with **Conservar**, then mark the visible shirt with **Quitar** if it is included. Review the available masks before saving. Use the arrow keys to move the marker and Enter to place it. Mark details with Shift and the arrow keys.

**Separar varias prendas** is for a front-facing, full-body photo of one person wearing a jacket and trousers. It uses the foreground cutout and the same MobileSAM model to propose jacket and trouser cards automatically. With an open jacket, it can also crop the visible part of the T-shirt. When two shoes are visible and can be separated clearly, it adds them together in one card. Review the crops and remove any card you do not want before saving. Loose layers, hidden hems, and unusual poses can make the result ambiguous. If the jacket and trousers cannot be isolated, try another photo or use **Prenda puesta** for one garment.

The guided and multi-garment cutouts download roughly 44 MB in model files on demand. A worker runs [MobileSAM](https://github.com/ChaoningZhang/MobileSAM) via ONNX Runtime Web using the [Comet3D ONNX export](https://huggingface.co/comet3d/mobile-sam-onnx). The image stays in the browser. Additional points reuse the image encoding within the same cutout session. The Apache 2.0 license is in public/models. Fine edges and partially covered clothes may need a second point or another mask. The automatic cutout removes the backdrop from the foreground subject. The manual crop trims the photo to a rectangle. The optional description supplies category suggestions. Without it, fill in the name and category yourself. When you choose **Revisar prenda**, the browser samples the current cutout, ignores the background and soft mask edges, and suggests the closest colors from the wardrobe palette. A second color needs enough area and contrast. Colors in your description take priority. Both suggestions are editable, and a photo with an opaque background leaves color detection to you.

A worker runs the small [U²-Net model](https://github.com/xuebinqin/U-2-Net) through ONNX Runtime Web. The [ONNX weights](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) come from rembg. The model and runtime licenses are in public/models. Fine straps, low contrast and cluttered scenes can produce imperfect masks. The selected image is resized and stored in IndexedDB and travels with JSON backups. Large collections can exhaust browser storage. Keep backups private.

## Backups

Open **Copia de seguridad** at the bottom of the page. **Exportar JSON** downloads the wardrobe and saved outfits, including any pending pieces. Backups with pending pieces, saved filters, variant links, tracked piece changes, or outfits outside the original two-to-five-piece range use version 2. Other wardrobes use version 1. vesti.ai can restore both. To restore them, choose a JSON file and check the counts. **Reemplazar armario** replaces all existing items and outfits in one transaction. Export a copy first if you want to keep the current data. Invalid files are rejected before any write.

Clearing site data removes the wardrobe. A different browser or site address has its own storage.
