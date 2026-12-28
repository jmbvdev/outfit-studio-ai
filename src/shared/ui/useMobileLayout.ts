import { useSyncExternalStore } from "react";

const narrow = window.matchMedia("(max-width: 800px)");
function subscribe(notify: () => void) {
  narrow.addEventListener("change", notify);
  return () => narrow.removeEventListener("change", notify);
}
const isNarrow = () => narrow.matches;

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, isNarrow);
}
