import {
  NOTES_STORAGE_KEY,
  NOTES_V2_STORAGE_KEY,
} from "./storage-keys";

const STORE_VERSION = 1;

function createTimestamp(value, fallback) {
  const timestamp = Number(value);
  return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : fallback;
}

export function createNoteId(prefix = "note") {
  const randomId =
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  return `${prefix}-${randomId}`;
}

export function createBlankNote() {
  const now = Date.now();

  return {
    id: createNoteId("note"),
    title: "",
    content: "",
    createdAt: now,
    updatedAt: now,
  };
}

export function htmlToPlainText(value) {
  const html = String(value ?? "");

  if (!html) {
    return "";
  }

  return html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/?(p|div|li|h[1-6]|blockquote|tr|td|th)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function hasImageContent(value) {
  return /<img\b[^>]*>/i.test(String(value ?? ""));
}

function normalizeTitle(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateText(value, maxLength) {
  const chars = Array.from(String(value || "").trim());
  if (chars.length <= maxLength) {
    return chars.join("");
  }
  return `${chars.slice(0, maxLength).join("")}…`;
}

export function getNoteTitle(note) {
  const customTitle = normalizeTitle(note?.title);
  if (customTitle) {
    return truncateText(customTitle, 32);
  }

  const question = String(note?.question || "").trim();
  if (question) {
    return truncateText(question, 32);
  }

  const firstLine = htmlToPlainText(note?.content)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);

  if (firstLine) {
    return truncateText(firstLine, 32);
  }

  return hasImageContent(note?.content) ? "图片笔记" : "无标题笔记";
}

export function getNotePreview(note) {
  const question = String(note?.question || "").trim();
  const imageOnly = hasImageContent(note?.content);
  const lines = htmlToPlainText(note?.content)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (question) {
    const preview = lines.join(" ").trim();
    return preview && preview !== question
      ? truncateText(preview, 54)
      : imageOnly
        ? "包含图片，点击继续编辑"
        : "点击继续编辑";
  }

  const preview = lines.slice(1).join(" ").trim();
  if (preview) {
    return truncateText(`${imageOnly ? "[图片] " : ""}${preview}`, 54);
  }

  return imageOnly ? "包含图片，点击继续编辑" : "点击继续编辑";
}

export function getNoteQuestionHeading(note) {
  const question = String(note?.question || "").trim();

  if (!question) {
    return "";
  }

  return htmlToPlainText(note?.content).trim() === question ? "" : question;
}

export function noteHasContent(note) {
  return (
    htmlToPlainText(note?.content).length > 0 ||
    hasImageContent(note?.content)
  );
}

function normalizeNote(value, fallbackTime) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const createdAt = createTimestamp(value.createdAt, fallbackTime);
  const createdAtFallback = createdAt;
  const note = {
    id:
      typeof value.id === "string" && value.id.trim()
        ? value.id.trim()
        : createNoteId("note"),
    content: typeof value.content === "string" ? value.content : "",
    createdAt: createdAtFallback,
    updatedAt: createTimestamp(value.updatedAt, createdAtFallback),
  };

  const title = normalizeTitle(value.title);
  if (title) {
    note.title = title;
  }

  const question = String(value.question || "").trim();
  if (question) {
    note.question = question;
  }

  if (typeof value.interviewId === "string" && value.interviewId) {
    note.interviewId = value.interviewId;
  }

  if (Number.isInteger(value.messageIndex)) {
    note.messageIndex = value.messageIndex;
  }

  if (typeof value.position === "string" && value.position) {
    note.position = value.position;
  }

  if (typeof value.difficulty === "string" && value.difficulty) {
    note.difficulty = value.difficulty;
  }

  return note;
}

export function loadNotesStore() {
  const now = Date.now();

  if (typeof window === "undefined") {
    const blankNote = createBlankNote();
    return { notes: [blankNote], activeId: blankNote.id };
  }

  try {
    const rawStore = window.localStorage.getItem(NOTES_V2_STORAGE_KEY);

    if (rawStore) {
      const store = JSON.parse(rawStore);
      const seenIds = new Set();
      const notes = (Array.isArray(store?.notes) ? store.notes : [])
        .map((item) => normalizeNote(item, now))
        .filter(Boolean)
        .map((note) => {
          if (seenIds.has(note.id)) {
            note.id = createNoteId("note");
          }
          seenIds.add(note.id);
          return note;
        });

      if (notes.length > 0) {
        const activeId = notes.some((note) => note.id === store.activeId)
          ? store.activeId
          : notes[0].id;

        return { notes, activeId };
      }

      return { notes: [], activeId: null };
    }

    const legacyContent = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (legacyContent && legacyContent.trim()) {
      const legacyNote = {
        id: createNoteId("legacy"),
        content: legacyContent,
        createdAt: now,
        updatedAt: now,
      };

      return { notes: [legacyNote], activeId: legacyNote.id };
    }
  } catch (error) {
    // localStorage 不可用或旧数据损坏时，退回空白笔记
  }

  const blankNote = createBlankNote();
  return { notes: [blankNote], activeId: blankNote.id };
}

export function saveNotesStore(notes, activeId) {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(
      NOTES_V2_STORAGE_KEY,
      JSON.stringify({
        version: STORE_VERSION,
        activeId: activeId || null,
        notes: Array.isArray(notes) ? notes : [],
      })
    );
    return true;
  } catch (error) {
    // 存储空间不足或隐私模式不允许写入时静默失败
    return false;
  }
}

/**
 * 读取旧版本保存在浏览器里的笔记，供登录后一次性迁移到云端。
 * hasStored 为 false 时不要上传，避免把临时生成的空白笔记写入数据库。
 */
export function loadStoredNotesForMigration() {
  if (typeof window === "undefined") {
    return { hasStored: false, notes: [], activeId: null };
  }

  try {
    const rawStore = window.localStorage.getItem(NOTES_V2_STORAGE_KEY);
    const legacyContent = window.localStorage.getItem(NOTES_STORAGE_KEY);
    const hasStored = Boolean(rawStore) || Boolean(legacyContent?.trim());

    if (!hasStored) {
      return { hasStored: false, notes: [], activeId: null };
    }

    const store = loadNotesStore();
    return { hasStored: true, notes: store.notes, activeId: store.activeId };
  } catch (error) {
    return { hasStored: false, notes: [], activeId: null };
  }
}

export function clearStoredNotesAfterMigration() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(NOTES_V2_STORAGE_KEY);
    window.localStorage.removeItem(NOTES_STORAGE_KEY);
  } catch (error) {
    // 本地存储不可用时不影响已经上传到云端的笔记
  }
}
