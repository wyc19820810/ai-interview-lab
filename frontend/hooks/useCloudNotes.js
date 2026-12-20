"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteCloudNote,
  fetchCloudNotes,
  saveCloudNote,
} from "../lib/notes-api";
import {
  clearStoredNotesAfterMigration,
  createBlankNote,
  loadStoredNotesForMigration,
} from "../lib/memo-store";

const SAVE_DEBOUNCE_MS = 650;
const CREATE_SAVE_DELAY_MS = 250;

function getNoteId(note) {
  return note?.id || "";
}

/**
 * 云端笔记：登录后从数据库加载，编辑时自动保存，创建新笔记时迁移旧浏览器数据。
 * 本地存储只作为旧版本数据的迁移来源，不再作为笔记的持久化位置。
 */
export function useCloudNotes(enabled, reloadKey = 0, accountKey = "session") {
  const [notes, setNotesState] = useState([]);
  const [activeNoteId, setActiveNoteIdState] = useState(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");

  const notesRef = useRef([]);
  const activeNoteIdRef = useRef(null);
  const syncGenerationRef = useRef(0);
  const baselineRef = useRef(new Map());
  const dirtyIdsRef = useRef(new Set());
  const failedIdsRef = useRef(new Set());
  const timersRef = useRef(new Map());
  const chainsRef = useRef(new Map());
  const activeRequestsRef = useRef(0);
  const lastSaveErrorRef = useRef("");

  function commitNotes(nextNotes) {
    notesRef.current = nextNotes;
    setNotesState(nextNotes);
  }

  function selectNote(id) {
    activeNoteIdRef.current = id || null;
    setActiveNoteIdState(id || null);
  }

  function updateSavingState() {
    setSaving(
      activeRequestsRef.current > 0 || timersRef.current.size > 0
    );
  }

  function refreshSaveError() {
    setSaveError(
      failedIdsRef.current.size > 0
        ? lastSaveErrorRef.current || "笔记保存到云端失败，请检查网络后重试。"
        : ""
    );
  }

  function enqueueNoteOperation(id, operation) {
    const previous = chainsRef.current.get(id) || Promise.resolve();
    const next = previous.catch(() => {}).then(operation);
    chainsRef.current.set(id, next);

    const cleanup = () => {
      if (chainsRef.current.get(id) === next) {
        chainsRef.current.delete(id);
      }
    };
    next.then(cleanup, cleanup);
    return next;
  }

  function flushSave(id) {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }

    const note = notesRef.current.find((item) => item.id === id);
    if (!note) {
      dirtyIdsRef.current.delete(id);
      updateSavingState();
      return;
    }

    const generation = syncGenerationRef.current;

    enqueueNoteOperation(id, async () => {
      if (generation !== syncGenerationRef.current) {
        return;
      }

      activeRequestsRef.current += 1;
      setSaving(true);

      try {
        const saved = await saveCloudNote(note);
        if (generation !== syncGenerationRef.current) {
          return;
        }

        const savedAt = Number(saved.updatedAt) || note.updatedAt || 0;
        baselineRef.current.set(id, savedAt);
        failedIdsRef.current.delete(id);
        if (failedIdsRef.current.size === 0) {
          lastSaveErrorRef.current = "";
        }

        const current = notesRef.current.find((item) => item.id === id);
        if (current && current.updatedAt === savedAt) {
          dirtyIdsRef.current.delete(id);
        }
        refreshSaveError();
      } catch (error) {
        if (generation !== syncGenerationRef.current) {
          return;
        }

        failedIdsRef.current.add(id);
        lastSaveErrorRef.current =
          error?.message || "笔记保存到云端失败，请检查网络后重试。";
        refreshSaveError();
      } finally {
        if (generation === syncGenerationRef.current) {
          activeRequestsRef.current = Math.max(
            0,
            activeRequestsRef.current - 1
          );
          updateSavingState();
        }
      }
    });
  }

  function scheduleSave(id, delay = SAVE_DEBOUNCE_MS) {
    dirtyIdsRef.current.add(id);
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => flushSave(id), delay);
    timersRef.current.set(id, timer);
    setSaving(true);
  }

  function createNote(fields = {}) {
    const base = createBlankNote();
    const now = base.createdAt;
    const note = {
      ...base,
      ...fields,
      id: fields.id || base.id,
      title: typeof fields.title === "string" ? fields.title : "",
      content: typeof fields.content === "string" ? fields.content : "",
      createdAt: Number(fields.createdAt) || now,
      updatedAt: Number(fields.updatedAt) || now,
    };

    commitNotes([note, ...notesRef.current]);
    selectNote(note.id);
    scheduleSave(
      note.id,
      getNoteId(fields) ? SAVE_DEBOUNCE_MS : CREATE_SAVE_DELAY_MS
    );
    return note;
  }

  function updateNote(id, patch) {
    const index = notesRef.current.findIndex((item) => item.id === id);
    if (index < 0) {
      return null;
    }

    const current = notesRef.current[index];
    const updatedAt = Math.max(
      (Number(current.updatedAt) || 0) + 1,
      Date.now()
    );
    const updated = {
      ...current,
      ...patch,
      id: current.id,
      updatedAt,
    };
    const next = [...notesRef.current];
    next[index] = updated;
    commitNotes(next);
    failedIdsRef.current.delete(id);
    refreshSaveError();
    scheduleSave(id);
    return updated;
  }

  function deleteNote(id) {
    const index = notesRef.current.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }

    const removed = notesRef.current[index];
    const wasActive = activeNoteIdRef.current === id;
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    dirtyIdsRef.current.delete(id);

    const remaining = notesRef.current.filter((item) => item.id !== id);
    commitNotes(remaining);
    if (wasActive) {
      const nextActive =
        remaining[Math.min(index, remaining.length - 1)] || null;
      selectNote(nextActive?.id || null);
    }
    updateSavingState();

    const generation = syncGenerationRef.current;

    enqueueNoteOperation(id, async () => {
      if (generation !== syncGenerationRef.current) {
        return;
      }

      activeRequestsRef.current += 1;
      setSaving(true);

      try {
        await deleteCloudNote(id);
        if (generation !== syncGenerationRef.current) {
          return;
        }

        baselineRef.current.delete(id);
        failedIdsRef.current.delete(id);
        if (failedIdsRef.current.size === 0) {
          lastSaveErrorRef.current = "";
        }
        refreshSaveError();
      } catch (error) {
        if (generation !== syncGenerationRef.current) {
          return;
        }

        if (error?.status === 404) {
          baselineRef.current.delete(id);
          failedIdsRef.current.delete(id);
          refreshSaveError();
        } else {
          // 删除没有成功时把笔记放回列表，避免界面与云端状态不一致。
          if (!notesRef.current.some((item) => item.id === id)) {
            commitNotes([removed, ...notesRef.current]);
          }
          failedIdsRef.current.add(id);
          lastSaveErrorRef.current =
            error?.message || "删除云端笔记失败，请检查网络后重试。";
          refreshSaveError();
          if (wasActive && !activeNoteIdRef.current) {
            selectNote(id);
          }
        }
      } finally {
        if (generation === syncGenerationRef.current) {
          activeRequestsRef.current = Math.max(
            0,
            activeRequestsRef.current - 1
          );
          updateSavingState();
        }
      }
    });
  }

  function retrySave() {
    const ids = new Set([
      ...dirtyIdsRef.current,
      ...failedIdsRef.current,
    ]);
    for (const id of ids) {
      flushSave(id);
    }
    updateSavingState();
  }

  async function flushPendingSaves() {
    const ids = Array.from(timersRef.current.keys());
    for (const id of ids) {
      flushSave(id);
    }
    updateSavingState();
    await Promise.allSettled(Array.from(chainsRef.current.values()));
  }

  function hasUnsavedChanges() {
    return dirtyIdsRef.current.size > 0 || failedIdsRef.current.size > 0;
  }

  useEffect(() => {
    const generation = syncGenerationRef.current + 1;
    syncGenerationRef.current = generation;

    for (const timer of timersRef.current.values()) {
      clearTimeout(timer);
    }
    timersRef.current.clear();
    chainsRef.current.clear();
    activeRequestsRef.current = 0;
    baselineRef.current.clear();
    dirtyIdsRef.current.clear();
    failedIdsRef.current.clear();
    lastSaveErrorRef.current = "";

    commitNotes([]);
    selectNote(null);
    setReady(false);
    setSaving(false);
    setLoadError("");
    setSaveError("");

    if (!enabled) {
      return undefined;
    }

    let cancelled = false;
    const isCurrent = () =>
      !cancelled && generation === syncGenerationRef.current;

    async function loadNotes() {
      try {
        const cloudNotes = await fetchCloudNotes();
        if (!isCurrent()) {
          return;
        }

        const localStore = loadStoredNotesForMigration();
        const preferredActiveId = localStore.activeId || null;

        if (localStore.hasStored) {
          const knownIds = new Set(cloudNotes.map((note) => note.id));

          for (const localNote of localStore.notes) {
            if (knownIds.has(localNote.id)) {
              continue;
            }

            const saved = await saveCloudNote(localNote);
            if (!isCurrent()) {
              return;
            }
            cloudNotes.push(saved);
            knownIds.add(saved.id);
          }

          if (!isCurrent()) {
            return;
          }
          clearStoredNotesAfterMigration();
        }

        const sorted = [...cloudNotes].sort(
          (left, right) =>
            (Number(right.updatedAt) || 0) - (Number(left.updatedAt) || 0)
        );
        baselineRef.current = new Map(
          sorted.map((note) => [note.id, Number(note.updatedAt) || 0])
        );
        dirtyIdsRef.current.clear();
        failedIdsRef.current.clear();
        commitNotes(sorted);

        const activeId =
          preferredActiveId &&
          sorted.some((note) => note.id === preferredActiveId)
            ? preferredActiveId
            : sorted[0]?.id || null;
        selectNote(activeId);
        setReady(true);
      } catch (error) {
        if (!isCurrent()) {
          return;
        }

        setLoadError(
          error?.message || "读取云端笔记失败，请检查网络后重试。"
        );
        setReady(false);
      }
    }

    loadNotes();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reloadKey, accountKey]);

  return {
    notes,
    activeNoteId,
    ready,
    saving,
    loadError,
    saveError,
    selectNote,
    createNote,
    updateNote,
    deleteNote,
    retrySave,
    flushPendingSaves,
    hasUnsavedChanges,
  };
}
