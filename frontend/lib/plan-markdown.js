const LIST_ITEM_PATTERN =
  /^([ \t]*)([-+*•●▪◦]|\d+[.)、])[ \t]+(.*)$/;
const HEADING_PATTERN = /^(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/;
const HORIZONTAL_RULE_PATTERN = /^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/;
const FENCE_PATTERN = /^[ \t]*```([\w-]*)[ \t]*$/;
const BLOCKQUOTE_PATTERN = /^[ \t]*>[ \t]?/;

const INLINE_MARKERS = [
  { marker: "**", type: "strong" },
  { marker: "__", type: "underline" },
  { marker: "==", type: "emphasis" },
];

function measureIndent(whitespace) {
  return Array.from(whitespace).reduce(
    (total, character) => total + (character === "\t" ? 4 : 1),
    0
  );
}

function isOrderedMarker(marker) {
  return /^\d/.test(marker);
}

function isBlockStart(line) {
  return (
    FENCE_PATTERN.test(line) ||
    HEADING_PATTERN.test(line) ||
    HORIZONTAL_RULE_PATTERN.test(line) ||
    LIST_ITEM_PATTERN.test(line) ||
    BLOCKQUOTE_PATTERN.test(line)
  );
}

export function parseInlinePlan(source) {
  const text = String(source ?? "");
  const nodes = [];
  let textBuffer = "";
  let index = 0;

  function flushText() {
    if (textBuffer) {
      nodes.push({ type: "text", value: textBuffer });
      textBuffer = "";
    }
  }

  while (index < text.length) {
    if (text[index] === "`") {
      const closing = text.indexOf("`", index + 1);

      if (closing > index + 1) {
        flushText();
        nodes.push({
          type: "code",
          value: text.slice(index + 1, closing),
        });
        index = closing + 1;
        continue;
      }
    }

    const matchedMarker = INLINE_MARKERS.find(({ marker }) =>
      text.startsWith(marker, index)
    );

    if (matchedMarker) {
      const { marker, type } = matchedMarker;
      const closing = text.indexOf(marker, index + marker.length);

      if (closing > index + marker.length) {
        flushText();
        nodes.push({
          type,
          children: parseInlinePlan(
            text.slice(index + marker.length, closing)
          ),
        });
        index = closing + marker.length;
        continue;
      }
    }

    textBuffer += text[index];
    index += 1;
  }

  flushText();
  return nodes;
}

function parseListBlock(lines, startIndex) {
  const firstItem = LIST_ITEM_PATTERN.exec(lines[startIndex]);
  const baseIndent = measureIndent(firstItem[1]);
  const baseOrdered = isOrderedMarker(firstItem[2]);
  const collected = [];
  let index = startIndex;
  let lastCollected = null;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      let nextIndex = index + 1;

      while (nextIndex < lines.length && !lines[nextIndex].trim()) {
        nextIndex += 1;
      }

      if (nextIndex >= lines.length) {
        break;
      }

      const nextItem = LIST_ITEM_PATTERN.exec(lines[nextIndex]);

      if (nextItem) {
        const nextIndent = measureIndent(nextItem[1]);
        const nextOrdered = isOrderedMarker(nextItem[2]);

        if (
          nextIndent >= baseIndent &&
          !(nextIndent === baseIndent && nextOrdered !== baseOrdered)
        ) {
          index = nextIndex;
          continue;
        }
      }

      break;
    }

    const itemMatch = LIST_ITEM_PATTERN.exec(line);

    if (itemMatch) {
      const indent = measureIndent(itemMatch[1]);
      const ordered = isOrderedMarker(itemMatch[2]);

      if (indent < baseIndent) {
        break;
      }

      if (indent === baseIndent && ordered !== baseOrdered) {
        break;
      }

      lastCollected = {
        indent,
        ordered,
        content: itemMatch[3],
      };
      collected.push(lastCollected);
      index += 1;
      continue;
    }

    const leadingWhitespace = /^([ \t]*)/.exec(line)?.[1] || "";

    if (
      measureIndent(leadingWhitespace) > baseIndent &&
      lastCollected
    ) {
      lastCollected.content += `\n${line.trim()}`;
      index += 1;
      continue;
    }

    break;
  }

  const root = {
    type: "list",
    ordered: baseOrdered,
    items: [],
  };
  const stack = [{ indent: baseIndent, list: root }];

  for (const item of collected) {
    while (
      stack.length > 1 &&
      item.indent < stack[stack.length - 1].indent
    ) {
      stack.pop();
    }

    let parent = stack[stack.length - 1];

    if (item.indent > parent.indent) {
      const hostItem = parent.list.items[parent.list.items.length - 1];
      const childList = {
        type: "list",
        ordered: item.ordered,
        items: [],
      };

      if (hostItem) {
        hostItem.children.push(childList);
      } else {
        parent.list.items.push({
          inline: [],
          children: [childList],
        });
      }

      parent = { indent: item.indent, list: childList };
      stack.push(parent);
    }

    parent.list.items.push({
      inline: parseInlinePlan(item.content.trim()),
      children: [],
    });
  }

  return { block: root, nextIndex: index };
}

export function parsePlanMarkdown(markdown) {
  const source = String(markdown ?? "").replace(/\r\n?/g, "\n");
  const lines = source.split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fenceMatch = FENCE_PATTERN.exec(line);

    if (fenceMatch) {
      const codeLines = [];
      let nextIndex = index + 1;

      while (
        nextIndex < lines.length &&
        !FENCE_PATTERN.test(lines[nextIndex])
      ) {
        codeLines.push(lines[nextIndex]);
        nextIndex += 1;
      }

      if (nextIndex < lines.length) {
        nextIndex += 1;
      }

      blocks.push({
        type: "code-block",
        language: fenceMatch[1] || "",
        code: codeLines.join("\n"),
      });
      index = nextIndex;
      continue;
    }

    const headingMatch = HEADING_PATTERN.exec(line);

    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: Math.min(4, headingMatch[1].length),
        inline: parseInlinePlan(headingMatch[2]),
      });
      index += 1;
      continue;
    }

    if (HORIZONTAL_RULE_PATTERN.test(line)) {
      blocks.push({ type: "hr" });
      index += 1;
      continue;
    }

    if (LIST_ITEM_PATTERN.test(line)) {
      const parsed = parseListBlock(lines, index);
      blocks.push(parsed.block);
      index = parsed.nextIndex;
      continue;
    }

    if (BLOCKQUOTE_PATTERN.test(line)) {
      const quoteLines = [];
      let nextIndex = index;

      while (
        nextIndex < lines.length &&
        BLOCKQUOTE_PATTERN.test(lines[nextIndex])
      ) {
        quoteLines.push(
          lines[nextIndex].replace(BLOCKQUOTE_PATTERN, "")
        );
        nextIndex += 1;
      }

      blocks.push({
        type: "blockquote",
        inline: parseInlinePlan(quoteLines.join("\n")),
      });
      index = nextIndex;
      continue;
    }

    const paragraphLines = [];

    while (
      index < lines.length &&
      lines[index].trim() &&
      !isBlockStart(lines[index])
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    if (paragraphLines.length > 0) {
      blocks.push({
        type: "paragraph",
        inline: parseInlinePlan(paragraphLines.join("\n")),
      });
    } else {
      blocks.push({
        type: "paragraph",
        inline: parseInlinePlan(line.trim()),
      });
      index += 1;
    }
  }

  return blocks;
}
