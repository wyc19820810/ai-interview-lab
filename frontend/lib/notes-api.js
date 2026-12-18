import { requestJson } from "./api-client";

const NOTES_TIMEOUT_MS = 45_000;

export async function fetchCloudNotes() {
  const data = await requestJson("/api/notes", {
    cache: "no-store",
    timeoutMs: NOTES_TIMEOUT_MS,
    errorMessage: "读取云端笔记失败，请稍后再试。",
  });

  return Array.isArray(data?.notes) ? data.notes : [];
}

export async function saveCloudNote(note) {
  const data = await requestJson("/api/notes", {
    method: "POST",
    body: note,
    timeoutMs: NOTES_TIMEOUT_MS,
    errorMessage: "保存云端笔记失败，请稍后再试。",
  });

  if (!data?.note?.id) {
    throw new Error("服务端未返回有效的笔记，请重试。");
  }

  return data.note;
}

export async function deleteCloudNote(noteId) {
  return requestJson(`/api/notes/${encodeURIComponent(noteId)}`, {
    method: "DELETE",
    timeoutMs: NOTES_TIMEOUT_MS,
    errorMessage: "删除云端笔记失败，请稍后再试。",
  });
}
