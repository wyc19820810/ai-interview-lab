import { POSITIONS, normalizePosition } from "../../shared/interview-config";

export const UNCATEGORIZED_POSITION = "__uncategorized__";

const KNOWN_POSITION_VALUES = new Set(
  POSITIONS.map((position) => position.value)
);

export function getPositionBucket(value) {
  const normalized = normalizePosition(value);

  return KNOWN_POSITION_VALUES.has(normalized)
    ? normalized
    : UNCATEGORIZED_POSITION;
}

export function getPositionTabs(items = []) {
  const tabs = POSITIONS.map((position) => ({
    value: position.value,
    label: position.value,
  }));

  if (
    items.some(
      (item) => getPositionBucket(item?.position) === UNCATEGORIZED_POSITION
    )
  ) {
    tabs.push({ value: UNCATEGORIZED_POSITION, label: "未分类" });
  }

  return tabs;
}
