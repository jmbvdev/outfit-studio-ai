# vesti.ai

vesti.ai is a wardrobe planner with text entry, optional photographs and a local clothing catalog. Your wardrobe lives in this browser.

The interface starts in Spanish. Choose **EN** in the header to switch to English or **ES** to switch back. The browser remembers the choice separately from wardrobe backups. Switching keeps your filters, draft and saved names intact. You can describe clothes and request outfits in either language.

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

Choose **Revisar prendas** to check the thumbnail, name, category and color for each item. Select a row to expand or collapse it. **Más detalles** includes the second color, fit, fabric, size and other optional fields. Use **Volver** or Escape to revisit the text. Unchanged lines keep your corrections in memory while the form is open, even if you reorder them. Closing the form or reloading the tab ends the review. If two names conflict, use **Corregir nombre** to jump to the field. The original line stays with each item. Search and filter your saved clothes in **Mi armario**.

Photo entries suggest a name from the category, color and confirmed material or cut. For example, a white shirt becomes **Camisa blanca de lino** when you select linen. Typing your own name stops automatic renaming. Older generic names get a more descriptive label in the wardrobe without rewriting the saved record.

### Search and combine filters

On a phone, swipe across the wardrobe groups or use the arrow. Open **Filtros** and choose **Categoría**. Type `camis` and select **Camisa** and **Camiseta**. Apply the selection, then choose **Azul** and **Blanco** under color. The count previews how many shirts or T-shirts match either color, including secondary colors. Apply the filters to see them or close the panel to discard the changes. On desktop the controls sit above the gallery and each picker updates the results when applied. Searches accept aliases such as `jeans` and ignore accents.

Checking and unchecking options keeps the list in place. Reopen the picker to see the applied choices first, under **Selección inicial**. Select a tag above the gallery to remove just that filter, or use **Limpiar todo** to reset the filters and search together.

The gallery starts with the most recently added batch. You can reverse that order or sort by name or primary color in the current language. Sorting only affects the view. It leaves the wardrobe and its backups in their original order.

The group tabs narrow the current results. For example, with **Camisa** and **Mocasines** selected, **Calzado** shows only loafers. Choose **Todo** to see both categories again. Switching groups preserves the search, colors and other filters. The count includes the active group and search. If the group hides matches, choose **Buscar en todo el armario** to keep the other filters.

In **Crear → Editar filtros**, categories and colors in one rule are alternatives for the same garment. Use separate rules to require separate matches. A garment record keeps one category, a primary and optional secondary color, and can list several materials and cuts. Close a picker to discard unapplied choices.

### Duplicate garments

Each selected image is checked against the wardrobe and the other selected cards. An exact match on the stored image blocks a second save, even across categories. **Mantener la del armario** skips that card and keeps the existing record. Use **Ajustar recorte** to isolate a different garment. Distinct crops and re-encoded images can pass this check. When category and colors match an existing photo, compare the pictures side by side. These hints use garment attributes, not facial recognition or perceptual image matching.

If the name, category and colors match, add a detail such as a brand or cut. Try entering `Zapatos negros` twice, then rename one pair `Zapatos negros de ante`. A shared catalog picture alone never triggers a merge suggestion. The gallery shows personal cutouts when references repeat and groups identical photos or matching text-only thumbnails. Open a group to edit any card.

In **Armario**, open the possible duplicates notice to compare existing records. Review the preselected card and affected outfits, then choose **Unificar prendas** or **Son prendas distintas**. The first keeps the selected photo and details, removes the other record and relinks saved outfits and variants. An outfit containing both keeps one copy. The second remembers the pair locally and in JSON backups. **Omitir** moves to the next pair. **Ahora no** closes a single comparison without a decision. **Deshacer** is available on the result screen until you close it or continue. Download a backup before merging if you want to restore the previous wardrobe later.

Search by synonym, material or cut. For example, enter **Bambas blancas** and search for **zapatillas**. A broad request like “sin botas” also rules out Chelsea boots. Try “camisa de lino y pantalón cargo sin botas” with matching clothes. Materials, cuts and patterns are editable under **Editar filtros**.

