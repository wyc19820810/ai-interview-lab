import { requireAdmin } from "../../lib/auth";
import { getPool } from "../../lib/db";
import { getQuestionTypeForCategory } from "../../../shared/interview-config";
import { hashQuestionBankQuestion } from "../../lib/question-bank";
import { noStoreJson, parsePositiveInteger, serviceError } from "../../lib/interview-records";
import {
  isDuplicateQuestion,
  readJson,
  serializeQuestion,
  validateQuestionFields,
} from "./question-bank";

async function readId(context) {
  const params = await context?.params;
  return parsePositiveInteger(params?.id);
}

export async function PATCH(request, context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const id = await readId(context);
  if (!id) return noStoreJson({ error: "题目编号不正确。" }, { status: 400 });
  const body = await readJson(request);
  if (body.error) return noStoreJson({ error: body.error }, { status: 400 });
  const pool = getPool();
  let existing;

  try {
    const [rows] = await pool.execute(
      `SELECT id, bank, category, question, answer, scoring, difficulty,
              source_order, is_custom
         FROM question_bank WHERE id = ? LIMIT 1`,
      [id]
    );
    existing = rows[0];
  } catch (error) {
    return serviceError(error, "读取题目失败，请稍后再试。");
  }
  if (!existing) return noStoreJson({ error: "题目不存在或已被删除。" }, { status: 404 });

  const typeKey =
    existing.bank === "brainteaser"
      ? "brainteaser"
      : getQuestionTypeForCategory(existing.category)?.key;
  if (!typeKey) {
    return noStoreJson({ error: "该题的分类无效，暂时无法编辑。" }, { status: 400 });
  }
  const payload = body.payload;
  const merged = {
    question: Object.hasOwn(payload, "question") ? payload.question : existing.question,
    answer: Object.hasOwn(payload, "answer") ? payload.answer : existing.answer,
    scoring: Object.hasOwn(payload, "scoring") ? payload.scoring : existing.scoring || "",
    category: Object.hasOwn(payload, "category") ? payload.category : existing.category || "",
    difficulty: Object.hasOwn(payload, "difficulty") ? payload.difficulty : existing.difficulty || "",
  };
  const validation = validateQuestionFields(merged, {
    key: typeKey,
    categories:
      typeKey === "brainteaser"
        ? []
        : getQuestionTypeForCategory(existing.category)?.categories || [],
  });
  if (validation.error) {
    return noStoreJson({ error: validation.error }, { status: 400 });
  }
  const fields = validation.fields;

  try {
    await pool.execute(
      `UPDATE question_bank
          SET question = ?, question_hash = ?, answer = ?, scoring = ?,
              category = ?, difficulty = ?
        WHERE id = ?`,
      [
        fields.question,
        hashQuestionBankQuestion(fields.question),
        fields.answer,
        fields.scoring || null,
        fields.category || null,
        fields.difficulty || null,
        id,
      ]
    );
    const [rows] = await pool.execute(
      `SELECT id, bank, category, question, answer, scoring, difficulty,
              source_order, is_custom
         FROM question_bank WHERE id = ? LIMIT 1`,
      [id]
    );
    return noStoreJson({ question: serializeQuestion(rows[0]) });
  } catch (error) {
    if (isDuplicateQuestion(error)) {
      return noStoreJson(
        { error: "该题库中已存在相同题目，请修改题目后再试。" },
        { status: 409 }
      );
    }
    return serviceError(error, "修改题目失败，请稍后再试。");
  }
}

export async function DELETE(_request, context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const id = await readId(context);
  if (!id) return noStoreJson({ error: "题目编号不正确。" }, { status: 400 });

  try {
    const [result] = await getPool().execute(
      "DELETE FROM question_bank WHERE id = ?",
      [id]
    );
    if (result.affectedRows === 0) {
      return noStoreJson({ error: "题目不存在或已被删除。" }, { status: 404 });
    }
    return noStoreJson({ deleted: true, id });
  } catch (error) {
    return serviceError(error, "删除题目失败，请稍后再试。");
  }
}
