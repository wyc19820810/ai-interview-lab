import assert from "node:assert/strict";
import {
  buildKnowledgeBasePrompt,
  cleanQuestionText,
  getKnowledgeBasePromptContext,
  loadQuestionBankChunks,
} from "../lib/knowledge-base.js";

let passed = 0;

function check(name, assertion) {
  assertion();
  passed += 1;
  console.log(`✓ ${name}`);
}

const allChunks = loadQuestionBankChunks();
const counts = Object.fromEntries(
  ["frontend", "python", "brainteaser"].map((bank) => [
    bank,
    allChunks.filter((chunk) => chunk.bank === bank).length,
  ])
);

check("三份题库全部载入，共 593 道题", () => {
  assert.deepEqual(counts, { frontend: 208, python: 110, brainteaser: 275 });
  assert.equal(allChunks.length, 593);
  assert.ok(allChunks.every((chunk) => chunk.kind === "question-bank"));
});

check("所有题干均已移除 Markdown 星号、反引号与换行标签", () => {
  const dirtyTitles = allChunks
    .filter((chunk) => /[*`]|<br\s*\/?>/i.test(chunk.title))
    .map((chunk) => chunk.title);
  assert.deepEqual(dirtyTitles, []);
  assert.ok(allChunks.every((chunk) => !/[\r\n]/.test(chunk.title)));
});

check("题干清洗保留文字内容，并处理转义、强调和换行标签", () => {
  assert.equal(cleanQuestionText(" **什么是 `TCP`？** "), "什么是 TCP？");
  assert.equal(
    cleanQuestionText("第一行<br/>第二行\\*\\*重点\\*\\*"),
    "第一行 第二行重点"
  );
});

check("清洗题干时保留参考答案中的代码符号（*args / **kwargs）", () => {
  const kwargsChunk = allChunks.find(
    (chunk) =>
      chunk.bank === "python" && chunk.title.includes("函数参数 arg 和 kwargs")
  );
  assert.ok(kwargsChunk);
  assert.match(kwargsChunk.content, /\*args 和 \*\*kwargs/);
  assert.match(kwargsChunk.content, /def wrapper\(\*args, \*\*kwargs\)/);
});

check("岗位加载范围：前端 208 + 脑洞 275，Python 110 + 脑洞 275", () => {
  const frontendChunks = loadQuestionBankChunks("Web前端工程师");
  const pythonChunks = loadQuestionBankChunks("Python算法工程师");
  assert.equal(frontendChunks.length, 483);
  assert.equal(pythonChunks.length, 385);
  assert.ok(
    frontendChunks.every((chunk) =>
      ["frontend", "brainteaser"].includes(chunk.bank)
    )
  );
  assert.ok(
    pythonChunks.every((chunk) =>
      ["python", "brainteaser"].includes(chunk.bank)
    )
  );
});

{
  const context = await getKnowledgeBasePromptContext({
    position: "Python算法工程师",
    messages: [{ role: "user", content: "Python 装饰器和闭包有什么区别？" }],
  });
  const questionChunks = context.chunks.filter(
    (chunk) => chunk.kind === "question-bank"
  );

  check("Python 检索优先命中装饰器题，且仅使用 Python 题库非脑洞题", () => {
    assert.ok(questionChunks.length > 0 && questionChunks.length <= 3);
    assert.equal(questionChunks[0].bank, "python");
    assert.match(questionChunks[0].title, /装饰器/);
    assert.ok(questionChunks.some((chunk) => /闭包/.test(chunk.title)));
    assert.ok(questionChunks.every((chunk) => chunk.bank === "python"));
  });

  const promptMessages = buildKnowledgeBasePrompt(context, {
    mode: "interview",
  });
  check("面试提示词注入检索到的题库内容和来源", () => {
    assert.ok(promptMessages.length > 1);
    assert.match(promptMessages.join("\n"), /说明 Python3 中装饰器的用法/);
    assert.match(promptMessages.join("\n"), /参考答案要点/);
  });
}

{
  const question = "如果明天公司宣布全面转向 Agent 架构，你第一周会做什么？";
  const normal = await getKnowledgeBasePromptContext({
    position: "Web前端工程师",
    messages: [{ role: "user", content: question }],
    brainTeaser: false,
  });
  const brainTeaser = await getKnowledgeBasePromptContext({
    position: "Web前端工程师",
    messages: [{ role: "user", content: question }],
    brainTeaser: true,
  });
  const normalQuestions = normal.chunks.filter(
    (chunk) => chunk.kind === "question-bank"
  );
  const brainQuestions = brainTeaser.chunks.filter(
    (chunk) => chunk.kind === "question-bank"
  );

  check("普通模式不注入脑洞题库，只注入前端方向题库", () => {
    assert.ok(normalQuestions.length > 0);
    assert.ok(normalQuestions.every((chunk) => chunk.bank === "frontend"));
  });

  check("开启脑洞模式后检索到匹配的脑洞题，同时保留方向题", () => {
    assert.ok(
      brainQuestions.some(
        (chunk) =>
          chunk.bank === "brainteaser" && /Agent 架构/.test(chunk.title)
      )
    );
    assert.ok(brainQuestions.some((chunk) => chunk.bank === "frontend"));
    assert.ok(
      brainQuestions.filter((chunk) => chunk.bank === "brainteaser").length <= 1
    );
  });
}

console.log(`\nRAG 验证通过：${passed} 组检查全部成功。`);
