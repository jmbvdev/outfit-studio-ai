import { kinds, kindNames, slots } from "./vocabulary";

export function KindOptions({
  allowUnknown = false,
}: {
  allowUnknown?: boolean;
}) {
  return Object.entries(slots).map(([slot, name]) =>
    slot !== "unknown" || allowUnknown ? (
      <optgroup key={slot} label={name}>
        {kindNames
          .filter((kind) => kinds[kind][0] === slot)
          .map((kind) => (
            <option key={kind}>{kind}</option>
          ))}
      </optgroup>
    ) : null,
  );
}
