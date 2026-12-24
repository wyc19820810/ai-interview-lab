import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";
import {
  BRAIN_TEASER_EVERY_OPTIONS,
  calculateTotalScore,
  DEFAULT_BRAIN_TEASER_EVERY,
  getNextQuestionPlan,
  getPositionEvaluation,
  getQuestionTypeForCategory,
  normalizeBrainTeaserEvery,
  normalizePosition,
  POSITIONS,
} from "../../shared/interview-config.js";
import {
  buildQuestionBankPrompt,
  getQuestionBankNameForPosition,
  getQuestionBankPromptContext,
} from "../lib/question-bank.js";
import {
  buildKnowledgeBasePrompt,
  cleanQuestionText,
  getKnowledgeBasePromptContext,
  loadQuestionBankChunks,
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

  const historyWithAssistantCount = (count) =>
    Array.from({ length: count }, (_, index) => ({
      role: "assistant",
      content: `历史面试问题 ${index + 1}`,
    }));
  const planFor = (asked, every = DEFAULT_BRAIN_TEASER_EVERY) =>
    getNextQuestionPlan({
      brainTeaser: true,
      brainTeaserEvery: every,
      messages: historyWithAssistantCount(asked),
    });

  record(
    "脑洞题节奏默认每 3 道岗位题出 1 道，且非法值回退默认值",
    DEFAULT_BRAIN_TEASER_EVERY === 3 &&
      normalizeBrainTeaserEvery(2) === 2 &&
      normalizeBrainTeaserEvery("bad") === 3 &&
      normalizeBrainTeaserEvery(99) === 3 &&
      BRAIN_TEASER_EVERY_OPTIONS.includes(3)
  );
  record(
    "脑洞题在前三题之后出现，第四题为脑洞、第五题回到岗位",
    planFor(0).isBrainTeaser === false &&
      planFor(1).isBrainTeaser === false &&
      planFor(2).isBrainTeaser === false &&
      planFor(3).isBrainTeaser === true &&
      planFor(3).nextQuestionNumber === 4 &&
      planFor(4).isBrainTeaser === false
  );
  record(
    "脑洞题节奏可调整，关闭脑洞选项时不进入脑洞轮次",
    planFor(1, 2).isBrainTeaser === false &&
      planFor(2, 2).isBrainTeaser === true &&
      planFor(3, 2).isBrainTeaser === false &&
      getNextQuestionPlan({
        brainTeaser: false,
        brainTeaserEvery: 3,
        messages: historyWithAssistantCount(3),
      }).isBrainTeaser === false
  );

  const directedStartContext = await getQuestionBankPromptContext({
    position: "Python算法工程师",
    difficulty: "高",
    brainTeaser: true,
    messages: [],
    executor: connection,
  });

  record(
    "开启脑洞题的第一轮仅注入岗位候选题",
    directedStartContext.questionPlan.isBrainTeaser === false &&
      directedStartContext.candidates.length === 10 &&
      hasSixQuotas(countTypes(directedStartContext.candidates)) &&
      directedStartContext.brainCandidates.length === 0,
    `position=${directedStartContext.candidates.length} brain=${directedStartContext.brainCandidates.length}`
  );

  const brainContext = await getQuestionBankPromptContext({
    position: "Python算法工程师",
    difficulty: "高",
    brainTeaser: true,
    messages: historyWithAssistantCount(3),
    executor: connection,
  });

  record(
    "默认节奏第四轮仅注入共享脑洞候选题",
    brainContext.questionPlan.isBrainTeaser === true &&
      brainContext.questionPlan.nextQuestionNumber === 4 &&
      brainContext.candidates.length === 0 &&
      brainContext.brainCandidates.length === 5 &&
      brainContext.brainCandidates.every((item) => item.question),
    `position=${brainContext.candidates.length} brain=${brainContext.brainCandidates.length}`
  );

  const brainPrompt = buildQuestionBankPrompt({
    ...brainContext,
    questionPlan: brainContext.questionPlan,
  }).join("\n");
  record(
    "脑洞轮次的提示词明确要求只能用脑洞候选题",
    brainPrompt.includes("本轮是脑洞题轮次") &&
      brainPrompt.includes("本轮必须使用上方脑洞题库候选题") &&
      brainPrompt.includes("不得改问岗位题") &&
      brainPrompt.includes("出题节奏指定为脑洞题轮次") &&
      brainPrompt.includes(brainContext.brainCandidates[0].question)
  );

  const backToPositionContext = await getQuestionBankPromptContext({
    position: "Python算法工程师",
    difficulty: "高",
    brainTeaser: true,
    messages: historyWithAssistantCount(4),
    executor: connection,
  });
  record(
    "脑洞题之后第五轮恢复只注入岗位候选题",
    backToPositionContext.questionPlan.isBrainTeaser === false &&
      backToPositionContext.candidates.length === 10 &&
      backToPositionContext.brainCandidates.length === 0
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
  const markdownChunks = (context) =>
    context.chunks.filter((chunk) => chunk.kind !== "question-bank");
  const questionBankChunks = (context) =>
    context.chunks.filter((chunk) => chunk.kind === "question-bank");

  record(
    "Web 前端本地知识库按方向与共享知识返回 4 个 Markdown 知识块",
    markdownChunks(webKnowledge).length === 4 &&
      markdownChunks(webKnowledge).filter((chunk) => chunk.kind === "direction")
        .length === 2 &&
      markdownChunks(webKnowledge).filter((chunk) => chunk.kind === "shared")
        .length === 2
  );

  record(
    "Python 算法本地知识库按方向与共享知识返回 4 个 Markdown 知识块",
    markdownChunks(pythonKnowledge).length === 4 &&
      markdownChunks(pythonKnowledge).filter((chunk) => chunk.kind === "direction")
        .length === 2 &&
      markdownChunks(pythonKnowledge).filter((chunk) => chunk.kind === "shared")
        .length === 2
  );

  record(
    "知识库内容针对不同岗位返回不同方向资料",
    webKnowledge.chunks.some((chunk) => chunk.source === "Web前端知识库") &&
      pythonKnowledge.chunks.some(
        (chunk) => chunk.source === "Python算法知识库"
      ) &&
      webKnowledge.chunks.some((chunk) => chunk.source === "共享行为面知识库")
  );

  const allBankChunks = loadQuestionBankChunks();
  const bankCounts = Object.fromEntries(
    ["frontend", "python", "brainteaser"].map((bank) => [
      bank,
      allBankChunks.filter((chunk) => chunk.bank === bank).length,
    ])
  );

  record(
    "三份题库共 593 题全部进入本地 RAG 知识库",
    allBankChunks.length === 593 &&
      bankCounts.frontend === 208 &&
      bankCounts.python === 110 &&
      bankCounts.brainteaser === 275 &&
      allBankChunks.every(
        (chunk) =>
          chunk.kind === "question-bank" &&
          chunk.title &&
          chunk.content.includes("参考答案要点")
      ),
    `total=${allBankChunks.length} counts=${JSON.stringify(bankCounts)}`
  );

  record(
    "RAG 题干不含 Markdown 加星号等格式标记，答案保留代码符号",
    allBankChunks.every((chunk) => !/[*`]/.test(chunk.title)) &&
      cleanQuestionText("Python 的 \\*\\*init\\*\\* 和 \\*\\*new\\*\\* 方法有什么区别？") ===
        "Python 的 init 和 new 方法有什么区别？" &&
      allBankChunks.some((chunk) =>
        chunk.content.includes("def wrapper(*args, **kwargs)")
      )
  );

  const frontendQuestionContext = await getKnowledgeBasePromptContext({
    position: "Web前端工程师",
    messages: [{ role: "user", content: "TCP 三次握手和四次挥手的过程" }],
  });
  const brainQuestionContext = await getKnowledgeBasePromptContext({
    position: "Web前端工程师",
    brainTeaser: true,
    messages: [
      {
        role: "user",
        content: "如果明天公司宣布全面转向 Agent 架构，你第一周会做什么？",
      },
    ],
  });

  record(
    "RAG 按当前对话检索岗位题库，开启脑洞题后才注入共享脑洞题库",
    questionBankChunks(frontendQuestionContext).some(
      (chunk) => chunk.bank === "frontend"
    ) &&
      questionBankChunks(frontendQuestionContext).every(
        (chunk) => chunk.bank === "frontend"
      ) &&
      questionBankChunks(brainQuestionContext).some(
        (chunk) => chunk.bank === "brainteaser"
      ) &&
      questionBankChunks(webKnowledge).length <= 3,
    `web=${questionBankChunks(webKnowledge).length} frontendTopic=${questionBankChunks(frontendQuestionContext).length} brainTopic=${questionBankChunks(brainQuestionContext).length}`
  );

  const kbPrompt = buildKnowledgeBasePrompt(pythonKnowledge, {
    mode: "interview",
  }).join("\n");
  const brainKbPrompt = buildKnowledgeBasePrompt(brainQuestionContext, {
    mode: "interview",
  }).join("\n");

  record(
    "知识库提示词包含模式说明和检索到的内容",
    kbPrompt.includes("本地知识库") &&
      kbPrompt.includes("Python算法知识库") &&
      kbPrompt.includes("Python 面试题库") &&
      !kbPrompt.includes("脑洞题库") &&
      brainKbPrompt.includes("脑洞题库") &&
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
