"use client";

import {
  DIFFICULTY_OPTIONS,
  getPositionEvaluation,
  QUESTION_TYPE_OPTIONS,
  SCORE_DIMENSIONS,
} from "../../shared/interview-config";

function Toggle({ label, desc, checked, onChange }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3">
      <div>
        <p className="text-sm font-medium text-gray-900">{label}</p>
        <p className="mt-0.5 text-xs text-gray-500">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-black" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

export default function ConfigStep({
  position,
  difficulty,
  setDifficulty,
  stressMode,
  setStressMode,
  brainTeaser,
  setBrainTeaser,
  englishMode,
  setEnglishMode,
  onConfirm,
  onBack,
  entering,
  resumeName,
}) {
  const evaluation = getPositionEvaluation(position);
  const weightSummary = SCORE_DIMENSIONS.map(
    (dimension) =>
      `${dimension.label} ${Math.round(
        (evaluation.weights[dimension.key] ?? dimension.weight) * 100
      )}%`
  ).join(" · ");

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <p className="text-sm text-gray-500">已选择岗位</p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">{position}</h1>
        <div className="mt-4 rounded-xl bg-gray-50 px-4 py-3">
          <p className="text-xs font-medium text-gray-500">岗位评估重点</p>
          <p className="mt-1 text-sm leading-6 text-gray-700">
            {evaluation.focus}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUESTION_TYPE_OPTIONS.map((option) => (
              <span
                key={option.key}
                className="rounded-full bg-white px-2.5 py-1 text-xs text-gray-600 ring-1 ring-gray-200"
              >
                {option.label}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-gray-500">
            评估权重：{weightSummary}
          </p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3 text-sm">
          <span className="shrink-0 text-gray-600">面试简历</span>
          <span className="min-w-0 truncate font-medium text-gray-900">
            {resumeName || "本轮未使用简历"}
          </span>
        </div>

        <div className="mt-8 space-y-5">
          <div>
            <label htmlFor="difficulty" className="block text-sm font-medium text-gray-700">
              难度选择
            </label>
            <select
              id="difficulty"
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value)}
              className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20"
            >
              {DIFFICULTY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <Toggle
            label="开启压力面"
            desc="多面试官 / 暗黑模式 / 语气严厉挑剔"
            checked={stressMode}
            onChange={setStressMode}
          />

          <Toggle
            label="加入脑洞题"
            desc="穿插脑筋急转弯与开放性思维题"
            checked={brainTeaser}
            onChange={setBrainTeaser}
          />

          <Toggle
            label="全英文面试"
            desc="问题与回答使用英文；语音模式用英语提问和识别"
            checked={englishMode}
            onChange={setEnglishMode}
          />

          <button
            type="button"
            onClick={onConfirm}
            disabled={entering}
            className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {entering ? "正在进入面试..." : "正式进入面试"}
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onBack}
              className="text-sm text-gray-500 transition hover:text-black"
            >
              ← 返回上一步
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
