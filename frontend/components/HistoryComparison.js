"use client";

import { normalizePosition } from "../../shared/interview-config";
import { formatDateTime } from "../lib/format";

export default function HistoryComparison({ report, position }) {
  const comparison = report?.historyComparison;

  if (!comparison || typeof comparison !== "object") {
    return null;
  }

  const rawComparedInterviews = Array.isArray(comparison.comparedInterviews)
    ? comparison.comparedInterviews
    : [];
  const normalizedCurrentPosition = normalizePosition(position);
  const comparedInterviews = normalizedCurrentPosition
    ? rawComparedInterviews.filter(
        (item) =>
          item?.position &&
          normalizePosition(item.position) === normalizedCurrentPosition
      )
    : rawComparedInterviews;
  const comparedCount =
    comparedInterviews.length > 0
      ? comparedInterviews.length
      : normalizedCurrentPosition
        ? 0
        : Number(comparison.comparedCount) || 0;

  if (comparedCount <= 0) {
    return null;
  }

  const improvements = Array.isArray(comparison.improvements)
    ? comparison.improvements.filter(
        (item) => typeof item === "string" && item.trim()
      )
    : [];
  const weaknesses = Array.isArray(comparison.weaknesses)
    ? comparison.weaknesses.filter(
        (item) => typeof item === "string" && item.trim()
      )
    : [];
  const summary =
    typeof comparison.summary === "string" ? comparison.summary.trim() : "";
  return (
    <section className="history-comparison" aria-label="与过往面试对比">
      <div className="history-comparison-head">
        <div>
          <p className="history-comparison-kicker">
            同岗位历史面试对比（不含本次）
          </p>
          <h3 className="history-comparison-title">
            与过往面试对比（最近 {comparedCount} 次）
          </h3>
        </div>

        {comparedInterviews.length > 0 ? (
          <div
            className="history-comparison-sources"
            aria-label="参与对比的历史面试"
          >
            {comparedInterviews.map((item, index) => {
              const score = Number(item.totalScore);

              return (
                <span
                  className="history-source-chip"
                  key={`${item.id ?? "history"}-${item.endedAt ?? index}`}
                >
                  {formatDateTime(item.endedAt, "未知时间")}
                  {" · "}
                  {item.position || "未记录岗位"}
                  {" · "}
                  {Number.isFinite(score) ? `${score.toFixed(1)} 分` : "-- 分"}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      {summary ? (
        <p className="history-comparison-summary">{summary}</p>
      ) : null}

      <div className="history-comparison-columns">
        <div className="history-comparison-panel history-comparison-improvements">
          <h4>本次提升</h4>
          {improvements.length > 0 ? (
            <ul>
              {improvements.map((item, index) => (
                <li key={`improvement-${index}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="history-comparison-empty">
              暂未总结出明确的提升项。
            </p>
          )}
        </div>

        <div className="history-comparison-panel history-comparison-weaknesses">
          <h4>本次不足</h4>
          {weaknesses.length > 0 ? (
            <ul>
              {weaknesses.map((item, index) => (
                <li key={`weakness-${index}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="history-comparison-empty">
              暂未总结出明确的历史对比不足项。
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
