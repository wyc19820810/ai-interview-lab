import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import { parseResumeBuffer, ResumeParseError } from "../lib/parse-resume";
import {
  AI_GENERATED_RESUME_NAME,
  MAX_RESUME_FILE_SIZE,
  normalizeResumeContext,
  RESUME_FILE_EXTENSIONS,
} from "../../shared/resume-config";

const UPLOAD_DIR = path.join(process.cwd(), "backend", "uploads", "resumes");
const MAX_MULTIPART_OVERHEAD = 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(RESUME_FILE_EXTENSIONS);

function noStoreJson(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { ...init, headers });
}

function serviceError(error, message = "简历服务暂时不可用，请稍后再试。") {
  console.error("处理简历请求失败：", error);
  return noStoreJson({ error: message }, { status: 503 });
}

function serializeResume(row) {
  if (!row) {
    return null;
  }

  return {
    id: Number(row.id),
    originalName: row.original_name,
    mimeType: row.mime_type,
    fileSize: row.file_size === null ? null : Number(row.file_size),
    text: row.extracted_text || "",
    parseStatus: row.parse_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getCurrentResumeRow(userId, executor = getPool()) {
  const [rows] = await executor.execute(
    `SELECT id, original_name, storage_path, mime_type, file_size,
            extracted_text, parse_status, parse_error, is_current,
            created_at, updated_at
       FROM resumes
      WHERE user_id = ? AND is_current = 1
      ORDER BY id DESC
      LIMIT 1`,
    [userId]
  );

  return rows[0] || null;
}

function sanitizeOriginalName(name) {
  const raw = String(name || "resume").split(/[\\/]/).pop() || "resume";
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (cleaned || "resume").slice(0, 255);
}

function resolveStoredFile(storagePath) {
  if (!storagePath || typeof storagePath !== "string") {
    return null;
  }

  const uploadRoot = path.resolve(UPLOAD_DIR);
  const absolutePath = path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    storagePath
  );

  if (
    absolutePath !== uploadRoot &&
    !absolutePath.startsWith(`${uploadRoot}${path.sep}`)
  ) {
    return null;
  }

  return absolutePath;
}

async function removeStoredFile(storagePath) {
  const absolutePath = resolveStoredFile(storagePath);

  if (!absolutePath) {
    return;
  }

  try {
    await unlink(absolutePath);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      console.error("删除简历文件失败：", error);
    }
  }
}

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    const row = await getCurrentResumeRow(auth.user.id);
    return noStoreJson({ resume: serializeResume(row) });
  } catch (error) {
    return serviceError(error, "读取简历失败，请稍后再试。");
  }
}

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const contentLength = Number(request.headers.get("content-length") || 0);

  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_RESUME_FILE_SIZE + MAX_MULTIPART_OVERHEAD
  ) {
    return noStoreJson(
      { error: "简历文件不能超过 10MB。" },
      { status: 413 }
    );
  }

  let formData;

  try {
    formData = await request.formData();
  } catch (error) {
    return noStoreJson(
      { error: "上传内容格式不正确，请重新选择文件。" },
      { status: 400 }
    );
  }

  const file = formData.get("file");

  if (
    !file ||
    typeof file === "string" ||
    typeof file.arrayBuffer !== "function"
  ) {
    return noStoreJson({ error: "请选择要上传的简历文件。" }, { status: 400 });
  }

  if (!file.size) {
    return noStoreJson({ error: "简历文件不能为空。" }, { status: 400 });
  }

  if (file.size > MAX_RESUME_FILE_SIZE) {
    return noStoreJson({ error: "简历文件不能超过 10MB。" }, { status: 413 });
  }

  const originalName = sanitizeOriginalName(file.name);
  const extension = path.extname(originalName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return noStoreJson(
      { error: "仅支持 PDF、Word（.doc/.docx）或图片简历。" },
      { status: 415 }
    );
  }

  let buffer;

  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch (error) {
    return noStoreJson(
      { error: "读取上传文件失败，请重新选择文件。" },
      { status: 400 }
    );
  }

  if (!buffer.length) {
    return noStoreJson({ error: "简历文件不能为空。" }, { status: 400 });
  }

  let extractedText;

  try {
    extractedText = await parseResumeBuffer(buffer, extension);
  } catch (error) {
    if (error instanceof ResumeParseError) {
      return noStoreJson({ error: error.message }, { status: 422 });
    }

    return serviceError(error, "简历解析失败，请稍后再试。");
  }

  const storedName = `${randomUUID()}${extension}`;
  const storagePath = path.posix.join(
    "backend",
    "uploads",
    "resumes",
    storedName
  );
  const absolutePath = path.join(UPLOAD_DIR, storedName);

  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(absolutePath, buffer, { flag: "wx", mode: 0o600 });
  } catch (error) {
    return serviceError(error, "保存简历文件失败，请稍后再试。");
  }

  const pool = getPool();
  let connection;
  let oldStoragePaths = [];

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [oldRows] = await connection.execute(
      "SELECT storage_path FROM resumes WHERE user_id = ? FOR UPDATE",
      [auth.user.id]
    );
    oldStoragePaths = oldRows
      .map((row) => row.storage_path)
      .filter(Boolean);

    await connection.execute("DELETE FROM resumes WHERE user_id = ?", [
      auth.user.id,
    ]);
    await connection.execute(
      `INSERT INTO resumes
         (user_id, original_name, storage_path, mime_type, file_size,
          extracted_text, parse_status, parse_error, is_current)
       VALUES (?, ?, ?, ?, ?, ?, 'parsed', NULL, 1)`,
      [
        auth.user.id,
        originalName,
        storagePath,
        file.type ? String(file.type).slice(0, 100) : null,
        buffer.length,
        extractedText,
      ]
    );

    await connection.commit();
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        // 忽略回滚失败
      }
    }

    await removeStoredFile(storagePath);
    return serviceError(error, "保存简历失败，请稍后再试。");
  } finally {
    if (connection) {
      connection.release();
    }
  }

  await Promise.all(oldStoragePaths.map(removeStoredFile));

  try {
    const row = await getCurrentResumeRow(auth.user.id);
    return noStoreJson(
      { resume: serializeResume(row), message: "简历已上传并解析成功。" },
      { status: 201 }
    );
  } catch (error) {
    return serviceError(error, "简历已保存，但读取结果失败，请刷新重试。");
  }
}

