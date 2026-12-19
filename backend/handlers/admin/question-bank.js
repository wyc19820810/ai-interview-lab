import { requireAdmin } from "../../lib/auth";
import { getPool } from "../../lib/db";
import {
  getQuestionTypeForCategory,
  normalizePosition,
  POSITION_VALUES,
  REFERENCE_BANK_TYPE_OPTIONS,
} from "../../../shared/interview-config";
import {
  QUESTION_BANKS,
  getQuestionBankNameForPosition,
  hashQuestionBankQuestion,
} from "../../lib/question-bank";
import { noStoreJson, serviceError } from "../../lib/interview-records";

const MAX_LENGTHS = Object.freeze({
  question: 2000,
  answer: 30000,
  scoring: 12000,
  category: 60,
  difficulty: 20,
});
const DIFFICULTY_VALUES = Object.freeze(["", "基础", "进阶", "高级"]);

function serializeQuestion(row) {
  return {
    id: Number(row.id),
    bank: row.bank,
    category: row.category || "",
    question: row.question,
    answer: row.answer || "",
    scoring: row.scoring || "",
    difficulty: row.difficulty || "",
    sourceOrder: Number(row.source_order) || 0,
    isCustom: Boolean(Number(row.is_custom)),
  };
}

function resolveScope(positionValue, typeKey) {
  const position = normalizePosition(positionValue || "");
  if (!POSITION_VALUES.includes(position)) {
    return { error: "请选择有效的题库方向。" };
  }

  const type = REFERENCE_BANK_TYPE_OPTIONS.find(
    (option) => option.key === typeKey
  );
  if (!type) {
    return { error: "请选择有效的题目类型。" };
  }

  const bank =
    type.key === "brainteaser"
      ? QUESTION_BANKS.BRAIN_TEASER
      : getQuestionBankNameForPosition(position);
  if (!bank) {
    return { error: "未找到对应的方向题库。" };
  }

  return { position, type, bank };
}

function readText(value, maxLength, label, required) {
  if (value === undefined || value === null) {
    if (required) {
      return { error: `请填写${label}。` };
    }
    return { value: "" };
  }
  if (typeof value !== "string") {
    return { error: `${label}格式不正确。` };
  }
  const text = value.normalize("NFC").trim();
  if (required && !text) {
    return { error: `请填写${label}。` };
  }
  if (text.length > maxLength) {
    return { error: `${label}不能超过 ${maxLength} 个字符。` };
  }
  return { value: text };
}

function validateQuestionFields(payload, type) {
  const question = readText(
    payload.question,
    MAX_LENGTHS.question,
    "题目",
    true
  );
  if (question.error) return question;
  const answer = readText(payload.answer, MAX_LENGTHS.answer, "参考答案", true);
  if (answer.error) return answer;
  const scoring = readText(payload.scoring, MAX_LENGTHS.scoring, "评分要点", false);
  if (scoring.error) return scoring;
  const category = readText(
    payload.category,
    MAX_LENGTHS.category,
    "题目分类",
    type.key !== "brainteaser"
  );
  if (category.error) return category;
  const difficulty = readText(
    payload.difficulty,
    MAX_LENGTHS.difficulty,
    "难度",
    false
  );
  if (difficulty.error) return difficulty;

  if (type.key !== "brainteaser") {
    if (!type.categories.includes(category.value)) {
      return { error: "请选择当前题型下的有效分类。" };
    }
    if (!DIFFICULTY_VALUES.includes(difficulty.value)) {
      return { error: "难度只能为空或选择基础、进阶、高级。" };
    }
  }

  return {
    fields: {
      question: question.value,
      answer: answer.value,
      scoring: scoring.value,
      category: category.value,
      difficulty: difficulty.value,
    },
  };
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? { payload: body }
      : { error: "请求内容格式不正确。" };
  } catch {
    return { error: "请求内容格式不正确。" };
  }
}

function isDuplicateQuestion(error) {
  return error?.code === "ER_DUP_ENTRY";
}

export async function GET(request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const { searchParams } = new URL(request.url);
  const scope = resolveScope(
    searchParams.get("position") || "",
    searchParams.get("type") || "technical"
  );
  if (scope.error) {
    return noStoreJson({ error: scope.error }, { status: 400 });
  }

  try {
    const [rows] = await getPool().execute(
      `SELECT id, bank, category, question, answer, scoring, difficulty,
              source_order, is_custom
         FROM question_bank
        WHERE bank = ?
        ORDER BY source_order ASC, id ASC`,
      [scope.bank]
    );
    const questions = rows
      .filter(
        (row) =>
          scope.type.key === "brainteaser" ||
          getQuestionTypeForCategory(row.category)?.key === scope.type.key
      )
      .map(serializeQuestion);

    return noStoreJson({
      position: scope.position,
      type: {
        key: scope.type.key,
        label: scope.type.label,
        description: scope.type.description || "",
        categories: [...scope.type.categories],
      },
      bank: scope.bank,
      count: questions.length,
      questions,
    });
  } catch (error) {
    return serviceError(error, "读取参考题库失败，请稍后再试。");
  }
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const body = await readJson(request);
  if (body.error) {
    return noStoreJson({ error: body.error }, { status: 400 });
  }
  const payload = body.payload;
  const scope = resolveScope(payload.position, payload.type);
  if (scope.error) {
    return noStoreJson({ error: scope.error }, { status: 400 });
  }

  const validation = validateQuestionFields(payload, scope.type);
  if (validation.error) {
    return noStoreJson({ error: validation.error }, { status: 400 });
  }
  const fields = validation.fields;
  const questionHash = hashQuestionBankQuestion(fields.question);
  const pool = getPool();

  try {
    const [orderRows] = await pool.execute(
      `SELECT COALESCE(MAX(source_order), 0) + 1 AS next_order
         FROM question_bank
        WHERE bank = ?`,
      [scope.bank]
    );
    const sourceOrder = Number(orderRows[0]?.next_order) || 1;
    const [result] = await pool.execute(
      `INSERT INTO question_bank
         (bank, question_hash, question, answer, scoring, section_name,
          category, difficulty, source_order, source_number, is_extra,
          is_custom)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, 0, 1)`,
      [
        scope.bank,
        questionHash,
        fields.question,
        fields.answer,
        fields.scoring || null,
        fields.category || null,
        fields.difficulty || null,
        sourceOrder,
      ]
    );
    const [rows] = await pool.execute(
      `SELECT id, bank, category, question, answer, scoring, difficulty,
              source_order, is_custom
         FROM question_bank WHERE id = ? LIMIT 1`,
      [result.insertId]
    );
    return noStoreJson(
      { question: serializeQuestion(rows[0]) },
      { status: 201 }
    );
  } catch (error) {
    if (isDuplicateQuestion(error)) {
      return noStoreJson(
        { error: "该题库中已存在相同题目，请修改题目后再试。" },
        { status: 409 }
      );
    }
    return serviceError(error, "新增题目失败，请稍后再试。");
  }
}

export { readJson, readText, resolveScope, serializeQuestion, validateQuestionFields, isDuplicateQuestion };
