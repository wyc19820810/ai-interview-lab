export function formatDateTime(value, fallback = "未知时间") {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDuration(startedAt, endedAt) {
  if (!startedAt || !endedAt) {
    return "";
  }

  const start = new Date(startedAt).getTime();
  const end = new Date(endedAt).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return "";
  }

  const seconds = Math.round((end - start) / 1000);

  if (seconds < 60) {
    return "不到 1 分钟";
  }

  return `${Math.round(seconds / 60)} 分钟`;
}