export async function PUT(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return noStoreJson(
      { error: "请求内容格式不正确。" },
      { status: 400 }
    );
  }

  const normalized = normalizeResumeContext(body?.text);
  const isAiGenerated = body?.source === "ai";

  if (!normalized.ok) {
    return noStoreJson({ error: normalized.error }, { status: 400 });
  }

  if (!normalized.text) {
    return noStoreJson({ error: "请输入简历内容。" }, { status: 400 });
  }

  try {
    const row = await getCurrentResumeRow(auth.user.id);

    if (row) {
      if (isAiGenerated) {
        await getPool().execute(
          `UPDATE resumes
              SET original_name = ?, storage_path = '', mime_type = NULL,
                  file_size = NULL, extracted_text = ?, parse_status = 'parsed',
                  parse_error = NULL, is_current = 1
            WHERE id = ? AND user_id = ?`,
          [
            AI_GENERATED_RESUME_NAME,
            normalized.text,
            row.id,
            auth.user.id,
          ]
        );
      } else {
        await getPool().execute(
          `UPDATE resumes
              SET extracted_text = ?, parse_status = 'parsed',
                  parse_error = NULL, is_current = 1
            WHERE id = ? AND user_id = ?`,
          [normalized.text, row.id, auth.user.id]
        );
      }
    } else {
      await getPool().execute(
        `INSERT INTO resumes
           (user_id, original_name, storage_path, mime_type, file_size,
            extracted_text, parse_status, parse_error, is_current)
         VALUES (?, ?, ?, NULL, NULL, ?, 'parsed', NULL, 1)`,
        [
          auth.user.id,
          isAiGenerated ? AI_GENERATED_RESUME_NAME : "手动录入简历",
          "",
          normalized.text,
        ]
      );
    }

    if (isAiGenerated && row?.storage_path) {
      await removeStoredFile(row.storage_path);
    }

    const updated = await getCurrentResumeRow(auth.user.id);
    return noStoreJson({
      resume: serializeResume(updated),
      message: "简历内容已保存。",
    });
  } catch (error) {
    return serviceError(error, "保存简历失败，请稍后再试。");
  }
}

export async function DELETE() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const pool = getPool();
  let connection;
  let storagePaths = [];

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      "SELECT storage_path FROM resumes WHERE user_id = ? FOR UPDATE",
      [auth.user.id]
    );
    storagePaths = rows.map((row) => row.storage_path).filter(Boolean);

    await connection.execute("DELETE FROM resumes WHERE user_id = ?", [
      auth.user.id,
    ]);
    await connection.commit();
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        // 忽略回滚失败
      }
    }

    return serviceError(error, "删除简历失败，请稍后再试。");
  } finally {
    if (connection) {
      connection.release();
    }
  }

  await Promise.all(storagePaths.map(removeStoredFile));
  return noStoreJson({ ok: true, message: "简历已删除。" });
}
