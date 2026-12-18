"use client";

import ReportFeedback from "./ReportFeedback";
import HistoryComparison from "./HistoryComparison";

function normalizeItems(value) {
  return Array.isArray(value)
    ? value.filter((item) => typeof item === "string" && item.trim())
    : [];
}

export default function ReportEvaluation({ report, position }) {
  const strengths = normalizeItems(report?.strengths);
  const weaknesses = normalizeItems(report?.weaknesses);
  const feedback =
    typeof report?.feedback === "string" ? report.feedback : "";

  return (
    <section className="report-evaluation" aria-label="AI 评价">
      <div className="report-evaluation-head">
        <h3>AI 评价</h3>
      </div>

      <div className="report-evaluation-grid">
        <div className="report-evaluation-card report-evaluation-strengths">
          <h4>优点</h4>
          {strengths.length > 0 ? (
            <ul>
              {strengths.map((item, index) => (
                <li key={`strength-${index}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="report-evaluation-empty">暂无明确的优点概括。</p>
          )}
        </div>

        <div className="report-evaluation-card report-evaluation-weaknesses">
          <h4>缺点</h4>
          {weaknesses.length > 0 ? (
            <ul>
              {weaknesses.map((item, index) => (
                <li key={`weakness-${index}`}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="report-evaluation-empty">暂无明确的缺点概括。</p>
          )}
        </div>
      </div>

      <HistoryComparison report={report} position={position} />

      <div className="report-evaluation-detail">
        <h4>具体评价</h4>
        <ReportFeedback feedback={feedback} />
      </div>
    </section>
  );
}
