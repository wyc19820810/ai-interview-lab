"use client";

import { useMemo } from "react";
import { parsePlanMarkdown } from "../lib/plan-markdown";
import { formatReportFeedback } from "../lib/report-feedback";

function InlineNodes({ nodes }) {
  return nodes.map((node, index) => {
    if (node.type === "strong") {
      return (
        <strong key={index} className="report-feedback-strong">
          <InlineNodes nodes={node.children} />
        </strong>
      );
    }

    if (node.type === "underline") {
      return (
        <u key={index} className="report-feedback-underline">
          <InlineNodes nodes={node.children} />
        </u>
      );
    }

    if (node.type === "emphasis") {
      return (
        <mark key={index} className="report-feedback-emphasis">
          <InlineNodes nodes={node.children} />
        </mark>
      );
    }

    if (node.type === "code") {
      return (
        <code key={index} className="report-feedback-inline-code">
          {node.value}
        </code>
      );
    }

    return (
      <span key={index} className="report-feedback-text">
        {node.value}
      </span>
    );
  });
}

function ListBlock({ block }) {
  const Tag = block.ordered ? "ol" : "ul";

  return (
    <Tag className="report-feedback-list">
      {block.items.map((item, index) => (
        <li key={index}>
          <InlineNodes nodes={item.inline} />
          {item.children.map((child, childIndex) => (
            <ListBlock key={childIndex} block={child} />
          ))}
        </li>
      ))}
    </Tag>
  );
}

function Block({ block }) {
  if (block.type === "heading") {
    return (
      <h5 className="report-feedback-heading">
        <InlineNodes nodes={block.inline} />
      </h5>
    );
  }

  if (block.type === "list") {
    return <ListBlock block={block} />;
  }

  if (block.type === "blockquote") {
    return (
      <blockquote className="report-feedback-blockquote">
        <InlineNodes nodes={block.inline} />
      </blockquote>
    );
  }

  if (block.type === "code-block") {
    return (
      <pre className="report-feedback-code-block">
        <code>{block.code}</code>
      </pre>
    );
  }

  if (block.type === "hr") {
    return <hr className="report-feedback-divider" />;
  }

  return (
    <p className="report-feedback-paragraph">
      <InlineNodes nodes={block.inline} />
    </p>
  );
}

export default function ReportFeedback({ feedback }) {
  const blocks = useMemo(
    () => parsePlanMarkdown(formatReportFeedback(feedback)),
    [feedback]
  );

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="report-feedback">
      {blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}