Existing items keep their original categories and manual corrections. To apply the latest vocabulary to an old entry, open it and choose **Volver a interpretar el nombre**. Review the fields before saving.

Color families work in the wardrobe and outfit filters. “Algo azul” includes sky blue and navy, while “azul marino” selects navy alone. For **Camisa de rayas blancas y azul marino**, check both colors in the review form. Either color can exclude the shirt, even during swaps. Two-tone previews approximate color blocking, stripes, checks and dots.

## Development

The app uses React, TypeScript, Vite, CSS Modules and IndexedDB. Run `npm run lint`, `npm run typecheck` and `npm test` before committing. `npm run build` writes the static site to `dist/`.

See [Architecture](docs/architecture.md) for feature ownership, dependency boundaries, storage, and the local photo pipeline.

### Interaction checks

Save a batch of garments and look for a brief check mark on each new card. Save an outfit to see the same confirmation in **Guardados**. The app announces a successful save through a status region. Neither the marks nor their timer are stored with the wardrobe.

Open **Filtros**, select several categories and check that the rows stay in place. Press Escape to return focus to the control that opened the picker. In **Crear**, change one garment and check that the other pieces stay still. Repeat with reduced motion enabled. The indicators should still appear without animation.

### Automatic updates

Each production build stamps its HTML with a release ID. A visible tab checks the published HTML every five minutes, when you return to the tab and after a dialog closes. Checks are throttled and resume when the connection returns. Netlify revalidates the HTML through `public/_headers`. The update check only requests the site's own HTML.

The app waits for ten seconds of inactivity, closed dialogs and completed database writes before switching versions. It stays on the current page if an input is focused, a draft could not be stored or the check fails. The new page opens on the same origin. Garments, photos, saved outfits and learning history stay in IndexedDB. The planner draft and current section carry over in the same tab. No update clears site data.

To test a release locally, run `npm run build` and `npm run preview`. Add a garment, open the form for a second one and rebuild from another terminal. Keep the form open, then finish saving and leave the tab idle. The URL should change once to include the new release ID and both garments should still be there.

## Put together an outfit

Open **Crear** on mobile or use the right pane on desktop. In **Crear conjunto**, try “algo casual para cenar con mi camisa blanca y sin zapatillas”. Review the chips, adjust filters with the sliders and send the request. The white shirt is required and sneakers are excluded, even when you swap shoes. Try changing the jeans to the beige trousers. Give the outfit a name and reopen it in **Guardados**.

When several combinations match, use **Otra combinación** to cycle through the ranked options. The same filters apply to each one. If the outfit needs catalog suggestions, each alternative keeps as many of your clothes as possible. Browsing options leaves your learned preferences unchanged. The selected combination stays in the tab's draft across reloads. If a single garment has no eligible replacement, you can edit the filters or add clothes directly from the swap dialog.

Try “una tarde soleada”, “un día de invierno” or “cena con compañeros del trabajo sin zapatillas”. The planner infers situations from the request. It never uses location or a weather service. Remove a chip to ignore a situation or open **Editar filtros** to see how each one affects the ranking. A sunny winter day still favors warm clothes. A work dinner favors smart casual pieces. For cold, rain or changeable weather, the planner can add a suitable outer layer when available.

The parser recognizes Spanish and English clothing terms. It flags unfamiliar words for review. A complete outfit needs shoes and either a top and bottom or a dress or jumpsuit. Explicit filters apply before ranking and remain active during swaps. The planner keeps up to 12 candidates per set of outstanding requirements at each step. It balances individual style, occasion, season and fabric scores with pairwise color and print compatibility. Both garment colors count. Neutrals, related hues and complementary accents work well together. This bounded search can miss the highest-scoring combination in a large wardrobe.

