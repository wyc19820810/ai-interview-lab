"use client";

export default function FavoriteButton({
  active = false,
  pending = false,
  onClick,
  disabled = false,
}) {
  return (
    <button
      type="button"
      className={`star-btn no-pdf ${active ? "starred" : ""}`}
      onClick={onClick}
      disabled={pending || disabled}
      aria-label={active ? "取消收藏此题" : "收藏此题"}
      aria-pressed={active}
      title={active ? "取消收藏" : "收藏此题"}
    >
      {active ? "★" : "☆"}
    </button>
  );
}
