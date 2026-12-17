import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";
import {
  calculateTotalScore,
  getPositionEvaluation,
  getQuestionTypeForCategory,
  normalizePosition,
  POSITIONS,
} from "../../shared/interview-config.js";
import {
  getQuestionBankNameForPosition,
  getQuestionBankPromptContext,
} from "../lib/question-bank.js";
import {
  buildKnowledgeBasePrompt,
  getKnowledgeBasePromptContext,
} from "../lib/knowledge-base.js";

const results = [];

function record(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok) });

  if (ok) {
    console.log(`PASS ${name}`);
  } else {
    console.log(`FAIL ${name}${detail ? ` - ${detail}` : ""}`);
  }
}

function countTypes(candidates) {
  const counts = { technical: 0, project: 0, scenario: 0, behavior: 0, other: 0 };

  for (const candidate of candidates) {
    const key = getQuestionTypeForCategory(candidate.category)?.key;
    if (key && Object.hasOwn(counts, key)) {
      counts[key] += 1;
    } else {
      counts.other += 1;
    }
  }

  return counts;
}

function hasSixQuotas(counts) {
  return (
    counts.technical === 4 &&
    counts.project === 2 &&
    counts.scenario === 2 &&
    counts.behavior === 2 &&
    counts.other === 0
  );
}

let connection;