Try “cena de trabajo con lluvia a 8 °C” and “paseo a 30 grados”. Temperatures up to 12 °C favor warm layers, 25 °C and above favor light fabrics, and intermediate values suggest transitional clothing. Explicit Fahrenheit units work too. These are editable preferences. A less suitable wardrobe can still produce a suggestion. Open **Por qué este conjunto** to check which pieces fit and what to reconsider. Swap options use the same scoring rules with the other pieces held fixed. The explanation updates after each swap. If the wardrobe cannot complete the outfit, the planner can pair items you own with ideas from a small local catalog. It prioritizes your own pieces, respects explicit filters, and labels each missing garment. Save the idea as an outfit while some pieces are still missing. Under **Guardados**, open it to see which pieces you own and which are pending. Suggestions are stored with the outfit only. Choose **Editar conjunto** to rename it or use **Cambiar** on a piece. For an owned piece, choose another garment in your wardrobe. For a pending piece, choose another suggestion. Use **Añadir prenda** to include another item from your wardrobe, or **Quitar** to remove a piece from the outfit. Keep at least one piece. Removing a piece also drops any inclusion rule it was the last to satisfy. Save the changes to the same outfit. Newly saved outfits retain their interpreted filters for future swaps. Older outfits use the saved pieces to rank replacements. If you later add an exact match to your wardrobe, it appears as owned in the saved outfit.

To make a variant, open an outfit in **Guardados** and choose **Duplicar conjunto**. The app saves a separate copy with the same wardrobe links, pending pieces, and filters, then opens it for editing. Cancelling an edit keeps the saved copy.

Linked variants appear under their original in **Guardados**. Choose **Comparar** beside a variant to see what was swapped, added, or removed from that original. Copies of variants stay in the same group. Deleting the original keeps the variants in **Guardados**.

You can also choose **Comparar conjuntos** inside a saved outfit. New variants open their original by default, even if it has been renamed. From an original, the comparison opens its newest variant when available. Earlier copies without a saved link remain standalone. To compare one, choose the original manually. You can also choose a different reference when the original has been deleted. Manual comparisons pair different pieces only when there is one unmatched item from each outfit in the same category.

Tap a garment to edit or delete it. After deleting a garment or a saved outfit, choose **Deshacer** within 20 seconds to restore it and any affected outfits, variant links and duplicate decisions. The notice stays open while hovered or focused. Only the latest deletion is recoverable, until another wardrobe write, dismissal, reload or entry into the demo. If another tab has updated the wardrobe, the app refuses to overwrite it.

Saved looks show up to five pieces, with variants grouped below the original. Open a card for the full list and pending items.

The local catalog has 465 WebP assets. These include 27 color originals, 129 base images and 309 rendered finishes. The finishes reuse existing silhouettes and vary surface grain, weave and highlights. They are illustrative. A tag stands in for an unknown shape.

Try “media cremallera, canalé” or “media cremallera, lana” on a jacket. Matching uses a small numeric index. Each card requests up to three reference files, and saving records the chosen asset ID. To reproduce the finishes offline, run `node scripts/renderFinishes.mjs` before rebuilding the index. The development scripts use Sharp 0.35.6. Keep existing IDs stable when expanding the catalog.

Saved outfits refer to the current garments. Edits are reflected in saved outfits. Deleting a garment also removes outfits that use it, after confirmation.

## Local learning

Save an outfit or confirm a garment swap to influence future suggestions. The planner starts with this wardrobe's saved outfits. It favors selected items and, slightly, similar items in the same slot. A swap lowers the priority of the replaced item. Repeating the same swap does not increase its weight. Preferences count most in similar situations, and explicit filters still apply first. Look under **Por qué este conjunto** for pieces favored by earlier choices.

Open **Preferencias de moda → Aprendizaje local** to pause learning and stop applying the history. You can also clear the history while keeping your clothes and saved outfits. The last 60 distinct choices stay in IndexedDB. They do not include request text or photos and are not exported with wardrobe backups. The sample wardrobe does not contribute to learning.

## Languages and preferences

Try **Something casual for a rainy afternoon**, **Un look oversize con mis black sneakers**, or **Quiero algo minimalista, sin vaqueros ni colores claros**. Light and dark exclusions use the brightness of either shade. The parser uses bilingual phrase lists, including collection-qualified names, and flags unknown words.

Under **Preferencias de moda**, choose which collections to prioritize when planning an outfit. Selecting all three is equivalent to **Todas**. Neither gives classified garments an advantage. These preferences never label new garments. You can include a collection in a description such as “camisa de hombre” or set it on the garment itself. A request like **Something feminine and minimalist** overrides the default for that outfit. Use the wardrobe filters to find unclassified items. Material and cut selectors edit the details field.

