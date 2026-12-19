"use client";

import { useId, useRef, useState } from "react";
import {
  BRAIN_TEASER_EVERY_OPTIONS,
  DEFAULT_DIFFICULTY,
  DIFFICULTY_OPTIONS,
  getPositionEvaluation,
  QUESTION_TYPE_OPTIONS,
  SCORE_DIMENSIONS,
} from "../../shared/interview-config";

const SNAP_RANGE = 11;
const SNAP_STRENGTH = 0.45;

function getMagneticPercent(rawPercent, maxIndex) {
  const clamped = Math.max(0, Math.min(100, rawPercent));
  const step = 100 / maxIndex;
  const nearestPoint = Math.round(clamped / step) * step;
  const distance = Math.abs(clamped - nearestPoint);

  if (distance >= SNAP_RANGE) {
    return clamped;
  }

  const pull = (1 - distance / SNAP_RANGE) * SNAP_STRENGTH;
  return clamped + (nearestPoint - clamped) * pull;
}

function DifficultySlider({ value, onChange }) {
  const labelId = useId();
  const railRef = useRef(null);
  const draggingRef = useRef(false);
  const rawPercentRef = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [dragPercent, setDragPercent] = useState(null);

  const maxIndex = Math.max(1, DIFFICULTY_OPTIONS.length - 1);
  const fallbackIndex = Math.max(
    0,
    DIFFICULTY_OPTIONS.findIndex(
      (option) => option.value === DEFAULT_DIFFICULTY
    )
  );
  const foundIndex = DIFFICULTY_OPTIONS.findIndex(
    (option) => option.value === value
  );
  const activeIndex = foundIndex >= 0 ? foundIndex : fallbackIndex;
  const activeOption = DIFFICULTY_OPTIONS[activeIndex];
  const selectedPercent = (activeIndex / maxIndex) * 100;
  const displayPercent = dragPercent ?? selectedPercent;

  function percentFromClientX(clientX) {
    const rail = railRef.current;
    if (!rail) {
      return selectedPercent;
    }

    const rect = rail.getBoundingClientRect();
    if (!rect.width) {
      return selectedPercent;
    }

    return Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100)
    );
  }

  function commitNearest(rawPercent) {
    const nearestIndex = Math.max(
      0,
      Math.min(maxIndex, Math.round(rawPercent / (100 / maxIndex)))
    );
    onChange(DIFFICULTY_OPTIONS[nearestIndex].value);
  }

  function updateFromPointer(clientX) {
    const rawPercent = percentFromClientX(clientX);
    rawPercentRef.current = rawPercent;
    setDragPercent(getMagneticPercent(rawPercent, maxIndex));
    commitNearest(rawPercent);
  }

  function handlePointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    draggingRef.current = true;
    setDragging(true);
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateFromPointer(event.clientX);
  }

  function handlePointerMove(event) {
    if (!draggingRef.current) {
      return;
    }
    updateFromPointer(event.clientX);
  }

  function finishDragging(event) {
    if (!draggingRef.current) {
      return;
    }

    draggingRef.current = false;
    setDragging(false);

    if (event.type !== "pointercancel") {
      rawPercentRef.current = percentFromClientX(event.clientX);
    }
    commitNearest(rawPercentRef.current);
    setDragPercent(null);

    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleKeyDown(event) {
    let nextIndex = activeIndex;

    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      nextIndex = Math.max(0, activeIndex - 1);
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      nextIndex = Math.min(maxIndex, activeIndex + 1);
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = maxIndex;
    } else {
      return;
    }

    event.preventDefault();
    onChange(DIFFICULTY_OPTIONS[nextIndex].value);
  }

  const trackTransition = dragging
    ? "width 70ms linear"
    : "width 320ms cubic-bezier(0.22, 1, 0.36, 1)";
  const thumbTransition = dragging
    ? "left 70ms linear, transform 180ms ease, box-shadow 180ms ease"
    : "left 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms ease, box-shadow 180ms ease";

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span id={labelId} className="text-sm font-medium text-gray-700">
          难度选择
        </span>
        <span className="text-xs text-gray-500">{activeOption.label}</span>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={maxIndex}
        aria-valuenow={activeIndex}
        aria-valuetext={activeOption.label}
        aria-orientation="horizontal"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDragging}
        onPointerCancel={finishDragging}
        onKeyDown={handleKeyDown}
        className="mt-2 cursor-grab touch-none select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2 active:cursor-grabbing"
      >
        <div className="px-3" aria-hidden="true">
          <div
            ref={railRef}
            data-difficulty-rail=""
            className="relative flex h-9 items-center"
          >
            <div className="relative h-1.5 w-full rounded-full bg-gray-200">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-black"
                style={{
                  width: `${displayPercent}%`,
                  transition: trackTransition,
                }}
              />
              {DIFFICULTY_OPTIONS.map((option, index) => (
                <span
                  key={option.value}
                  data-difficulty-point={option.value}
                  className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                    index === activeIndex
                      ? "border-black bg-white"
                      : "border-gray-300 bg-white"
                  }`}
                  style={{ left: `${(index / maxIndex) * 100}%` }}
                />
              ))}
              <span
                data-difficulty-thumb=""
                className={`absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-black shadow-[0_2px_8px_rgba(0,0,0,0.28)] transition-transform duration-150 ${
                  dragging ? "scale-110" : "scale-100"
                }`}
                style={{
                  left: `${displayPercent}%`,
                  transition: thumbTransition,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="px-3">
        <div className="relative h-5">
          {DIFFICULTY_OPTIONS.map((option, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={option.value}
                type="button"
                data-difficulty-label={option.value}
                aria-label={`设置难度为${option.label}`}
                aria-pressed={selected}
                onClick={() => onChange(option.value)}
                className={`absolute top-0 -translate-x-1/2 whitespace-nowrap rounded px-1 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                  selected
                    ? "font-semibold text-gray-900"
                    : "text-gray-400 hover:text-gray-600"
                }`}
                style={{ left: `${(index / maxIndex) * 100}%` }}
              >
                {option.value}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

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
  brainTeaserEvery,
  setBrainTeaserEvery,
  englishMode,
  setEnglishMode,
  onConfirm,
  onBack,
  entering,
  resumeName,
}) {
  const evaluation = getPositionEvaluation(position);
  const brainTeaserEveryId = useId();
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
          <DifficultySlider value={difficulty} onChange={setDifficulty} />

          <Toggle
            label="开启压力面"
            desc="多面试官 / 暗黑模式 / 语气严厉挑剔"
            checked={stressMode}
            onChange={setStressMode}
          />

          <Toggle
            label="加入脑洞题"
            desc="岗位题库 + 共享脑洞题库双题库出题，按下方节奏穿插开放思维题"
            checked={brainTeaser}
            onChange={setBrainTeaser}
          />

          {brainTeaser ? (
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor={brainTeaserEveryId}
                  className="text-sm font-medium text-gray-900"
                >
                  脑洞题节奏
                </label>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <span>每</span>
                  <select
                    id={brainTeaserEveryId}
                    aria-label="每几道岗位题后出一道脑洞题"
                    value={brainTeaserEvery}
                    onChange={(event) =>
                      setBrainTeaserEvery(Number(event.target.value))
                    }
                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-medium text-gray-900 outline-none transition focus:border-black"
                  >
                    {BRAIN_TEASER_EVERY_OPTIONS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                  <span>道岗位题后，出 1 道脑洞题</span>
                </div>
              </div>
              <p className="mt-2 text-xs leading-5 text-gray-500">
                每完成 {brainTeaserEvery} 道岗位题，下一道自动切换为脑洞题，之后继续循环；本场使用岗位题库与共享脑洞题库联合出题。
              </p>
            </div>
          ) : null}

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
