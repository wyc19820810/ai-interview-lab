export const POSITIONS = [
  {
    value: "Web前端工程师",
    desc: "HTML / CSS / JavaScript / React 等前端技术",
  },
  {
    value: "Python数据工程师",
    desc: "Python / 数据处理 / ETL / 数据分析",
  },
];

export const POSITION_VALUES = POSITIONS.map((item) => item.value);

export const DEFAULT_DIFFICULTY = "中";

export const DIFFICULTY_OPTIONS = [
  {
    value: "低",
    label: "低（基础概念）",
    rule: "聚焦基础概念，问题简单直接，不涉及复杂场景。",
    voiceLimit: 60,
    textLimit: 100,
  },
  {
    value: "中",
    label: "中（项目应用与常见原理）",
    rule: "聚焦项目应用和常见原理，考察候选人对知识的实际运用。",
    voiceLimit: 120,
    textLimit: 200,
  },
  {
    value: "高",
    label: "高（底层源码与性能优化）",
    rule: "聚焦底层源码、复杂场景处理与性能优化，问题要有深度和挑战性。",
    voiceLimit: 180,
    textLimit: 300,
  },
];

export function getDifficulty(value) {
  return (
    DIFFICULTY_OPTIONS.find((item) => item.value === value) ||
    DIFFICULTY_OPTIONS.find((item) => item.value === DEFAULT_DIFFICULTY)
  );
}

export const GLOBAL_INTERVIEW_SECONDS = 20 * 60;
export const MAX_ANSWERS = 5;

export const SCORE_DIMENSIONS = [
  { key: "knowledge", label: "专业知识水平", weight: 0.3 },
  { key: "experience", label: "专业技能经验", weight: 0.3 },
  { key: "communication", label: "语言表达与沟通", weight: 0.15 },
  { key: "logic", label: "逻辑思维", weight: 0.15 },
  { key: "match", label: "岗位适配度", weight: 0.1 },
];

export function calculateTotalScore(scores) {
  const weighted = SCORE_DIMENSIONS.reduce(
    (total, dimension) =>
      total + (Number(scores?.[dimension.key]) || 0) * dimension.weight,
    0
  );

  return Math.round(weighted * 10) / 10;
}