## Drafts

The current request, filter corrections, swaps and unsaved name survive navigation and reloads in the same tab using session storage. Saving the outfit or replacing the wardrobe clears the draft. Only saved outfits are included in backups. If you remove **Sol** from “una tarde soleada”, changing the punctuation keeps it off. Change “soleada” to “con sol” or choose **Restablecer** in the filter editor to restore it. Open an inclusion or exclusion to edit it. Each new condition needs a category, color or detail before you can apply the filters.

## Photos

Choose **Añadir prendas → Por foto** and select a JPEG, PNG or WebP up to 20 MB, or use the camera on supported devices. Frame the complete items you want to add, either on one person or laid out on their own. The browser opens an editable card for each garment it can separate. For flat lays, leave space between items and use an even backdrop. A photo showing a jacket and jeans cut off at the waist can produce a jacket card by itself.

Each card opens with **Imagen de referencia** when a local match is available. Edit **Detalles** below the preview to refine the match. On a jacket, try “cuello alto, cremallera” and then “solapas, botones”. Suggestions influence the preview but become garment details only if you accept them. You can also edit the category, colors, size and composition.

Try a photo of someone walking in a striped shirt and chinos. The browser checks for fine vertical stripes before shrinking the fabric sample and measures separate trouser legs when visible. Choosing **Masculina** or **Femenina** favors the corresponding catalog cut where available. It doesn't determine the garment category. Type “wide leg” or “slim fit” to override a suggested fit. Shadows, rolled sleeves and small prints can still change the match.

Choose from up to three local alternatives below the preview. The garment's own label guides the shortlist. **Sin clasificar** leaves all cuts available. **Unisex** favors neutral cuts where available. Neither **Masculina** nor **Unisex** uses a dress or skirt as a fallback for an unknown item. When the detector suggests a dress or skirt and you choose **Masculina**, the card shows the cutout until you confirm or correct the category. A category you choose always takes priority. For a short-sleeved shirt, add “manga corta” or choose **Camisa de manga corta**.

The browser estimates the lighting from the full photo and samples colors inside each cutout. This helps separate shaded whites from gray and warm brown tones from charcoal. For shoes, keep both feet in frame. A pair can share a card even when the soles touch. A single visible shoe, deep shadows or crossed legs can still lead to a missed or inaccurate suggestion.

Switch to **Recorte** or **Foto original** at any time. Further edits keep that choice. The browser ranks compatible cuts by neckline, fastening and print where variants exist. Your details take priority over the name and automatic hints.

- If the classifier is uncertain, the review can show different categories from its strongest candidates. Choose **Usar categoría** to confirm one. A preview never changes the garment category on its own.
- **Usar textura del recorte** transfers fine detail from an opaque 32 × 32 patch of the cutout. The browser mirrors the patch into a 64 × 64 transparent PNG and layers it over the selected color and catalog silhouette. Toggle it off to compare. Small or smooth regions may have no useful sample. This technique can approximate fabric grain, but cannot reconstruct a whole graphic or hidden fabric.
- **Referencia aproximada** marks substitutes for unknown categories, missing colors or unsupported prints. Without usable model scores, the app offers common cuts. Without a color it previews pearl gray. If an asset fails to load, the app draws a simple outline. The cutout and original remain selectable during review.

Saved references retain the cut, pattern, optional texture and fallback photo. JSON backups include the texture only when chosen. Older backups still work.

Use **Recorte guiado** on the original photo if garments overlap, or **Añadir otra ficha de esta foto** to recover an item the detector missed. When automatic separation fails, choose another photo or **Completar a mano**. Manual cards wait for a category or recognizable name before showing references. Select the cards you want to confirm and choose **Guardar prendas**. Unselected cards stay open for review.

If a close-up contains a substantial cropped top and no complete items, the app offers a separate preview. Choose **Repetir foto** to step back or **Usar parte visible** to review the partial cutout. The edges may be incomplete. Choose a category to see matching references. The app cannot reconstruct missing sleeves or hems.

