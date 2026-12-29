import {
  DocCursorDirection as Direction,
  DocNavigationGranularity as Granularity,
  DocDeleteDirection,
  type DocNavigationIntent,
  type DocDeleteIntent,
} from "@searsuite/sear-domain-commands";

type TextKeyAction =
  | { readonly kind: "navigate"; readonly intent: DocNavigationIntent }
  | { readonly kind: "delete"; readonly intent: DocDeleteIntent };

/** Maps native platform keys to semantic text editing; grid callbacks retain their own keymap. */
export function resolveWebDocKey(
  event: Pick<
    KeyboardEvent,
    "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
  >,
  macOS: boolean
): TextKeyAction | null {
  const { key, metaKey, ctrlKey, altKey, shiftKey } = event;
  const primary = macOS ? metaKey : ctrlKey;
  const word = macOS ? altKey : ctrlKey;
  if (macOS && ctrlKey && !metaKey && !altKey && key.toLowerCase() === "a") {
    return {
      kind: "navigate",
      intent: { direction: Direction.Left, granularity: Granularity.Line, shiftKey },
    };
  }
  if (
    key === "Backspace" ||
    key === "Delete" ||
    (macOS && ctrlKey && !metaKey && !altKey && ["d", "h"].includes(key.toLowerCase()))
  ) {
    return {
      kind: "delete",
      intent: {
        direction:
          key === "Backspace" || key.toLowerCase() === "h"
            ? DocDeleteDirection.Backward
            : DocDeleteDirection.Forward,
        granularity:
          macOS && primary
            ? Granularity.Line
            : word
            ? Granularity.Word
            : Granularity.Grapheme,
      },
    };
  }
  let direction: DocNavigationIntent["direction"];
  let granularity: DocNavigationIntent["granularity"] = Granularity.Grapheme;
  switch (key) {
    case "ArrowLeft":
    case "ArrowRight":
      direction = key === "ArrowLeft" ? Direction.Left : Direction.Right;
      granularity =
        macOS && primary
          ? Granularity.Line
          : word
          ? Granularity.Word
          : Granularity.Grapheme;
      break;
    case "ArrowUp":
    case "ArrowDown":
      direction = key === "ArrowUp" ? Direction.Up : Direction.Down;
      granularity =
        macOS && primary
          ? Granularity.Document
          : word
          ? Granularity.Paragraph
          : Granularity.Grapheme;
      break;
    case "Home":
    case "End":
      direction = key === "Home" ? Direction.Left : Direction.Right;
      granularity = primary ? Granularity.Document : Granularity.Line;
      break;
    case "PageUp":
    case "PageDown":
      if (primary || altKey) return null;
      direction = key === "PageUp" ? Direction.Up : Direction.Down;
      granularity = Granularity.Page;
      break;
    default:
      return null;
  }
  return { kind: "navigate", intent: { direction, granularity, shiftKey } };
}
