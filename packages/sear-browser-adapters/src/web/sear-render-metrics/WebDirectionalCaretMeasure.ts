import { type NormalizedTextShapeInput } from "@searsuite/sear-render-metrics";

/** Measures caret advances inside the complete native RTL shaping context. */
export function createWebDirectionalCaretMeasure(
  input: NormalizedTextShapeInput,
  width: number
): ((end: number) => number) | null {
  if (
    input.direction !== "rtl" ||
    typeof document === "undefined" ||
    !document.body
  )
    return null;
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") return null;
  const span = document.createElement("span");
  Object.assign(span.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    visibility: "hidden",
    whiteSpace: "pre",
    font: input.font,
    direction: "rtl",
    unicodeBidi: "bidi-override",
    fontKerning:
      input.features["kern"] === false || input.features["kern"] === 0
        ? "none"
        : "normal",
  });
  const text = document.createTextNode(input.text);
  span.appendChild(text);
  document.body.appendChild(span);
  try {
    const nativeWidth = span.getBoundingClientRect().width;
    if (nativeWidth <= 0) return null;
    const advances = new Map<number, number>();
    // Native ranges preserve contextual joins and ligatures in the complete run.
    range.setStart(text, 0);
    for (let offset = 0; offset <= input.text.length; offset++) {
      range.setEnd(text, offset);
      advances.set(
        offset,
        Math.min(
          width,
          Math.max(
            0,
            (range.getBoundingClientRect().width * width) / nativeWidth
          )
        )
      );
    }
    return (end) => advances.get(end) ?? width;
  } finally {
    span.remove();
    range.detach();
  }
}
