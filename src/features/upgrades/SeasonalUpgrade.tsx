import raw from "./active.json";
import { reviewCatalog } from "./catalog";
import { Upgrade as Planner } from "./Upgrade";
import type { UpgradeProps } from "./UpgradeEntry";

// Keep snapshot validation in the pilot chunk, independent of local searches.
const catalog = reviewCatalog(raw);

export function Upgrade(props: UpgradeProps) {
  return <Planner {...props} allowOnline catalog={catalog} />;
}
