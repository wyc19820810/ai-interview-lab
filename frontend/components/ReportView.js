"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import {
  getPositionEvaluation,
  SCORE_DIMENSIONS,
} from "../../shared/interview-config";
import HistoryComparison from "./HistoryComparison";
import ReportEvaluation from "./ReportEvaluation";

function InterviewRadar({ report }) {
  const chartData = SCORE_DIMENSIONS.map((dimension) => ({
    subject: dimension.label,
    score: report[dimension.key],
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <RadarChart data={chartData} outerRadius="70%">
        <PolarGrid />
        <PolarAngleAxis dataKey="subject" />
        <PolarRadiusAxis domain={[0, 100]} angle={90} tickCount={5} />
        <Radar
          name="得分"
          dataKey="score"
          stroke="#000000"
          fill="#000000"
          fillOpacity={0.25}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export default function ReportView({ report, position }) {
  if (!report) {
    return <p className="empty">暂无报告数据。</p>;
  }

  const evaluation = getPositionEvaluation(position);

  return (
    <div className="report-body">
      <div className="report-chart">
        <InterviewRadar report={report} />
      </div>

      <div className="report-summary">
        <p className="total-score">
          <span>{report.totalScore}</span> / 100
        </p>
        <p className="total-label">综合得分</p>

        <ul className="score-list">
          {SCORE_DIMENSIONS.map((dimension) => {
            const weight = Math.round(
              (evaluation.weights[dimension.key] ?? dimension.weight) * 100
            );

            return (
              <li key={dimension.key}>
                <span className="score-name">
                  {dimension.label}
                  <span className="score-weight">{weight}%</span>
                </span>
                <div className="score-track">
                  <div
                    className="score-bar"
                    style={{ width: `${report[dimension.key]}%` }}
                  />
                </div>
                <strong>{report[dimension.key]}</strong>
              </li>
            );
          })}
        </ul>

        <div className="evaluation-focus">
          <h3>岗位评估重点</h3>
          <p>{evaluation.focus}</p>
          <h3>岗位评分标准</h3>
          <ul className="evaluation-criteria">
            {SCORE_DIMENSIONS.map((dimension) => (
              <li key={dimension.key}>
                <strong>{dimension.label}：</strong>
                {evaluation.criteria[dimension.key]}
              </li>
            ))}
          </ul>
        </div>

      </div>

      <ReportEvaluation report={report} />
      <HistoryComparison report={report} />
    </div>
  );
}
