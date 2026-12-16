"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { SCORE_DIMENSIONS } from "../../shared/interview-config";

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

export default function ReportView({ report }) {
  if (!report) {
    return <p className="empty">暂无报告数据。</p>;
  }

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
          {SCORE_DIMENSIONS.map((dimension) => (
            <li key={dimension.key}>
              <span className="score-name">{dimension.label}</span>
              <div className="score-track">
                <div
                  className="score-bar"
                  style={{ width: `${report[dimension.key]}%` }}
                />
              </div>
              <strong>{report[dimension.key]}</strong>
            </li>
          ))}
        </ul>

        <h3>AI 评价</h3>
        <p className="feedback">{report.feedback}</p>
      </div>
    </div>
  );
}
