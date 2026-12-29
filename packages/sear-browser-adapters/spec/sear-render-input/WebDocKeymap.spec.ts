import { resolveWebDocKey } from "../../src/web/sear-render-input/WebDocKeymap";

const key = (key: string, modifiers: Partial<KeyboardEvent> = {}) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...modifiers,
});

describe("semantic text keyboard mapping", () => {
  it("DOC-052 maps macOS Control+H to backward grapheme deletion", () => {
    expect(resolveWebDocKey(key("h", { ctrlKey: true }), true)).toMatchObject({
      kind: "delete",
      intent: { direction: "backward", granularity: "grapheme" },
    });
    expect(resolveWebDocKey(key("h", { ctrlKey: true }), false)).toBeNull();
    expect(resolveWebDocKey(key("h", { metaKey: true }), true)).toBeNull();
    expect(resolveWebDocKey(key("h", { ctrlKey: true, altKey: true }), true)).toBeNull();
  });
  it("DOC-051 maps macOS Control+A to line start without changing primary select-all", () => {
    expect(resolveWebDocKey(key("a", { ctrlKey: true }), true)).toEqual({
      kind: "navigate",
      intent: { direction: "left", granularity: "line", shiftKey: false },
    });
    expect(resolveWebDocKey(key("A", { ctrlKey: true, shiftKey: true }), true))
      .toMatchObject({ intent: { shiftKey: true } });
    expect(resolveWebDocKey(key("a", { ctrlKey: true }), false)).toBeNull();
    expect(resolveWebDocKey(key("a", { metaKey: true }), true)).toBeNull();
    expect(resolveWebDocKey(key("a", { ctrlKey: true, altKey: true }), true)).toBeNull();
  });
  it("DOC-004 and DOC-005 distinguish macOS word and line boundaries", () => {
    expect(
      resolveWebDocKey(key("ArrowRight", { altKey: true }), true)
    ).toMatchObject({
      kind: "navigate",
      intent: { direction: "right", granularity: "word" },
    });
    expect(
      resolveWebDocKey(key("ArrowRight", { metaKey: true }), true)
    ).toMatchObject({
      kind: "navigate",
      intent: { direction: "right", granularity: "line" },
    });
    expect(
      resolveWebDocKey(key("ArrowRight", { ctrlKey: true }), false)
    ).toMatchObject({ intent: { granularity: "word" } });
  });
  it("DOC-006 and DOC-037 map modified backspace to distinct delete ranges", () => {
    expect(
      resolveWebDocKey(key("Backspace", { altKey: true }), true)
    ).toMatchObject({ intent: { direction: "backward", granularity: "word" } });
    expect(
      resolveWebDocKey(key("Backspace", { metaKey: true }), true)
    ).toMatchObject({ intent: { direction: "backward", granularity: "line" } });
  });
  it("DOC-048 maps macOS Control+D to forward deletion while other platforms retain fill keys", () => {
    expect(resolveWebDocKey(key("d", { ctrlKey: true }), true)).toMatchObject({
      kind: "delete",
      intent: { direction: "forward", granularity: "grapheme" },
    });
    expect(resolveWebDocKey(key("d", { ctrlKey: true }), false)).toBeNull();
    expect(resolveWebDocKey(key("d", { metaKey: true }), true)).toBeNull();
  });
  it("DOC-007 preserves selection extension and document modifier on Home", () => {
    expect(
      resolveWebDocKey(key("Home", { shiftKey: true }), true)
    ).toMatchObject({
      intent: { direction: "left", granularity: "line", shiftKey: true },
    });
    expect(
      resolveWebDocKey(key("Home", { ctrlKey: true }), false)
    ).toMatchObject({ intent: { granularity: "document" } });
  });
  it("DOC-041 and DOC-046 distinguish document and paragraph navigation", () => {
    expect(
      resolveWebDocKey(key("ArrowUp", { metaKey: true }), true)
    ).toMatchObject({ intent: { granularity: "document" } });
    expect(
      resolveWebDocKey(key("ArrowUp", { altKey: true }), true)
    ).toMatchObject({ intent: { granularity: "paragraph" } });
  });
});
