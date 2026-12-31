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

<!-- impeccable:design-map -->
Name: Vesti
Colors: primary: ink #111111; neutral: surface #ffffff; neutral: pearl #f2f2f2; neutral: hover-surface #e9e9e9; neutral: muted #111111bb; neutral: line #11111133; neutral: strong-line #11111188 (+1 more in the sidecar)
Fonts: Instrument Serif (display, title); DM Sans Variable (body, chip)
Type sizes: display clamp(50px, 5vw, 82px), title 42px, body 16px, chip 14px
Spacing: tight 8px, related 12px, section 16px, inset 24px
Radius: photo 10px, choice 12px, control 13px, dialog 20px, chip 22px, action 35px
North Star: "The Editorial Fashion Catalog"
Rules:
- The Garment Color Rule. Let the clothes carry the color.
- The Reading Distance Rule. Use the serif to name a screen or dialog.
- The Stable Frame Rule. Keep the owned pieces in place when a suggestion changes.
Don't:
- Don't crop shoes or sleeves to fill a tile.
- Don't use the faint divider line as the only boundary of a shop field.
- Don't present a spending limit as a shop price or a reference image as confirmed inventory.
- Don't rely on motion or color alone to identify the selected piece.
Do:
- Do show the full garment with object-fit: contain and a visible caption.
- Do pair a 2px focus outline with a 3px offset on the standard controls.
- Do label catalog references and keep the chosen shop next to the search action when space allows.
- Do test both English and Spanish at 320px and 390px with long garment names.
Components (10): Buttons, Chips and navigation, Shop inputs, Garment comparison, Primary action, Another outfit choice, Budget, Current view, Removable filter, Selected garment
Map: src/features/upgrades/ShopPicker.tsx
Map: src/shared/ui/Studio.module.css
Full: .impeccable/design-full.md (read a section when you need its detail)
