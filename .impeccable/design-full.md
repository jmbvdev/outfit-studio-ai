---
name: "Vesti"
description: "A wardrobe and outfit planner with the quiet typography and garment photography of a fashion catalog."
colors:
  ink: "#111111"
  surface: "#ffffff"
  pearl: "#f2f2f2"
  hover-surface: "#e9e9e9"
  muted: "#111111bb"
  line: "#11111133"
  strong-line: "#11111188"
  overlay: "#11111166"
typography:
  display:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "clamp(50px, 5vw, 82px)"
    fontWeight: 400
    lineHeight: 1.07
    letterSpacing: "-0.038em"
  title:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "42px"
    fontWeight: 400
    lineHeight: 1.07
    letterSpacing: "-0.038em"
  body:
    fontFamily: "DM Sans Variable, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  chip:
    fontFamily: "DM Sans Variable, sans-serif"
    fontSize: "14px"
    fontWeight: 550
    lineHeight: 1.25
rounded:
  photo: "10px"
  choice: "12px"
  control: "13px"
  dialog: "20px"
  chip: "22px"
  action: "35px"
spacing:
  tight: "8px"
  related: "12px"
  section: "16px"
  inset: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.action}"
    padding: "13px 22px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "16px"
  shop-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "11px 14px"
  navigation-current:
    backgroundColor: "{colors.pearl}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "8px"
  filter-chip:
    backgroundColor: "{colors.pearl}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    padding: "6px 12px"
    typography: "{typography.chip}"
  garment-choice:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "4px 4px 6px"
---

# Design System: Vesti

## Overview

**Creative North Star: "The Editorial Fashion Catalog"**

Vesti opens like a fashion catalog. A finely drawn serif names the page. A white shirt, a burgundy skirt or a pair of loafers supplies its color. Give each piece enough room to show its outline and keep the name close to the image.

A person deciding what to wear needs to see what stays and what changes. Keep the wardrobe in view while they compare outfits. Identify the suggested piece in the composition and show the option they already own alongside the cost of wearing it.

**Key Characteristics:**

- Full silhouettes on pearl backgrounds
- Serif headings and plain, readable controls
- A persistent selection mark on the chosen piece

## Colors

The paper, controls and typography use neutral tones.

### Primary

- **Ink** (#111111) anchors headings, outlines and the primary action.
- **Surface** (#ffffff) keeps the workspace, dialogs and reverse text clear.

### Neutral

- **Pearl** (#f2f2f2) separates garment imagery and active navigation from the page.
- **Hover surface** (#e9e9e9) marks a garment under a fine pointer.
- **Muted** (#111111bb) sets supporting text on white.
- **Line** (#11111133) divides sections. **Strong line** (#11111188) defines the edge of a shop control.
- **Overlay** (#11111166) dims the page behind a native dialog.

**The Garment Color Rule.** Let the clothes carry the color. Use an ink outline and a check for selection so a black skirt and a white shirt get the same emphasis.

## Typography

Instrument Serif falls back to Georgia and serif. DM Sans Variable falls back to sans-serif.

### Hierarchy

- **Display** uses weight 400 at clamp(50px, 5vw, 82px) for the page heading.
- **Title** uses 42px for dialogs. Both heading sizes use a 1.07 line height and -0.038em tracking.
- **Body** uses 16px at weight 400 and a 1.4 line height. Shop fields keep the 16px size on small screens.
- **Chip** uses 14px at weight 550 with a 1.25 line height. Price inputs use tabular figures.

**The Reading Distance Rule.** Use the serif to name a screen or dialog. Keep prices, labels and descriptions in the sans serif so they can be compared at a glance.

## Layout

On desktop the wardrobe takes 60% of the workspace and the planner takes 40%. At 800px and below, bottom navigation gives each task the available width. Use the existing page inset of clamp(20px, 2.1vw, 38px).

Within a comparison, use 8px between adjacent garments, 12px between related controls and 16px between sections. The dialog uses min(94%, 580px), a 90dvh height limit and a sticky heading. Let the body scroll vertically on short screens.

Measure the content inside the dialog. At 327px or less, a four-piece outfit becomes two rows. At 306px or less the shop and search button stack. At 235px or less the fields and alternatives use a single column. Let names wrap.

## Elevation & Depth

Pearl backgrounds separate white garments from the page. A dim backdrop isolates the active task. Keep garment comparisons on one plane.

**Shadow Vocabulary**

- `0 3px 14px var(--line)` lifts a floating control over the outfit.
- `0 0 0 3px var(--surface)` separates a card's keyboard focus ring from its image.

**The Stable Frame Rule.** Keep the owned pieces in place when a suggestion changes. Animate the incoming image inside its frame and leave the controls still.

The new image settles over 230ms and the check over 130ms with cubic-bezier(0.2, 0.8, 0.2, 1). With reduced motion, show the selected piece immediately and keep the outline, check and pearl fill.

## Shapes

Use a 10px radius for comparison photos, 12px for options, 13px for fields and 20px for dialogs. The 22px chip and 35px primary action radii round the ends. Clip the background to its frame while fitting the entire piece inside.

## Components

### Buttons

Give the main action a solid ink fill, white text and 13px by 22px padding. The compact shop link uses 6px by 12px and gives the limit its own line. Secondary choices in Another outfit pair an icon with a short explanation, a strong border and 16px padding. A pointer hover or keyboard focus gives these choices a pearl fill. Disabled buttons use 50% opacity. A pressed button normally uses 74%.

### Chips and navigation

Give removable filters a pearl fill, 6px by 12px padding and a 44px minimum target. A fine pointer darkens the fill on hover. Use a 12px radius and 8px base padding for navigation. Mark the current view with bold text, a pearl background and the appropriate current or pressed state.

### Shop inputs

Place a visible label above each white field. Use the shared `ShopFields.module.css` controls class on the enclosing form, 11px by 14px base padding and a minimum field height of 46px. Hover and keyboard focus strengthen the border. Connect a budget error through `aria-describedby` and `aria-invalid` and disable submission while it is invalid.

```tsx
<ShopPicker name="matchShop" value={shop} onChange={setShop} />
```

The controlled selector in `src/features/upgrades/ShopPicker.tsx` shares retailer options and translations. Use `onlineOnly` where a working online catalog is required.

### Garment comparison

Keep each candidate image and its caption in a single button with 4px top and side padding and 6px below. On selection, expose `aria-pressed`, a 2px outline and a check. Reserve caption space in the outfit. Keep the chosen piece when the retailer changes. The link opens a search only when activated.

Use `src/shared/ui/Studio.module.css` for the shared values and `CatalogMatch.module.css` for the composition, container queries and motion. The example wardrobe stays labeled throughout the flow.

## Do's and Don'ts

### Do:

- **Do** show the full garment with object-fit: contain and a visible caption.
- **Do** pair a 2px focus outline with a 3px offset on the standard controls.
- **Do** label catalog references and keep the chosen shop next to the search action when space allows.
- **Do** test both English and Spanish at 320px and 390px with long garment names.

### Don't:

- **Don't** crop shoes or sleeves to fill a tile.
- **Don't** use the faint divider line as the only boundary of a shop field.
- **Don't** present a spending limit as a shop price or a reference image as confirmed inventory.
- **Don't** rely on motion or color alone to identify the selected piece.
