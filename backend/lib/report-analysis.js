import { SCORE_DIMENSIONS } from "../../shared/interview-config";

const MAX_BULLETS = 3;
const MAX_BULLET_LENGTH = 120;

function normalizeBulletList(value) {
  const entries = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r?\n/)
      : [];
  const result = [];
  const seen = new Set();

  for (const entry of entries) {
    if (typeof entry !== "string") {
      continue;
    }

    let text = entry
      .trim()
      .replace(/^[-*•·\d.、)）\s]+/, "")
      .trim();

    if (!text) {
      continue;
    }

    text = text.replace(/\s+/g, " ");

    if (text.length > MAX_BULLET_LENGTH) {
      text = `${text.slice(0, MAX_BULLET_LENGTH - 1)}…`;
    }

    const key = text.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(text);

    if (result.length >= MAX_BULLETS) {
      break;
    }
  }

  return result;
}

export function normalizeReportAnalysis(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { strengths: [], weaknesses: [] };
  }

  return {
    strengths: normalizeBulletList(value.strengths),
    weaknesses: normalizeBulletList(value.weaknesses),
  };
}

export function buildFallbackReportAnalysis(scores) {
  const ranked = SCORE_DIMENSIONS.map((dimension) => {
    const numericScore = Number(scores?.[dimension.key]);

    return {
      label: dimension.label,
      score: Number.isFinite(numericScore)
        ? Math.min(100, Math.max(0, Math.round(numericScore)))
        : 0,
    };
  }).sort((left, right) => right.score - left.score);

  return {
    strengths: ranked.slice(0, 2).map(
      (item) => `${item.label} ${item.score} 分，表现相对突出。`
    ),
    weaknesses: [...ranked]
      .reverse()
      .slice(0, 2)
      .map(
        (item) => `${item.label} ${item.score} 分，相对其他维度仍有提升空间。`
      ),
  };
}

export function ensureReportAnalysis(value, scores) {
  const normalized = normalizeReportAnalysis(value);
  const fallback = buildFallbackReportAnalysis(scores);

  return {
    strengths:
      normalized.strengths.length > 0
        ? normalized.strengths
        : fallback.strengths,
    weaknesses:
      normalized.weaknesses.length > 0
        ? normalized.weaknesses
        : fallback.weaknesses,
  };
}

export function serializeReportAnalysis(value) {
  const normalized = normalizeReportAnalysis(value);

  if (normalized.strengths.length === 0 && normalized.weaknesses.length === 0) {
    return null;
  }

  return JSON.stringify(normalized);
}

export function parseStoredReportAnalysis(value) {
  if (!value) {
    return null;
  }

  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return normalizeReportAnalysis(parsed);
  } catch (error) {
    return null;
  }
}
