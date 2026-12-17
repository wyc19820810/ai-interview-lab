"use client";

import { getPositionTabs } from "../lib/position-groups";

export default function PositionTabs({
  items,
  value,
  onChange,
  ariaLabel = "按面试方向筛选",
}) {
  const tabs = getPositionTabs(items);

  return (
    <div
      className="no-pdf mt-6 flex w-fit max-w-full flex-wrap items-center rounded-full bg-gray-100 p-1"
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => {
        const active = value === tab.value;

        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              active ? "bg-black text-white" : "text-gray-600 hover:text-black"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
