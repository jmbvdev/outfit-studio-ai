import type { CSSProperties } from "react";
import { colorNames, colors, type Color } from "./colors";

const families = colorNames.filter((name) => colors[name][1] === name);

export function colorSwatch(color?: Color | "") {
  if (!color) return {};
  return {
    "data-swatch": true,
    style: { "--swatch": colors[color][0] } as CSSProperties,
  };
}

export function ColorOptions({ except }: { except?: Color | "" }) {
  return families.map((family) => (
    <optgroup key={family} label={family}>
      {colorNames
        .filter((color) => colors[color][1] === family && color !== except)
        .map((color) => (
          <option key={color} {...colorSwatch(color)}>
            {color}
          </option>
        ))}
    </optgroup>
  ));
}