try {
  connection = await mysql.createConnection({
    ...parseDatabaseUrl(process.env.DATABASE_URL),
    charset: "utf8mb4",
  });

  record(
    "岗位配置包含 Web 前端与 Python 算法",
    POSITIONS.some((item) => item.value === "Web前端工程师") &&
      POSITIONS.some((item) => item.value === "Python算法工程师")
  );

  record(
    "旧 Python 岗位名可归一化为 Python算法工程师",
    normalizePosition("Python数据工程师") === "Python算法工程师" &&
      getQuestionBankNameForPosition("Python数据工程师") === "python"
  );

  const [categoryRows] = await connection.execute(
    `SELECT bank, category, COUNT(*) AS total
       FROM question_bank
      WHERE bank IN ('frontend', 'python')
      GROUP BY bank, category`
  );
  const categoryMap = new Map(
    categoryRows.map((row) => [
      `${row.bank}:${row.category}`,
      Number(row.total),
    ])
  );

  record(
    "前端岗位题库已覆盖项目经历深挖、场景题与行为题",
    (categoryMap.get("frontend:项目经历深挖") || 0) >= 6 &&
      (categoryMap.get("frontend:场景题") || 0) >= 34 &&
      (categoryMap.get("frontend:行为题") || 0) >= 6
  );

  record(
    "Python 岗位题库已覆盖项目经历深挖、场景题与行为题",
    (categoryMap.get("python:项目经历深挖") || 0) >= 6 &&
      (categoryMap.get("python:场景题") || 0) >= 11 &&
      (categoryMap.get("python:行为题") || 0) >= 6
  );

  const frontendContext = await getQuestionBankPromptContext({
    position: "Web前端工程师",
    difficulty: "中",
    brainTeaser: false,
    messages: [],
    executor: connection,
  });
  const frontendTypes = countTypes(frontendContext.candidates);

  record(
    "前端中等难度候选题量及四类题配额正确",
    frontendContext.bank === "frontend" &&
      frontendContext.candidates.length === 10 &&
      hasSixQuotas(frontendTypes),
    `bank=${frontendContext.bank} count=${frontendContext.candidates.length} types=${JSON.stringify(frontendTypes)}`
  );

  const pythonContext = await getQuestionBankPromptContext({
    position: "Python数据工程师",
    difficulty: "高",
    brainTeaser: false,
    messages: [],
    executor: connection,
  });
  const pythonTypes = countTypes(pythonContext.candidates);

  record(
    "Python 岗位候选题量及四类题配额正确",
    pythonContext.bank === "python" &&
      pythonContext.candidates.length === 10 &&
      hasSixQuotas(pythonTypes),
    `bank=${pythonContext.bank} count=${pythonContext.candidates.length} types=${JSON.stringify(pythonTypes)}`
  );

  const brainContext = await getQuestionBankPromptContext({
    position: "Python算法工程师",
    difficulty: "高",
    brainTeaser: true,
    messages: [],
    executor: connection,
  });

  record(
    "开启脑洞题时注入共享脑洞候选题",
    brainContext.brainCandidates.length === 5 &&
      brainContext.brainCandidates.every((item) => item.question),
    `count=${brainContext.brainCandidates.length}`
  );

  const askedQuestion = frontendContext.candidates[0]?.question;
  const followUpContext = await getQuestionBankPromptContext({
    position: "Web前端工程师",
    difficulty: "中",
    brainTeaser: false,
    messages: [{ role: "assistant", content: askedQuestion }],
    executor: connection,
  });

  record(
    "历史中已问过的题目会从候选中排除",
    followUpContext.candidates.every(
      (item) => item.question !== askedQuestion
    )
  );

  const webEvaluation = getPositionEvaluation("Web前端工程师");
  const pythonEvaluation = getPositionEvaluation("Python数据工程师");
  const scores = {
    knowledge: 80,
    experience: 75,
    communication: 70,
    logic: 65,
    match: 60,
  };

  record(
    "Web 前端评估权重保持原通用标准",
    webEvaluation.weights.experience === 0.3 &&
      webEvaluation.weights.logic === 0.15 &&
      calculateTotalScore(scores, "Web前端工程师") === 72.8
  );

  record(
    "Python 算法评估权重与 Web 前端不同",
    pythonEvaluation.weights.experience === 0.2 &&
      pythonEvaluation.weights.logic === 0.25 &&
      pythonEvaluation.weights.communication === 0.1 &&
      calculateTotalScore(scores, "Python数据工程师") === 71.3
  );

  const webKnowledge = await getKnowledgeBasePromptContext({
    position: "Web前端工程师",
    messages: [],
  });
  const pythonKnowledge = await getKnowledgeBasePromptContext({
    position: "Python算法工程师",
    messages: [],
  });

  record(
    "Web 前端本地知识库按方向与共享知识返回 4 个知识块",
    webKnowledge.chunks.length === 4 &&
      webKnowledge.chunks.filter((chunk) => chunk.kind === "direction")
        .length === 2 &&
      webKnowledge.chunks.filter((chunk) => chunk.kind === "shared").length === 2
  );

  record(
    "Python 算法本地知识库按方向与共享知识返回 4 个知识块",
    pythonKnowledge.chunks.length === 4 &&
      pythonKnowledge.chunks.filter((chunk) => chunk.kind === "direction")
        .length === 2 &&
      pythonKnowledge.chunks.filter((chunk) => chunk.kind === "shared").length === 2
  );

  record(
    "知识库内容针对不同岗位返回不同方向资料",
    webKnowledge.chunks.some((chunk) => chunk.source === "Web前端知识库") &&
      pythonKnowledge.chunks.some(
        (chunk) => chunk.source === "Python算法知识库"
      ) &&
      webKnowledge.chunks.some((chunk) => chunk.source === "共享行为面知识库")
  );

  const kbPrompt = buildKnowledgeBasePrompt(pythonKnowledge, {
    mode: "interview",
  }).join("\n");

  record(
    "知识库提示词包含模式说明和检索到的内容",
    kbPrompt.includes("本地知识库") &&
      kbPrompt.includes("Python算法知识库") &&
      kbPrompt.includes("不要向候选人透露")
  );
} catch (error) {
  console.error(error);
  results.push({ name: "测试脚本未抛出异常", ok: false });
} finally {
  if (connection) {
    await connection.end();
  }

  const failed = results.filter((item) => !item.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}