In **Por foto**, **Galería o archivo** opens the file picker. **Cámara** requests video only, with a preference for the rear camera. Use HTTPS or localhost and allow camera access to see the preview. Select **Hacer foto** to process one frame locally. Capturing a frame, cancelling or leaving the photo tab stops the stream. The gallery remains available if access is denied.

Review each detected garment separately. The optional **Género de la prenda** field starts at **Sin clasificar**. Changing it on one card leaves the other cards alone. **Ajustar encuadre** opens a separate view with four edge controls. Use the sliders or arrow keys, then **Aplicar recorte**. Cancel, press Escape or click the backdrop to return to the same draft without applying the crop.

The browser downloads about 4.4 MB for the [quantized SegFormer B0 model](https://huggingface.co/Xenova/segformer_b0_clothes/tree/a2489ea8e7ec1ee912190546bad31a4906ccca76/onnx) and 9.12 MB for the [TinyCLIP](https://huggingface.co/wkcn/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M) classifier on demand, plus the shared ONNX Runtime Web assets. Both run in local WebAssembly workers. For photos of clothes being worn, the detector combines the crop, catalog examples, and the parser's arm and leg regions to distinguish summer garments. The image stays in the browser. If a category is unclear, choose it on the review card. Each crop is sampled for the main color and an optional second color.

Automatic entries skip clipped garments and small fragments. The browser uses the segmentation scores at the photo's working resolution to soften crop edges. Overlapping garments can share a crop, especially when only a collar or part of an inner layer is visible. Local rules look for horizontal and vertical stripes, regular checks, rows of buttons, a raised collar and a contrasting center zip. Folds, lighting and partial closures can mislead these rules. A reference approximates the garment and may differ in texture or zipper length. The matcher compares silhouette widths, aspect ratio, fabric grain and center-line contrast from the same 96-pixel sample used for colors. Texture hints describe appearance, not fiber composition. The browser only requests the shortlisted images. The photo signature stays in the review and is discarded on save. To rebuild the bundled index after adding numbered assets, run `node scripts/indexCatalog.mjs` with Node 24+ and Sharp available locally. Neither Sharp nor a new model is required at runtime. The optional [MobileSAM](https://github.com/ChaoningZhang/MobileSAM) tool loads about 44 MB of [model files](https://huggingface.co/comet3d/mobile-sam-onnx) on first use.

For a worn top labeled **Parte de arriba**, or a jacket or sweater with a deep neckline that might be an open shirt, a [fashion-specific ViT classifier](https://huggingface.co/dima806/clothes_image_detection) gets a second look before masking. This additional local worker loads 51.3 MB of 4-bit ONNX weights on demand and reuses the browser cache when available. Choose **Continuar sin esperar** to skip it. Skipping, a failed download or an unsupported runtime leaves the first suggestions available. Recompressing a photo can change the result.

When a photo produces several cards, use the numbered shortcuts at the top of **Revisar prendas** to jump to each one. The checkboxes control what gets saved. A strong pair of separate shoe masks near the legs can keep a **Zapatos** card when the footwear classifier is undecided. Verify the style before saving.

Photos and card data are stored in IndexedDB and travel with JSON backups. All inference runs on the device. Source revisions, licenses and weight conversion instructions are listed in [public/models](public/models/GARMENT-MODELS.txt).

Photo intake was verified in Chromium on Windows at a desktop viewport and a 390 × 844 mobile viewport. Checks included separated and touching garments, real photos of people wearing summer clothes, and generated hiking, street and social scenes. A rear view, grass covering a hem or a tightly framed dress can still yield a missing or ambiguous garment. Catalog references approximate color and cut, and a one-off print may be visible only in the cutout. Mobile camera capture and physical-device performance remain unverified.

## Backups

Open **Copia de seguridad** at the bottom of the page. **Exportar JSON** downloads the wardrobe and saved outfits, including any pending pieces. Backups with pending pieces, saved filters, variant links, tracked piece changes, or outfits outside the original two-to-five-piece range use version 2. Other wardrobes use version 1. vesti.ai can restore both. To restore them, choose a JSON file and check the counts. **Reemplazar armario** replaces all existing items and outfits in one transaction. Export a copy first if you want to keep the current data. Invalid files are rejected before any write.

Clearing site data removes the wardrobe. A different browser or site address has its own storage.
