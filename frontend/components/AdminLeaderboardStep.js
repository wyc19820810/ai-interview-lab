"use client";

import { useEffect, useState } from "react";
import {
  createAdminLeaderboardEntry,
  deleteAdminLeaderboardEntry,
  fetchAdminLeaderboard,
  fetchAdminUsers,
  updateAdminLeaderboardEntry,
} from "../lib/admin-api";

const MEDAL = ["🥇", "🥈", "🥉"];
const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20 disabled:cursor-not-allowed disabled:bg-gray-100";
const primaryButtonClass =
  "rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50";

function pad(value) {
  return String(value).padStart(2, "0");
}

function toDateTimeLocal(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || "-";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreTone(score) {
  if (score >= 80) return "bg-green-100 text-green-700";
  if (score >= 60) return "bg-amber-100 text-amber-700";
  return "bg-red-100 text-red-700";
}

function emptyEditor() {
  return {
    mode: "create",
    id: null,
    userId: "",
    position: "",
    totalScore: "",
    recordedAt: toDateTimeLocal(new Date()),
  };
}

export default function AdminLeaderboardStep() {
  const [entries, setEntries] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    Promise.all([fetchAdminLeaderboard(), fetchAdminUsers()])
      .then(([nextEntries, nextUsers]) => {
        if (!active) return;
        setEntries(nextEntries);
        setUsers(nextUsers);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "读取排行榜失败，请稍后再试。");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const ordinaryUsers = users.filter((user) => user.role !== "admin");
  const linkedCount = entries.filter((entry) => entry.userId).length;
  const topScore =
    entries.length > 0
      ? Math.max(...entries.map((entry) => Number(entry.totalScore) || 0))
      : null;

  function clearMessages() {
    setNotice("");
    setActionError("");
  }

  function openCreate() {
    setEditor(emptyEditor());
    setFormError("");
    clearMessages();
  }

  function openEdit(entry) {
    setEditor({
      mode: "edit",
      id: entry.id,
      userId: String(entry.userId),
      position: entry.position || "",
      totalScore: String(entry.totalScore ?? ""),
      recordedAt: toDateTimeLocal(entry.date),
    });
    setFormError("");
    clearMessages();
  }

  function updateField(field, value) {
    setEditor((current) => (current ? { ...current, [field]: value } : current));
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!editor || saving) return;
    if (!editor.userId) {
      setFormError("请选择要上榜的用户。");
      return;
    }
    if (!editor.position.trim()) {
      setFormError("请填写面试岗位。");
      return;
    }
    const score = Number(editor.totalScore);
    if (editor.totalScore === "" || !Number.isFinite(score) || score < 0 || score > 100) {
      setFormError("请输入 0–100 之间的综合得分。");
      return;
    }
    const recordedDate = new Date(editor.recordedAt);
    if (!editor.recordedAt || Number.isNaN(recordedDate.getTime())) {
      setFormError("请选择有效的成绩时间。");
      return;
    }

    const payload = {
      userId: Number(editor.userId),
      position: editor.position.trim(),
      totalScore: score,
      recordedAt: recordedDate.toISOString(),
    };
    setSaving(true);
    setFormError("");
    clearMessages();
    try {
      if (editor.mode === "edit") {
        await updateAdminLeaderboardEntry(editor.id, payload);
        setNotice("榜单成绩已更新，名次已按照最新分数重新排序。");
      } else {
        await createAdminLeaderboardEntry(payload);
        setNotice("已将该用户的成绩插入排行榜，名次已实时重算。");
      }
      setEditor(null);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setFormError(requestError.message || "保存榜单成绩失败，请稍后再试。");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setActionError("");
    setNotice("");
    try {
      await deleteAdminLeaderboardEntry(deleteTarget.id);
      setDeleteTarget(null);
      if (editor?.mode === "edit" && editor.id === deleteTarget.id) {
        setEditor(null);
      }
      setNotice(`已删除「${deleteTarget.nickname}」的榜单展示成绩，后续名次自动前移。`);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setDeleteTarget(null);
      setActionError(requestError.message || "删除榜单成绩失败，请稍后再试。");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-6xl rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 sm:p-8">
        <p className="text-sm text-gray-500">管理中心 · 成果数据</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            排行榜管理
          </h1>
          <button
            type="button"
            onClick={openCreate}
            disabled={saving || deleting}
            className={primaryButtonClass}
          >
            ＋ 插入用户成绩
          </button>
        </div>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-gray-600">
          管理候选人端展示的排行榜条目。你可以为指定用户录入一次成绩、修改已有条目的分数、岗位和时间，或删除某条展示成绩。排名不由人工填写：系统始终按综合得分从高到低实时计算，同分时更早完成面试的记录在前。
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-gray-50 px-4 py-3 ring-1 ring-gray-100">
            <p className="text-xs text-gray-500">展示中的成绩</p>
            <p className="mt-1 text-xl font-bold text-gray-900">{entries.length} 条</p>
          </div>
          <div className="rounded-xl bg-gray-50 px-4 py-3 ring-1 ring-gray-100">
            <p className="text-xs text-gray-500">关联用户</p>
            <p className="mt-1 text-xl font-bold text-gray-900">{linkedCount} 人</p>
          </div>
          <div className="rounded-xl bg-gray-50 px-4 py-3 ring-1 ring-gray-100">
            <p className="text-xs text-gray-500">当前最高分</p>
            <p className="mt-1 text-xl font-bold text-gray-900">
              {topScore === null ? "—" : `${topScore} 分`}
            </p>
          </div>
        </div>

        {notice ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
          >
            {notice}
          </div>
        ) : null}
        {actionError ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600"
          >
            {actionError}
          </div>
        ) : null}

        {editor ? (
          <form
            onSubmit={handleSave}
            className="mt-5 rounded-2xl border border-gray-300 bg-gray-50 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-gray-900">
                {editor.mode === "edit" ? "编辑榜单成绩" : "插入一条榜单成绩"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditor(null);
                  setFormError("");
                }}
                disabled={saving}
                className="text-sm text-gray-500 hover:text-black disabled:opacity-50"
              >
                收起
              </button>
            </div>
            <p className="mt-1 text-xs leading-5 text-gray-500">
              所有已注册用户（含管理员）都可以被录入；每位用户只保留一条展示成绩。保存后会自动出现在排行榜并占据对应名次。
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="admin-score-user"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  上榜用户 <span className="text-red-500">*</span>
                </label>
                <select
                  id="admin-score-user"
                  value={editor.userId}
                  onChange={(event) => updateField("userId", event.target.value)}
                  disabled={saving}
                  className={inputClass}
                >
                  <option value="">请选择用户</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username}（#{user.id}
                      {user.role === "admin" ? " · 管理员" : ""}）
                    </option>
                  ))}
                </select>
                {ordinaryUsers.length === 0 && users.length > 0 ? (
                  <p className="mt-1 text-xs text-gray-500">
                    当前除管理员外暂无普通用户，可先在候选人端注册账号。
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="admin-score-position"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  面试岗位 <span className="text-red-500">*</span>
                </label>
                <input
                  id="admin-score-position"
                  type="text"
                  list="admin-score-position-options"
                  maxLength={100}
                  value={editor.position}
                  onChange={(event) => updateField("position", event.target.value)}
                  disabled={saving}
                  placeholder="例如：Web前端工程师"
                  className={inputClass}
                />
                <datalist id="admin-score-position-options">
                  {Array.from(
                    new Set([
                      ...entries.map((entry) => entry.position).filter(Boolean),
                      ...users
                        .map((user) => user.leaderboard?.position)
                        .filter(Boolean),
                    ])
                  ).map((position) => (
                    <option key={position} value={position} />
                  ))}
                </datalist>
              </div>
              <div>
                <label
                  htmlFor="admin-score-value"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  综合得分（0–100，最多一位小数） <span className="text-red-500">*</span>
                </label>
                <input
                  id="admin-score-value"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="0.1"
                  value={editor.totalScore}
                  onChange={(event) => updateField("totalScore", event.target.value)}
                  disabled={saving}
                  placeholder="例如：88.5"
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="admin-score-date"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  成绩时间 <span className="text-red-500">*</span>
                </label>
                <input
                  id="admin-score-date"
                  type="datetime-local"
                  value={editor.recordedAt}
                  onChange={(event) => updateField("recordedAt", event.target.value)}
                  disabled={saving}
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-gray-500">
                  同分时，成绩时间更早的记录排名更靠前。
                </p>
              </div>
            </div>

            {formError ? (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600"
              >
                {formError}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={saving} className={primaryButtonClass}>
                {saving
                  ? "正在保存…"
                  : editor.mode === "edit"
                    ? "保存修改"
                    : "插入排行榜"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditor(null);
                  setFormError("");
                }}
                disabled={saving}
                className={secondaryButtonClass}
              >
                取消
              </button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <div className="mt-6 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-16 text-center text-sm text-gray-500">
            正在读取排行榜…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-xl border border-dashed border-red-200 bg-red-50/50 px-4 py-12 text-center">
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
            >
              重新加载
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-12 text-center">
            <p className="text-sm text-gray-500">
              当前还没有榜单成绩，点击「插入用户成绩」即可为指定用户添加一条记录。
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full min-w-[58rem] text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-medium">排名</th>
                  <th className="px-4 py-3 font-medium">用户</th>
                  <th className="px-4 py-3 font-medium">面试岗位</th>
                  <th className="px-4 py-3 text-right font-medium">综合得分</th>
                  <th className="px-4 py-3 font-medium">日期</th>
                  <th className="px-4 py-3 font-medium">来源</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {entries.map((entry, index) => (
                  <tr
                    key={entry.id ?? `${entry.rank}-${entry.userId}`}
                    className={index % 2 === 1 ? "bg-gray-50/60" : ""}
                  >
                    <td className="px-4 py-3">
                      {index < 3 ? (
                        <span className="text-lg" aria-label={`第 ${entry.rank} 名`}>
                          {MEDAL[index]}
                        </span>
                      ) : (
                        <span className="font-medium text-gray-500">#{entry.rank}</span>
                      )}
                      {index < 3 ? (
                        <span className="ml-1 text-xs text-gray-400">#{entry.rank}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">
                        {entry.nickname || "候选人"}
                        {entry.isCurrentUser ? (
                          <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                            当前账号
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-400">用户编号 #{entry.userId}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{entry.position || "-"}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-block min-w-[3.5rem] rounded-full px-2.5 py-0.5 text-sm font-semibold ${scoreTone(
                          Number(entry.totalScore) || 0
                        )}`}
                      >
                        {entry.totalScore ?? "-"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {entry.date ? formatDate(entry.date) : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
                          entry.source === "admin"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {entry.source === "admin" ? "管理员录入" : "面试成绩"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(entry)}
                          disabled={saving || deleting}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-black hover:text-black disabled:opacity-50"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(entry);
                            setActionError("");
                            setNotice("");
                          }}
                          disabled={saving || deleting}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs leading-5 text-gray-400">
          说明：排行榜每个用户只展示一条成绩。管理员修改一条由面试产生的记录后，该记录转为「管理员录入」，之后的面试成绩不会自动覆盖；其他由面试产生、尚未修改的记录仍可在用户刷新最佳成绩时更新。
        </p>
      </div>

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-score-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="delete-score-title" className="text-lg font-bold text-gray-900">
              删除这条榜单成绩？
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              将移除「{deleteTarget.nickname}」当前展示在排行榜上的成绩，后续名次会自动前移。此操作不会删除该用户账号，也不会删除其历史面试记录。
            </p>
            <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
              <p>
                第 {deleteTarget.rank} 名 · {deleteTarget.position || "未记录岗位"}
              </p>
              <p className="mt-1 font-semibold">{deleteTarget.totalScore} 分</p>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className={secondaryButtonClass}
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "正在删除…" : "确认删除"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
