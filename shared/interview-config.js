export const POSITIONS = [
  {
    value: "Web前端工程师",
    desc: "HTML / CSS / JavaScript / React 与前端工程化",
  },
  {
    value: "Python算法工程师",
    desc: "Python / 算法与数据结构 / 数据分析 / 机器学习",
  },
];

export const POSITION_VALUES = POSITIONS.map((item) => item.value);

const POSITION_ALIASES = Object.freeze({
  "Python数据工程师": "Python算法工程师",
  "Python 数据工程师": "Python算法工程师",
  "Python 算法工程师": "Python算法工程师",
});

export function normalizePosition(value) {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  return POSITION_ALIASES[trimmed] || trimmed;
}

export const DEFAULT_DIFFICULTY = "中";

export const DIFFICULTY_OPTIONS = [
  {
    value: "低",
    label: "低（基础概念）",
    rule: "聚焦基础概念，问题简单直接，不涉及复杂场景。",
    voiceLimit: 60,
    textAnswerLimit: 90,
    textLimit: 100,
  },
  {
    value: "中",
    label: "中（项目应用与常见原理）",
    rule: "聚焦项目应用和常见原理，考察候选人对知识的实际运用。",
    voiceLimit: 120,
    textAnswerLimit: 180,
    textLimit: 200,
  },
  {
    value: "高",
    label: "高（底层源码与性能优化）",
    rule: "聚焦底层源码、复杂场景处理与性能优化，问题要有深度和挑战性。",
    voiceLimit: 180,
    textAnswerLimit: 270,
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

export const DEFAULT_BRAIN_TEASER_EVERY = 3;
export const BRAIN_TEASER_EVERY_OPTIONS = Object.freeze([1, 2, 3, 4, 5]);

export function normalizeBrainTeaserEvery(value) {
  const every = Number(value);
  return BRAIN_TEASER_EVERY_OPTIONS.includes(every)
    ? every
    : DEFAULT_BRAIN_TEASER_EVERY;
}

/**
 * 根据此前已经发出的面试官提问数计算当前轮次。
 * 开启脑洞题后，每 N 道岗位题之后的一道题切换为共享脑洞题，再回到岗位题。
 */
export function getNextQuestionPlan({
  brainTeaser = false,
  brainTeaserEvery = DEFAULT_BRAIN_TEASER_EVERY,
  messages = [],
} = {}) {
  const every = normalizeBrainTeaserEvery(brainTeaserEvery);
  const askedQuestionCount = (Array.isArray(messages) ? messages : []).filter(
    (message) => message?.role === "assistant"
  ).length;
  const nextQuestionNumber = askedQuestionCount + 1;
  const enabled = brainTeaser === true;

  return {
    enabled,
    every,
    askedQuestionCount,
    nextQuestionNumber,
    isBrainTeaser:
      enabled && nextQuestionNumber % (every + 1) === 0,
  };
}

export const SCORE_DIMENSIONS = [
  { key: "knowledge", label: "专业知识水平", weight: 0.3 },
  { key: "experience", label: "专业技能经验", weight: 0.3 },
  { key: "communication", label: "语言表达与沟通", weight: 0.15 },
  { key: "logic", label: "逻辑思维", weight: 0.15 },
  { key: "match", label: "岗位适配度", weight: 0.1 },
];

export const QUESTION_TYPE_OPTIONS = Object.freeze([
  {
    key: "technical",
    label: "技术知识",
    categories: ["概念定义题", "代码实现题", "对比辨析题", "原理机制题", "知识列举题"],
  },
  {
    key: "project",
    label: "项目经历深挖",
    categories: ["项目经历深挖"],
  },
  {
    key: "scenario",
    label: "场景题",
    categories: ["场景题", "情景模拟题"],
  },
  {
    key: "behavior",
    label: "行为题",
    categories: ["行为题"],
  },
]);

export function getQuestionTypeForCategory(category) {
  return (
    QUESTION_TYPE_OPTIONS.find((option) =>
      option.categories.includes(category)
    ) || null
  );
}

const REFERENCE_BANK_TYPE_DESCRIPTIONS = Object.freeze({
  technical: "概念定义、代码实现、对比辨析、原理机制与知识列举。",
  project: "围绕项目目标、技术难点、取舍与结果深挖。",
  scenario: "结合业务或线上场景分析约束、方案与验证。",
  behavior: "沟通协作、冲突处理、学习能力与责任心。",
});

export const REFERENCE_BANK_TYPE_OPTIONS = Object.freeze([
  ...QUESTION_TYPE_OPTIONS.map((option) => ({
    ...option,
    description: REFERENCE_BANK_TYPE_DESCRIPTIONS[option.key] || "",
  })),
  {
    key: "brainteaser",
    label: "脑洞题（共享）",
    categories: [],
    description: "Web 前端与 Python 算法方向共用的开放性思维题。",
  },
]);

const DEFAULT_POSITION_EVALUATION = Object.freeze({
  focus: "结合岗位要求，综合考察知识基础、项目经验、表达能力、逻辑思维和岗位适配度。",
  weights: Object.freeze({
    knowledge: 0.3,
    experience: 0.3,
    communication: 0.15,
    logic: 0.15,
    match: 0.1,
  }),
  criteria: Object.freeze({
    knowledge: "专业知识与岗位核心概念准确、成体系，能讲清原理和边界。",
    experience: "项目经历真实具体，能说明目标、取舍、量化结果和个人贡献。",
    communication: "表达清晰有条理，能确认需求、同步风险并推动协作。",
    logic: "分析问题有假设、证据和验证路径，权衡合理。",
    match: "能力结构与岗位要求和业务场景匹配，具备交付意识。",
  }),
});

export const POSITION_EVALUATIONS = Object.freeze({
  "Web前端工程师": Object.freeze({
    focus:
      "浏览器原理、HTML/CSS/JavaScript/TypeScript、React 与状态管理、前端工程化、性能与稳定性、线上问题排查和跨团队协作。",
    weights: Object.freeze({
      knowledge: 0.3,
      experience: 0.3,
      communication: 0.15,
      logic: 0.15,
      match: 0.1,
    }),
    criteria: Object.freeze({
      knowledge: "前端基础扎实，能准确解释浏览器、网络、框架和工程化概念及其边界。",
      experience: "前端项目贡献真实，能说明业务目标、技术取舍、量化结果和上线沉淀。",
      communication: "能澄清需求、同步风险并推动设计、后端和测试协作，表达有条理。",
      logic: "定位问题有假设和验证路径，能做性能、兼容性与稳定性权衡。",
      match: "技术栈与前端岗位和业务场景匹配，具备工程交付意识。",
    }),
  }),
  "Python算法工程师": Object.freeze({
    focus:
      "Python 语言与工程能力、数据结构与算法、数据处理与特征工程、机器学习/深度学习基础、模型评估与部署、问题拆解与实验验证。",
    weights: Object.freeze({
      knowledge: 0.3,
      experience: 0.2,
      communication: 0.1,
      logic: 0.25,
      match: 0.15,
    }),
    criteria: Object.freeze({
      knowledge: "Python、算法与数据结构、数据分析/机器学习基础准确且成体系。",
      experience: "算法或数据项目有真实问题、实验设计、指标对比和落地结果。",
      communication: "能把技术问题、实验结论和业务影响讲清楚，主动确认边界。",
      logic: "能拆解问题、设计方案、分析复杂度与误差来源，并用实验验证假设。",
      match: "算法与数据能力符合岗位场景，具备工程化和持续迭代意识。",
    }),
  }),
});

export function getPositionEvaluation(value) {
  return (
    POSITION_EVALUATIONS[normalizePosition(value)] ||
    DEFAULT_POSITION_EVALUATION
  );
}

export function calculateTotalScore(scores, position) {
  const evaluation = getPositionEvaluation(position);
  const weighted = SCORE_DIMENSIONS.reduce(
    (total, dimension) =>
      total +
      (Number(scores?.[dimension.key]) || 0) *
        (evaluation.weights[dimension.key] ?? dimension.weight),
    0
  );

  return Math.round(weighted * 10) / 10;
}
