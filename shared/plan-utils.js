import {
  getPositionEvaluation,
  SCORE_DIMENSIONS,
} from "./interview-config.js";

function normalizeScore(value) {
  const score = Number(value);

  if (!Number.isFinite(score)) {
    return 0;
  }

  return Math.min(100, Math.max(0, score));
}

export function rankPlanDimensions(report, position) {
  const evaluation = getPositionEvaluation(position);

  return SCORE_DIMENSIONS.map((dimension, index) => {
    const score = normalizeScore(report?.[dimension.key]);
    const weight = evaluation.weights[dimension.key] ?? dimension.weight;

    return {
      key: dimension.key,
      label: dimension.label,
      score,
      weight,
      weightedGap: Math.round((100 - score) * weight * 100) / 100,
      criterion: evaluation.criteria[dimension.key] || "",
      order: index,
    };
  }).sort(
    (left, right) =>
      right.weightedGap - left.weightedGap ||
      left.score - right.score ||
      left.order - right.order
  );
}
