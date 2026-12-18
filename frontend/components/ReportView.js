"use client";

import { useEffect, useRef } from "react";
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
  const chartRef = useRef(null);
  const summaryRef = useRef(null);
  const focusHeadingRef = useRef(null);

  useEffect(() => {
    const chart = chartRef.current;
    const summary = summaryRef.current;
    const focusHeading = focusHeadingRef.current;

    if (!chart || !summary || !focusHeading) {
      return undefined;
    }

    const updateChartPosition = () => {
      chart.style.setProperty("--chart-shift", "0px");

      if (window.innerWidth <= 800) {
        return;
      }

      const chartRect = chart.getBoundingClientRect();
      const summaryRect = summary.getBoundingClientRect();
      const focusRect = focusHeading.getBoundingClientRect();
      const desiredCenter = focusRect.top + focusRect.height / 2 - 36;
      const currentCenter = chartRect.top + chartRect.height / 2;
      const maxShift = Math.max(
        0,
        summaryRect.top +
          summaryRect.height -
          (chartRect.top + chartRect.height) -
          8
      );
      const shift = Math.min(
        Math.max(0, desiredCenter - currentCenter),
        maxShift
      );

      chart.style.setProperty("--chart-shift", `${shift}px`);
    };

    updateChartPosition();

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateChartPosition)
        : null;
    observer?.observe(summary);
    window.addEventListener("resize", updateChartPosition);

    if (document.fonts?.ready) {
      document.fonts.ready.then(updateChartPosition).catch(() => {});
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateChartPosition);
    };
  }, [report, position]);

  if (!report) {
    return <p className="empty">暂无报告数据。</p>;
  }

  const evaluation = getPositionEvaluation(position);

  return (
    <div className="report-body">
      <div className="report-chart" ref={chartRef}>
        <InterviewRadar report={report} />
      </div>

      <div className="report-summary" ref={summaryRef}>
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
          <h3 ref={focusHeadingRef}>岗位评估重点</h3>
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

      <ReportEvaluation report={report} position={position} />
    </div>
  );
}
