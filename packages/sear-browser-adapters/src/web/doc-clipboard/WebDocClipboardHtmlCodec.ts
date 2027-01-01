import {
  DocClipboardMime,
  DocListAttribute,
  DocListKind,
  DocListNodeType,
  DocTableNodeType,
  DocTableCellAttribute,
  resolveDocTableGrid,
  isDocTableSelection,
  RichTextParagraphAttribute,
  parseRichTextLineSpacing,
  type DocClipboardCodecDefinition,
  type DocClipboardFragment,
  type DocClipboardCodecContext,
  type Schema,
} from "@searsuite/sear-domain-doc";
import { createDocTableBackgroundReader } from "@searsuite/sear-assembly-setup";

/** Creates an inert DOM-backed HTML codec; the document business plugin receives portable schemas only. */
export function createWebDocClipboardHtmlCodec(): DocClipboardCodecDefinition {
  return {
    mimeType: DocClipboardMime.Html,
    priority: 50,
    encode: encodeHtml,
    decode: decodeHtml,
  };
}

function decodeHtml(
  html: string,
  context: DocClipboardCodecContext
): DocClipboardFragment | null {
  if (!html.trim()) return null;
  const template = document.createElement("template");
  template.innerHTML = html;
  const table = template.content.querySelector("table");
  if (table) {
    // TSV cannot disambiguate cell-internal tabs or breaks. Keep the existing plain fallback
    // for ordinary text targets, mixed documents and unsupported grid structures.
    const destinations = context.selection?.selections;
    if (!destinations?.length || !destinations.every(isDocTableSelection) ||
        template.content.querySelectorAll("table").length !== 1 ||
        table.textContent?.trim() !== template.content.textContent?.trim()) return null;
    const rows = Array.from(table.rows);
    const width = rows[0]?.cells.length;
    if (!width || rows.some(row => row.cells.length !== width ||
        Array.from(row.cells).some(cell => cell.rowSpan !== 1 || cell.colSpan !== 1))) return null;
    return { blocks: [{
      type: DocTableNodeType.Table,
      content: rows.map(row => ({
        type: DocTableNodeType.Row,
        content: Array.from(row.cells, cell => ({
          type: DocTableNodeType.Cell,
          content: [...(decodeHtml(cell.innerHTML, { ...context, plainText: undefined })?.blocks ?? [
            { type: context.defaultBlockType, content: [{ type: context.defaultTextType, text: "" }] },
          ])],
        })),
      })),
    }] };
  }
  let blockType = context.defaultBlockType;
  const blocks: Schema[] = [];
  let content: Schema[] = [],
    blockAttrs: Record<string, unknown> = {};
  let lastCharacter = "", preserveTail = false;
  function flush(force = false): void {
    if (!force && !content.length) return;
    const last = content.at(-1);
    if (lastCharacter === " " && !preserveTail && last && "text" in last) {
      last.text = last.text?.slice(0, -1) ?? "";
      if (!last.text) content.pop();
    }
    blocks.push({
      type: blockType,
      attrs: blockAttrs,
      content: content.length
        ? content
        : [{ type: context.defaultTextType, text: "" }],
    });
    content = [];
    blockAttrs = {};
    blockType = context.defaultBlockType;
    lastCharacter = "";
    preserveTail = false;
  }
  function append(text: string, style: Record<string, unknown>, preserve: boolean): void {
    if (!preserve) {
      text = text.replace(/[\t\n\f\r ]+/g, " ");
      if (!lastCharacter || lastCharacter === " " || lastCharacter === "\n") text = text.replace(/^ /, "");
    }
    if (!text) return;
    const attrs = Object.keys(style).length ? { textStyle: style } : {};
    const previous = content.at(-1);
    if (
      previous &&
      previous.type === context.defaultTextType &&
      "text" in previous &&
      JSON.stringify(previous.attrs) === JSON.stringify(attrs)
    )
      previous.text = (previous.text ?? "") + text;
    else content.push({ type: context.defaultTextType, text, attrs });
    lastCharacter = text.slice(-1);
    preserveTail = preserve;
  }
  function appendBreak(inherited: Record<string, unknown>): void {
    lastCharacter = "";
    preserveTail = false;
    if (context.inlineBreakType) {
      const attrs = Object.keys(inherited).length ? { textStyle: inherited } : {};
      if (!content.length)
        content.push({
          type: context.defaultTextType,
          text: "",
          attrs,
        });
      content.push({
        type: context.inlineBreakType,
        text: "\n",
        attrs,
      });
      content.push({
        type: context.defaultTextType,
        text: "",
        attrs,
      });
    } else flush(true);
  }
  function visit(
    node: Node,
    inherited: Record<string, unknown>,
    preserveWhitespace: boolean | "pre-line"
  ): void {
    if (node.nodeType === 3) {
      const text = node.textContent ?? "";
      if (preserveWhitespace && (context.inlineBreakType || preserveWhitespace === "pre-line")) {
        text.split(/\r\n?|\n/).forEach((line, index) => {
          if (index) appendBreak(inherited);
          append(line, inherited, preserveWhitespace === true);
        });
      } else append(text, inherited, preserveWhitespace === true);
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();
    if (
      [
        "script",
        "style",
        "template",
        "iframe",
        "object",
        "noscript",
        "head",
        "meta",
        "link",
      ].includes(tag)
    )
      return;
    if (tag === "br") {
      appendBreak(inherited);
      return;
    }
    const style = readInlineStyle(node, inherited);
    const css = (node as HTMLElement).style;
    const preserve = css?.whiteSpace
      ? css.whiteSpace === "pre-line" ? "pre-line" : /^(pre|pre-wrap|break-spaces)$/.test(css.whiteSpace)
      : tag === "pre" || preserveWhitespace;
    const block = /^(p|div|h[1-6]|li|blockquote|pre|main|section|article|aside|header|footer|nav|address|figure|figcaption|dt|dd)$/.test(tag);
    let blockStart = blocks.length;
    if (block) {
      flush();
      blockStart = blocks.length;
      if (/^h[1-6]$/.test(tag)) {
        const preset = context.textBlocks?.find((choice) => choice.outlineLevel === Number(tag.slice(1)));
        if (preset) {
          blockType = preset.type;
          blockAttrs = { ...preset.attrs };
        }
      }
      const margin = css?.marginBottom ?? "";
      const factor = margin.endsWith("pt") ? 4 / 3
        : /^[-+.\d]+em$/.test(margin) ? Number(style["fontSize"])
        : margin.endsWith("px") || margin === "0" ? 1 : NaN;
      const after = parseFloat(margin) * factor;
      if (Number.isFinite(after) && after >= 0)
        blockAttrs[RichTextParagraphAttribute.SpacingAfter] = after;
      if (css?.lineHeight) {
        const value = parseFloat(css.lineHeight) *
          (css.lineHeight.endsWith("%") ? 0.01 : css.lineHeight.endsWith("pt") ? 4 / 3 : 1);
        if (value > 0)
          blockAttrs[RichTextParagraphAttribute.LineSpacing] = {
            mode: /(?:px|pt)$/.test(css.lineHeight) ? "exact" : "multiple",
            value,
          };
      }
    }
    // An otherwise empty editable block owns one caret line. Its placeholder is not an extra break.
    if (!(block && node.childNodes.length === 1 && node.firstElementChild?.tagName === "BR"))
      node.childNodes.forEach((child) => visit(child, style, preserve));
    if (block) flush(content.length > 0 || blocks.length === blockStart);
  }
  template.content.childNodes.forEach((node) => visit(node, {}, false));
  flush();
  if (context.plainText && /&nbsp;|\u00a0|&#(?:160|xa0);/i.test(html))
    restoreClipboardSpaces(blocks, context.plainText);
  return blocks.length ? { blocks } : null;
}

// Browsers substitute NBSP at style boundaries. Only align representations with identical other text.
function restoreClipboardSpaces(blocks: Schema[], plainText: string): void {
  const plain = plainText.replace(/\r\n?/g, "\n");
  const rich = blocks.map(block => block.content?.map(node => node.text ?? "").join("")).join("\n");
  if (rich.replace(/\u00a0/g, " ") !== plain.replace(/\u00a0/g, " ")) return;
  let offset = 0;
  for (const block of blocks) {
    for (const node of block.content ?? []) {
      if (!node.text) continue;
      node.text = node.text.replace(/\u00a0/g, (space, index: number) =>
        plain[offset + index] === " " ? " " : space);
      offset += node.text.length;
    }
    offset++;
  }
}

function readInlineStyle(
  element: Element,
  inherited: Record<string, unknown>
): Record<string, unknown> {
  const result = { ...inherited },
    tag = element.tagName.toLowerCase();
  const css = (element as HTMLElement).style;
  if (tag === "strong" || tag === "b") result["bold"] = true;
  if (tag === "em" || tag === "i") result["italic"] = true;
  if (tag === "u") result["underline"] = true;
  if (["s", "del", "strike"].includes(tag)) result["strikethrough"] = true;
  if (css?.fontWeight)
    result["bold"] =
      css.fontWeight === "bold" || parseInt(css.fontWeight, 10) >= 600;
  if (css?.fontStyle)
    result["italic"] =
      css.fontStyle === "italic" || css.fontStyle === "oblique";
  const decoration = css?.textDecorationLine || css?.textDecoration;
  if (decoration?.includes("underline")) result["underline"] = true;
  if (decoration?.includes("line-through")) result["strikethrough"] = true;
  if (css?.color) result["color"] = css.color;
  if (css?.fontFamily) result["fontFamily"] = css.fontFamily;
  if (css?.fontSize) {
    const size =
      parseFloat(css.fontSize) * (css.fontSize.endsWith("pt") ? 4 / 3 : 1);
    if (Number.isFinite(size) && size > 0 && /(?:px|pt)$/.test(css.fontSize))
      result["fontSize"] = size;
  }
  return result;
}

function encodeHtml(
  fragment: DocClipboardFragment,
  context: DocClipboardCodecContext
): string {
  const container = document.createElement("div");
  for (const block of fragment.blocks) {
    if (block.type === DocListNodeType.List) {
      const ordered = block.attrs?.[DocListAttribute.Kind] === DocListKind.Ordered;
      const list = document.createElement(ordered ? "ol" : "ul");
      const start = block.attrs?.[DocListAttribute.Start];
      if (ordered && typeof start === "number") list.setAttribute("start", String(start));
      for (const item of block.content ?? []) {
        const li = document.createElement("li");
        li.innerHTML = encodeHtml({ blocks: item.content ?? [] }, context);
        list.append(li);
      }
      container.append(list);
      continue;
    }
    if (block.type === DocTableNodeType.Table) {
      const table = document.createElement("table");
      const body = document.createElement("tbody");
      table.append(body);
      const grid = resolveDocTableGrid(block);
      const readBackground = createDocTableBackgroundReader(block, grid);
      for (const [rowIndex, row] of (block.content ?? []).entries()) {
        const tr = document.createElement("tr");
        body.append(tr);
        for (const anchor of grid.rows[rowIndex]!.cells) {
          const cell = row.content![anchor.childIndex]!;
          const td = document.createElement(row.type === DocTableNodeType.HeaderRow ? "th" : "td");
          const cols = cell.attrs?.[DocTableCellAttribute.ColumnSpan], rows = cell.attrs?.[DocTableCellAttribute.RowSpan];
          if (typeof cols === "number") td.colSpan = cols;
          if (typeof rows === "number") td.rowSpan = rows;
          const background = readBackground(anchor);
          if (typeof background === "string") td.style.backgroundColor = background;
          td.innerHTML = encodeHtml({ blocks: cell.content ?? [] }, context);
          tr.append(td);
        }
      }
      container.append(table);
      continue;
    }
    const attrs = block.attrs ?? {};
    const rank = context.textBlocks?.find((choice) => choice.type === block.type &&
      Object.entries(choice.attrs ?? {}).every(([key, value]) => attrs[key] === value))?.outlineLevel;
    const paragraph = document.createElement(rank ? 'h' + rank : 'p');
    const after = attrs[RichTextParagraphAttribute.SpacingAfter];
    if (typeof after === "number") paragraph.style.marginBottom = `${after}px`;
    const spacing = parseRichTextLineSpacing(attrs[RichTextParagraphAttribute.LineSpacing]);
    if (spacing?.mode === "multiple") paragraph.style.lineHeight = String(spacing.value);
    if (spacing?.mode === "exact") paragraph.style.lineHeight = `${spacing.value}px`;
    if (spacing?.mode === "auto") paragraph.style.lineHeight = "normal";
    for (const node of block.content ?? []) {
      if (node.type === context.inlineBreakType) {
        paragraph.append(document.createElement("br"));
        continue;
      }
      if (!node.text) continue;
      const span = document.createElement("span");
      span.textContent = node.text ?? "";
      span.style.whiteSpace = "pre-wrap";
      const style = node.attrs?.["textStyle"] as
        | Record<string, unknown>
        | undefined;
      if (style?.["bold"] === true) span.style.fontWeight = "bold";
      if (style?.["italic"] === true) span.style.fontStyle = "italic";
      span.style.textDecoration = [
        style?.["underline"] ? "underline" : "",
        style?.["strikethrough"] ? "line-through" : "",
      ]
        .filter(Boolean)
        .join(" ");
      if (typeof style?.["color"] === "string")
        span.style.color = style["color"];
      if (typeof style?.["fontFamily"] === "string")
        span.style.fontFamily = style["fontFamily"];
      if (typeof style?.["fontSize"] === "number")
        span.style.fontSize = `${style["fontSize"]}px`;
      paragraph.append(span);
    }
    if (!paragraph.textContent && !paragraph.querySelector("br"))
      paragraph.append(document.createElement("br"));
    container.append(paragraph);
  }
  return container.innerHTML;
}
