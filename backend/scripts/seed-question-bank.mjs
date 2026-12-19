import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";
import { normalizeFavoriteQuestion } from "../../shared/favorite-utils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "..", "data", "question-banks");
const BANK_FILES = ["frontend", "python", "brainteaser"];

function hashQuestion(question) {
  return createHash("sha256").update(question).digest("hex");
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function loadBank(bank) {
  const filePath = path.join(DATA_DIR, `${bank}.json`);

  if (!fs.existsSync(filePath)) {
    throw new Error(`缺少题库数据文件：${filePath}`);
  }

  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));

  if (
    !data ||
    data.bank !== bank ||
    !Array.isArray(data.questions) ||
    data.questions.length === 0
  ) {
    throw new Error(`题库数据格式不正确：${filePath}`);
  }

  if (
    Number.isInteger(data.questionCount) &&
    data.questionCount !== data.questions.length
  ) {
    throw new Error(
      `题库题目数量不一致：${filePath}（文件标记 ${data.questionCount}，实际 ${data.questions.length}）`
    );
  }

  const records = data.questions.map((item, index) => {
    const question = cleanText(item.question);
    const answer = cleanText(item.answer);
    const scoring = cleanText(item.scoring);
    const sourceOrder = Number(item.order);

    if (!question || !answer) {
      throw new Error(
        `题库数据不完整：${bank} 第 ${index + 1} 条缺少题目或答案。`
      );
    }

    if (!Number.isInteger(sourceOrder) || sourceOrder <= 0) {
      throw new Error(
        `题库数据顺序无效：${bank} 第 ${index + 1} 条 order=${item.order}`
      );
    }

    return {
      bank,
      questionHash: hashQuestion(normalizeFavoriteQuestion(question)),
      question,
      answer,
      scoring,
      sectionName: cleanText(item.section),
      category: cleanText(item.category),
      difficulty: cleanText(item.difficulty),
      sourceOrder,
      sourceNumber:
        Number.isInteger(item.sourceNumber) && item.sourceNumber >= 0
          ? item.sourceNumber
          : null,
      isExtra: item.isExtra ? 1 : 0,
    };
  });

  const seenHashes = new Set();

  for (const record of records) {
    if (seenHashes.has(record.questionHash)) {
      throw new Error(`题库数据存在重复题目：${bank}`);
    }

    seenHashes.add(record.questionHash);
  }

  return { records, label: data.label || bank };
}

async function main() {
  const loaded = BANK_FILES.map((bank) => loadBank(bank));
  const config = parseDatabaseUrl(process.env.DATABASE_URL);
  const connection = await mysql.createConnection({
    ...config,
    charset: "utf8mb4",
  });

  try {
    await connection.beginTransaction();

    try {
      for (const { records } of loaded) {
        const bank = records[0].bank;
        const currentHashes = records.map((record) => record.questionHash);
        const [existingRows] = await connection.execute(
          "SELECT id, question_hash, is_custom FROM question_bank WHERE bank = ?",
          [bank]
        );
        const currentSet = new Set(currentHashes);
        const staleIds = existingRows
          // 管理后台新增的题目不在种子 JSON 中，重新导入时不可误删。
          .filter((row) => !row.is_custom && !currentSet.has(row.question_hash))
          .map((row) => row.id);

        if (staleIds.length > 0) {
          await connection.query(
            "DELETE FROM question_bank WHERE id IN (?)",
            [staleIds]
          );
        }

        for (const record of records) {
          await connection.execute(
            `INSERT INTO question_bank
               (bank, question_hash, question, answer, scoring, section_name,
                category, difficulty, source_order, source_number, is_extra)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               question = VALUES(question),
               answer = VALUES(answer),
               scoring = VALUES(scoring),
               section_name = VALUES(section_name),
               category = VALUES(category),
               difficulty = VALUES(difficulty),
               source_order = VALUES(source_order),
               source_number = VALUES(source_number),
               is_extra = VALUES(is_extra)`,
            [
              record.bank,
              record.questionHash,
              record.question,
              record.answer,
              record.scoring || null,
              record.sectionName || null,
              record.category || null,
              record.difficulty || null,
              record.sourceOrder,
              record.sourceNumber,
              record.isExtra,
            ]
          );
        }
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }

    const [counts] = await connection.query(
      `SELECT bank, COUNT(*) AS total
         FROM question_bank
        WHERE bank IN ('frontend', 'python', 'brainteaser')
        GROUP BY bank
        ORDER BY bank`
    );
    const countMap = Object.fromEntries(
      counts.map((row) => [row.bank, Number(row.total)])
    );

    console.log(
      `题库导入完成：前端 ${countMap.frontend || 0} 题，Python ${countMap.python || 0} 题，脑洞 ${countMap.brainteaser || 0} 题。`
    );
    console.log("前端/Python 按岗位隔离；脑洞题库由两个方向共用。");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  if (error?.code === "ER_NO_SUCH_TABLE") {
    console.error("题库表还不存在，请先运行 npm run db:init。");
  } else {
    console.error("导入题库失败：", error.message);
  }

  process.exitCode = 1;
});
