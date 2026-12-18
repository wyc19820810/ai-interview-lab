import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  getQuestionTypeForCategory,
  normalizePosition,
  POSITION_VALUES,
  REFERENCE_BANK_TYPE_OPTIONS,
} from "../../shared/interview-config";
import {
  QUESTION_BANKS,
  getQuestionBankNameForPosition,
} from "../lib/question-bank";
import { noStoreJson } from "../lib/interview-records";

export async function GET(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const position = normalizePosition(searchParams.get("position") || "");
  const typeKey = searchParams.get("type") || "technical";

  if (!POSITION_VALUES.includes(position)) {
    return noStoreJson({ error: "请选择有效的题库方向。" }, { status: 400 });
  }

  const type = REFERENCE_BANK_TYPE_OPTIONS.find(
    (option) => option.key === typeKey
  );

  if (!type) {
    return noStoreJson({ error: "请选择有效的题目类型。" }, { status: 400 });
  }

  const directionBank = getQuestionBankNameForPosition(position);
  const bank =
    type.key === "brainteaser" ? QUESTION_BANKS.BRAIN_TEASER : directionBank;

  if (!bank) {
    return noStoreJson({ error: "未找到对应的方向题库。" }, { status: 400 });
  }

  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT id, bank, category, question, answer, scoring, difficulty
         FROM question_bank
        WHERE bank = ?
        ORDER BY source_order ASC, id ASC`,
      [bank]
    );

    const questions = rows
      .filter(
        (row) =>
          type.key === "brainteaser" ||
          getQuestionTypeForCategory(row.category)?.key === type.key
      )
      .map((row) => ({
        id: Number(row.id),
        category: row.category || "",
        question: row.question,
        answer: row.answer || "",
        scoring: row.scoring || "",
        difficulty: row.difficulty || "",
      }));

    return noStoreJson({
      position,
      type: {
        key: type.key,
        label: type.label,
        description: type.description || "",
      },
      bank,
      count: questions.length,
      questions,
    });
  } catch (error) {
    console.error("读取参考题库失败：", error);
    return noStoreJson(
      { error: "读取参考题库失败，请稍后再试。" },
      { status: 503 }
    );
  }
}
