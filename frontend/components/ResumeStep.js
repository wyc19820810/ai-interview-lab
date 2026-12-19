"use client";

import { useEffect, useState } from "react";
import {
  AI_GENERATED_RESUME_NAME,
  MAX_RESUME_FILE_SIZE,
  MAX_RESUME_SOURCE_LENGTH,
  MAX_RESUME_TEXT_LENGTH,
  RESUME_ACCEPT,
  RESUME_FILE_EXTENSIONS,
} from "../../shared/resume-config";
import {
  generateResumeText,
  getResume,
  saveResumeText,
  uploadResume,
} from "../lib/resume-api";

function getExtension(fileName) {
  const index = fileName.lastIndexOf(".");
  return index >= 0 ? fileName.slice(index).toLowerCase() : "";
}

function formatFileSize(bytes) {
  if (!bytes) {
    return "";
  }

  if (bytes < 1024 * 1024) {
    return `${Math.ceil(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ResumeStep({
  onUse,
  onSkip,
}) {
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editMode, setEditMode] = useState("upload");
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiSource, setAiSource] = useState("");
  const [aiPreview, setAiPreview] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const busy = uploading || saving || generating;

  useEffect(() => {
    let active = true;

    setLoading(true);
    setLoadError("");

    getResume()
      .then((current) => {
        if (!active) {
          return;
        }

        setResume(current);
        setText(current?.text || "");
        setEditing(!current);
      })
      .catch((requestError) => {
        if (active) {
          setLoadError(
            requestError.message || "读取简历失败，请稍后再试。"
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  function openEditor(mode = "upload") {
    setEditing(true);
    setEditMode(mode);
    setAiPreview("");
    setError("");
    setSuccess("");
  }

  function closeEditor() {
    if (!resume || busy) {
      return;
    }

    setEditing(false);
    setText(resume.text || "");
    setAiPreview("");
    setError("");
  }

  function switchEditMode(mode) {
    if (busy) {
      return;
    }

    setEditMode(mode);
    setError("");
    setSuccess("");
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || busy) {
      return;
    }

    if (!RESUME_FILE_EXTENSIONS.includes(getExtension(file.name))) {
      setError("仅支持 PDF、Word（.doc/.docx）或图片简历。");
      return;
    }

    if (file.size > MAX_RESUME_FILE_SIZE) {
      setError("简历文件不能超过 10MB。");
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const updated = await uploadResume(file);

      if (!updated) {
        throw new Error("服务端未返回解析后的简历，请重试。");
      }

      setResume(updated);
      setText(updated.text || "");
      setAiPreview("");
      setEditing(false);
      setSuccess("简历已上传并解析成功。");
    } catch (requestError) {
      setError(requestError.message || "上传简历失败，请稍后再试。");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveText(event) {
    event.preventDefault();

    if (busy) {
      return;
    }

    const value = text.trim();

    if (!value) {
      setError("请输入简历内容。");
      return;
    }

    if (value.length > MAX_RESUME_TEXT_LENGTH) {
      setError(`简历内容不能超过 ${MAX_RESUME_TEXT_LENGTH} 个字符。`);
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updated = await saveResumeText(value);

      if (!updated) {
        throw new Error("服务端未返回保存后的简历，请重试。");
      }

      setResume(updated);
      setText(updated.text || "");
      setEditing(false);
      setSuccess("简历内容已保存。");
    } catch (requestError) {
      setError(requestError.message || "保存简历失败，请稍后再试。");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateResume() {
    if (busy) {
      return;
    }

    const source = aiSource.trim();

    if (!source) {
      setError("请先填写你的自我描述或经历，再生成简历。");
      return;
    }

    if (source.length > MAX_RESUME_SOURCE_LENGTH) {
      setError(`自我描述不能超过 ${MAX_RESUME_SOURCE_LENGTH} 个字符。`);
      return;
    }

    setGenerating(true);
    setAiPreview("");
    setError("");
    setSuccess("");

    try {
      const generated = await generateResumeText(source);
      setAiPreview(generated);
      setSuccess("简历草稿已生成，请核对内容后保存。");
    } catch (requestError) {
      setError(requestError.message || "AI 生成简历失败，请稍后再试。");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveAiResume(event) {
    event.preventDefault();

    if (busy) {
      return;
    }

    const value = aiPreview.trim();

    if (!value) {
      setError("请先生成简历内容。");
      return;
    }

    if (value.length > MAX_RESUME_TEXT_LENGTH) {
      setError(`简历内容不能超过 ${MAX_RESUME_TEXT_LENGTH} 个字符。`);
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updated = await saveResumeText(value, "ai");

      if (!updated) {
        throw new Error("服务端未返回保存后的简历，请重试。");
      }

      setResume(updated);
      setText(updated.text || "");
      setAiPreview("");
      setEditing(false);
      setSuccess("AI 简历已保存。");
    } catch (requestError) {
      setError(requestError.message || "保存简历失败，请稍后再试。");
    } finally {
      setSaving(false);
    }
  }

  function handleUse() {
    if (!resume?.text || busy) {
      return;
    }

    setError("");
    onUse(resume);
  }

  function handleSkip() {
    if (busy) {
      return;
    }

    onSkip();
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-3xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div>
          <p className="text-sm text-gray-500">AI 模拟面试准备</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
            个人简历
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">
            上传图片、Word 或 PDF，手动录入，或让 AI 根据你的描述生成简历草稿。简历只用于让后续问题与建议更贴合你的经历，不会改变面试评分的依据。
          </p>
        </div>

        {loading ? (
          <div className="mt-8 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
            正在读取简历…
          </div>
        ) : (
          <>
            {loadError && (
              <div className="mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className="shrink-0 underline underline-offset-4 hover:text-red-700"
                >
                  重新读取
                </button>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-600"
              >
                {error}
              </p>
            )}

            {success && (
              <p
                role="status"
                className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
              >
                {success}
              </p>
            )}

            {resume && !editing && (
              <section className="mt-6 rounded-xl border border-gray-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      当前简历
                    </p>
                    <p className="mt-1 truncate text-sm text-gray-600">
                      {resume.originalName}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className="rounded-full bg-gray-100 px-2.5 py-1">
                      {resume.originalName === AI_GENERATED_RESUME_NAME
                        ? "AI 智能生成"
                        : resume.mimeType
                          ? "文件简历"
                          : "手动录入"}
                    </span>
                    {resume.fileSize ? (
                      <span>{formatFileSize(resume.fileSize)}</span>
                    ) : null}
                    <span>{resume.text.length} 字</span>
                  </div>
                </div>

                <pre className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-4 text-sm leading-6 text-gray-700">
                  {resume.text}
                </pre>
              </section>
            )}

            {editing && (
              <section className="mt-6 rounded-xl border border-gray-200 p-5">
                <div
                  role="tablist"
                  aria-label="简历录入方式"
                  className="flex flex-wrap gap-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editMode === "upload"}
                    onClick={() => switchEditMode("upload")}
                    disabled={busy}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      editMode === "upload"
                        ? "bg-black text-white"
                        : "bg-gray-100 text-gray-600 hover:text-black"
                    }`}
                  >
                    上传文件
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editMode === "manual"}
                    onClick={() => switchEditMode("manual")}
                    disabled={busy}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      editMode === "manual"
                        ? "bg-black text-white"
                        : "bg-gray-100 text-gray-600 hover:text-black"
                    }`}
                  >
                    手动录入
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editMode === "ai"}
                    onClick={() => switchEditMode("ai")}
                    disabled={busy}
                    className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      editMode === "ai"
                        ? "bg-black text-white"
                        : "bg-gray-100 text-gray-600 hover:text-black"
                    }`}
                  >
                    AI 智能生成
                  </button>
                </div>

                {editMode === "upload" ? (
                  <div className="mt-4">
                    <input
                      id="resume-file"
                      type="file"
                      accept={RESUME_ACCEPT}
                      onChange={handleFileChange}
                      disabled={busy}
                      className="sr-only"
                    />
                    <label
                      htmlFor="resume-file"
                      aria-disabled={busy}
                      className={`flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center transition hover:border-black ${
                        busy ? "cursor-not-allowed opacity-50" : ""
                      }`}
                    >
                      <span className="text-sm font-medium text-gray-900">
                        {uploading ? "正在解析简历…" : "选择文件并上传"}
                      </span>
                      <span className="mt-2 text-xs leading-5 text-gray-500">
                        支持 PDF、Word（DOC/DOCX）、PNG/JPG/WEBP/BMP，单个文件不超过 10MB
                      </span>
                    </label>
                    <p className="mt-3 text-xs leading-5 text-gray-500">
                      图片和扫描版 PDF 会使用文字识别（OCR），解析可能需要一点时间。上传成功后会替换当前简历。
                    </p>
                  </div>
                ) : editMode === "manual" ? (
                  <form onSubmit={handleSaveText} className="mt-4">
                    <label
                      htmlFor="resume-text"
                      className="block text-sm font-medium text-gray-700"
                    >
                      简历文字内容
                    </label>
                    <textarea
                      id="resume-text"
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      rows={12}
                      maxLength={MAX_RESUME_TEXT_LENGTH}
                      disabled={busy}
                      placeholder="例如：教育背景、项目经历、技术栈、实习经历、求职方向等。"
                      className="mt-2 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm leading-6 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20 disabled:opacity-50"
                    />
                    <div className="mt-1 text-right text-xs text-gray-400">
                      {text.length} / {MAX_RESUME_TEXT_LENGTH}
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !text.trim()}
                      className="mt-3 w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
                    >
                      {saving ? "正在保存…" : "保存简历内容"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4">
                    {!aiPreview ? (
                      <div>
                        <label
                          htmlFor="resume-ai-source"
                          className="block text-sm font-medium text-gray-700"
                        >
                          你的自我描述
                        </label>
                        <p className="mt-1 text-xs leading-5 text-gray-500">
                          像聊天一样写下你的教育背景、技能、项目、实习或工作经历，以及想应聘的岗位。信息越具体，生成的简历越贴近你的真实经历。
                        </p>
                        <textarea
                          id="resume-ai-source"
                          value={aiSource}
                          onChange={(event) => setAiSource(event.target.value)}
                          rows={9}
                          maxLength={MAX_RESUME_SOURCE_LENGTH}
                          disabled={busy}
                          placeholder="例如：我是……，毕业于……，熟悉……。做过……项目，主要负责……，取得了……成果。想应聘……岗位。"
                          className="mt-2 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm leading-6 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20 disabled:opacity-50"
                        />
                        <div className="mt-1 text-right text-xs text-gray-400">
                          {aiSource.length} / {MAX_RESUME_SOURCE_LENGTH}
                        </div>
                        <button
                          type="button"
                          onClick={handleGenerateResume}
                          disabled={busy || !aiSource.trim()}
                          aria-busy={generating}
                          className="mt-3 w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
                        >
                          {generating
                            ? "AI 正在整理简历，请稍候…"
                            : "AI 生成简历"}
                        </button>
                        <p className="mt-3 text-xs leading-5 text-gray-500">
                          AI 只会根据你填写的信息整理固定模板，不会把你没提到的经历写进去。生成后可以先核对和修改，再决定是否保存。
                        </p>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveAiResume}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <label
                            htmlFor="resume-ai-preview"
                            className="text-sm font-medium text-gray-700"
                          >
                            AI 简历草稿（可编辑）
                          </label>
                          <span className="text-xs text-gray-500">
                            保存前请核对信息的准确性
                          </span>
                        </div>
                        <textarea
                          id="resume-ai-preview"
                          value={aiPreview}
                          onChange={(event) => setAiPreview(event.target.value)}
                          rows={16}
                          maxLength={MAX_RESUME_TEXT_LENGTH}
                          disabled={busy}
                          className="mt-2 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm leading-6 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20 disabled:opacity-50"
                        />
                        <div className="mt-1 text-right text-xs text-gray-400">
                          {aiPreview.length} / {MAX_RESUME_TEXT_LENGTH}
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <button
                            type="submit"
                            disabled={busy || !aiPreview.trim()}
                            className="flex-1 rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
                          >
                            {saving ? "正在保存…" : "保存为我的简历"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (busy) {
                                return;
                              }

                              setAiPreview("");
                              setError("");
                              setSuccess("");
                            }}
                            disabled={busy}
                            className="rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            返回修改描述
                          </button>
                        </div>
                        <p className="mt-3 text-xs leading-5 text-gray-500">
                          保存后可在当前简历中查看并使用。返回修改描述会丢弃当前草稿，已填写的内容会保留。
                        </p>
                      </form>
                    )}
                  </div>
                )}

                {resume && (
                  <div className="mt-4 flex justify-center">
                    <button
                      type="button"
                      onClick={closeEditor}
                      disabled={busy}
                      className="text-sm text-gray-500 transition hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      取消修改
                    </button>
                  </div>
                )}
              </section>
            )}

            <div className="mt-6 flex flex-col gap-3">
              {resume && !editing && (
                <button
                  type="button"
                  onClick={handleUse}
                  disabled={busy || !resume.text}
                  className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
                >
                  使用这份简历继续
                </button>
              )}

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                {resume && !editing && (
                  <button
                    type="button"
                    onClick={() => openEditor("upload")}
                    disabled={busy}
                    className="text-sm font-medium text-gray-600 transition hover:text-black disabled:opacity-50"
                  >
                    修改简历
                  </button>
                )}

                {!loading && (
                  <button
                    type="button"
                    onClick={handleSkip}
                    disabled={busy}
                    className="text-sm text-gray-500 transition hover:text-black disabled:opacity-50"
                  >
                    跳过本轮，不使用简历
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
