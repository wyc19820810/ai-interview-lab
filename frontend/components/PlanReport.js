"use client";

import { useMemo } from "react";
import { parsePlanMarkdown } from "../lib/plan-markdown";
import { rankPlanDimensions } from "../../shared/plan-utils";

function InlineNodes({ nodes }) {
  return nodes.map((node, index) => {
    if (node.type === "strong") {
      return (
        <strong key={index} className="plan-strong">
          <InlineNodes nodes={node.children} />
        </strong>
      );
    }

    if (node.type === "underline") {
      return (
        <u key={index} className="plan-underline">
          <InlineNodes nodes={node.children} />
        </u>
      );
    }

    if (node.type === "emphasis") {
      return (
        <span key={index} className="plan-emphasis">
          <InlineNodes nodes={node.children} />
        </span>
      );
    }

    if (node.type === "code") {
      return (
        <code key={index} className="plan-inline-code">
          {node.value}
        </code>
      );
    }

    return <span key={index}>{node.value}</span>;
  });
}

function PlanList({ list }) {
  const ListTag = list.ordered ? "ol" : "ul";

  return (
    <ListTag className={`plan-list${list.ordered ? " plan-list-ordered" : ""}`}>
      {list.items.map((item, index) => (
        <li key={index}>
          <InlineNodes nodes={item.inline} />
          {item.children.map((child, childIndex) => (
            <PlanList key={childIndex} list={child} />
          ))}
        </li>
      ))}
    </ListTag>
  );
}

function PlanBlock({ block }) {
  if (block.type === "heading") {
    const HeadingTag =
      block.level <= 2 ? "h2" : block.level === 3 ? "h3" : "h4";
    const headingClass =
      block.level <= 2
        ? "plan-heading-main"
        : block.level === 3
          ? "plan-heading-sub"
          : "plan-heading-minor";

    return (
      <HeadingTag className={`plan-heading ${headingClass}`}>
        <InlineNodes nodes={block.inline} />
      </HeadingTag>
    );
  }

  if (block.type === "list") {
    return <PlanList list={block} />;
  }

  if (block.type === "blockquote") {
    return (
      <blockquote className="plan-quote">
        <InlineNodes nodes={block.inline} />
      </blockquote>
    );
  }

  if (block.type === "code-block") {
    return (
      <pre className="plan-code-block">
        <code>{block.code}</code>
      </pre>
    );
  }

  if (block.type === "hr") {
    return <hr className="plan-divider" />;
  }

  return (
    <p className="plan-paragraph">
      <InlineNodes nodes={block.inline} />
    </p>
  );
}

export default function PlanReport({ markdown, report, position }) {
  const blocks = useMemo(() => parsePlanMarkdown(markdown), [markdown]);
  const basisRows = useMemo(
    () => (report ? rankPlanDimensions(report, position) : []),
    [report, position]
  );
  const priorityRows = basisRows
    .filter((row) => row.weightedGap > 0)
    .slice(0, 2);
  const totalScore = Number(report?.totalScore);
  const historyCount =
    Number(report?.historyComparison?.comparedCount) || 0;

  if (blocks.length === 0 && basisRows.length === 0) {
    return null;
  }

  return (
    <div className="plan-report-shell">
      {basisRows.length > 0 ? (
        <section className="plan-basis" aria-label="提升方案的评分依据">
          <div className="plan-basis-head">
            <div>
              <p className="plan-basis-kicker">本场报告评分依据</p>
              <h2 className="plan-basis-title">
                五维得分、岗位权重与关注优先级
              </h2>
            </div>
            <div className="plan-basis-total">
              综合得分
              <strong>
                {Number.isFinite(totalScore) ? totalScore.toFixed(1) : "--"}
              </strong>
              <span> / 100</span>
            </div>
          </div>

          {priorityRows.length > 0 ? (
            <p className="plan-basis-priority">
              关注优先级：
              {priorityRows.map((row) => row.label).join(" → ")}
              （按加权失分排序）
            </p>
          ) : null}

          {historyCount > 0 ? (
            <p className="plan-basis-history">
              已参考最近 {historyCount} 次历史面试进行对比分析。
            </p>
          ) : null}

          <ol className="plan-basis-list">
            {basisRows.map((row, index) => (
              <li key={row.key} className="plan-basis-item">
                <div className="plan-basis-item-head">
                  <span className="plan-basis-rank">{index + 1}</span>
                  <span className="plan-basis-label">{row.label}</span>
                  <span className="plan-basis-score">
                    {row.score}
                    <small>/100</small>
                  </span>
                </div>
                <p className="plan-basis-meta">
                  权重 {Math.round(row.weight * 100)}% · 加权失分{" "}
                  {row.weightedGap.toFixed(2)}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <article className="plan-report" aria-label="个性化提升方案正文">
        {blocks.map((block, index) => (
          <PlanBlock key={index} block={block} />
        ))}
      </article>
    </div>
  );
}
