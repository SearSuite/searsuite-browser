import { KeyboardKey } from "@searsuite/sear-foundation-keymap";

import { WebTextInput } from "../../src";
import { TextInputKind } from "@searsuite/sear-domain-commands";
import { ClipboardPlugin, FocusPlugin, ShortcutPlugin } from "@searsuite/sear-render-input";

function getHiddenInput(): HTMLInputElement {
  const input = document.getElementById("searTextInput");
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Expected WebTextInput to create its hidden input.");
  }
  return input;
}

function createClipboardEvent(type: "paste" | "cut", text: string): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: () => text },
  });
  return event;
}

describe("WebTextInput", () => {
  it("reuses the input surface and preserves composition when started again", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn(() => textInput.startListener());
    textInput.subscribe({ onTextInput });
    textInput.startListener();
    const input = getHiddenInput();
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "\u4e2d\u6587" })
    );
    expect(getHiddenInput()).toBe(input);
    expect(document.querySelectorAll("#searTextInput")).toHaveLength(1);
    input.value = "\u4e2d\u6587";
    input.dispatchEvent(new Event("input"));
    expect(onTextInput).toHaveBeenCalledTimes(1);
    input.dispatchEvent(
      new CompositionEvent("compositionend", { data: "\u4e2d\u6587" })
    );
    expect(onTextInput).toHaveBeenCalledTimes(3);
    expect(onTextInput).toHaveBeenLastCalledWith({
      kind: TextInputKind.Text,
      text: "\u4e2d\u6587",
    });
    textInput.stopListener();
  });
  afterEach(() => {
    document.getElementById("searTextInput")?.remove();
    jest.restoreAllMocks();
  });

  it("forwards typed text, leaves unowned clipboard events native, and tears down its DOM element", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn();
    const onDelete = jest.fn();
    textInput.subscribe({ onTextInput, onDelete });
    textInput.startListener();
    const input = getHiddenInput();

    input.value = "hello";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const paste = createClipboardEvent("paste", " pasted ");
    input.dispatchEvent(paste);
    const cut = createClipboardEvent("cut", "");
    input.dispatchEvent(cut);

    expect(onTextInput).toHaveBeenNthCalledWith(1, {
      kind: TextInputKind.Text,
      text: "hello",
    });
    expect(onTextInput).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
    expect(input.value).toBe("");
    expect(paste.defaultPrevented).toBe(false);
    expect(cut.defaultPrevented).toBe(false);

    textInput.stopListener();
    expect(document.getElementById("searTextInput")).toBeNull();
  });

  it("DOC-018 never deletes content when a cut has no selected-text provider", () => {
    const input = new WebTextInput();
    const onDelete = jest.fn();
    input.subscribe({ onDelete });
    input.startListener();
    getHiddenInput().dispatchEvent(createClipboardEvent("cut", ""));
    expect(onDelete).not.toHaveBeenCalled();
    input.stopListener();
  });

  it("writes the selected edit text into a native cut event before deleting it", () => {
    const textInput = new WebTextInput();
    const onDelete = jest.fn();
    const setData = jest.fn();
    const release = textInput.subscribeClipboard({
      onCut: () => ({ data: { formats: { "text/plain": "beta" } }, commit: onDelete }),
    });
    textInput.startListener();
    const event = new Event("cut", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { setData } });
    getHiddenInput().dispatchEvent(event);
    expect(setData).toHaveBeenCalledWith("text/plain", "beta");
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);

    release();
    getHiddenInput().dispatchEvent(event);
    expect(onDelete).toHaveBeenCalledTimes(1);
    textInput.stopListener();
  });

  it("BUG-108 sends a grid paste to the committed paste handler while preserving edit-mode paste", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn();
    const onPaste = jest.fn();
    const focus = new FocusPlugin(textInput);
    const shortcuts = new ShortcutPlugin(focus);
    const clipboard = new ClipboardPlugin(focus, shortcuts, textInput);
    focus.initialize();
    shortcuts.initialize();
    clipboard.initialize();
    focus.registerText("text", { onTextInput });
    clipboard.register({ key: "grid", priority: 0, handlers: { onPaste } });
    clipboard.register({
      key: "draft",
      priority: 10,
      scope: "draft",
      handlers: { onPaste: data => onTextInput({ kind: TextInputKind.Text, text: data.formats["text/plain"] }) },
    });
    textInput.startListener();
    getHiddenInput().dispatchEvent(
      createClipboardEvent("paste", "paste-probe")
    );
    expect(onPaste).toHaveBeenCalledWith({ formats: { "text/plain": "paste-probe" } });
    expect(onTextInput).not.toHaveBeenCalled();
    focus.register({ key: "draft", priority: 10 });
    getHiddenInput().dispatchEvent(createClipboardEvent("paste", "edit-probe"));
    expect(onPaste).toHaveBeenCalledTimes(1);
    expect(onTextInput).toHaveBeenCalledWith({
      kind: TextInputKind.Text,
      text: "edit-probe",
    });
    clipboard.dispose();
    shortcuts.dispose();
    focus.dispose();
    textInput.stopListener();
  });

  it("does not commit a cut until every native clipboard format is accepted", () => {
    const input = new WebTextInput();
    input.startListener();
    const commit = jest.fn();
    const cancel = jest.fn();
    const data = {
      formats: { "text/plain": "safe", "text/html": "<p>safe</p>" },
    };
    input.subscribeClipboard({ onCut: () => ({ data, commit, cancel }) });
    const event = new Event("cut", { bubbles: true, cancelable: true });
    const setData = jest.fn((): void => {
      throw new Error("clipboard is not writable");
    });
    Object.defineProperty(event, "clipboardData", { value: { setData } });
    getHiddenInput().dispatchEvent(event);
    expect(commit).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(1);
    setData.mockImplementation(() => {});
    getHiddenInput().dispatchEvent(event);
    expect(setData).toHaveBeenLastCalledWith("text/html", "<p>safe</p>");
    expect(commit).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
    input.stopListener();
  });

  it("DOC-009 supplies native copy formats and releases only its own clipboard contribution", () => {
    const input = new WebTextInput();
    input.startListener();
    const copy = jest.fn(() => ({ formats: { "text/plain": "copy" } }));
    const dispose = input.subscribeClipboard({ onCopy: copy });
    const event = new Event("copy", { bubbles: true, cancelable: true });
    const setData = jest.fn();
    Object.defineProperty(event, "clipboardData", { value: { setData } });
    getHiddenInput().dispatchEvent(event);
    expect(setData).toHaveBeenCalledWith("text/plain", "copy");
    expect(event.defaultPrevented).toBe(true);
    dispose();
    dispose();
    getHiddenInput().dispatchEvent(
      new Event("copy", { bubbles: true, cancelable: true })
    );
    expect(copy).toHaveBeenCalledTimes(1);
    input.stopListener();
  });

  it("DOC-028 passes all paste formats to the clipboard owner without duplicating printable input", () => {
    const input = new WebTextInput();
    const paste = jest.fn(),
      text = jest.fn();
    input.subscribe({ onTextInput: text });
    input.subscribeClipboard({ onPaste: paste });
    input.startListener();
    const event = new Event("paste", { bubbles: true, cancelable: true });
    const formats: Record<string, string> = {
      "text/plain": "Bold",
      "text/html": "<b>Bold</b>",
    };
    Object.defineProperty(event, "clipboardData", {
      value: {
        types: Object.keys(formats),
        getData: (type: string) => formats[type] ?? "",
      },
    });
    getHiddenInput().dispatchEvent(event);
    expect(paste).toHaveBeenCalledWith({ formats });
    expect(text).not.toHaveBeenCalled();
    input.stopListener();
  });

  it("tracks composition text and commits it only when composition ends", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn();
    textInput.subscribe({ onTextInput });
    textInput.startListener();
    const input = getHiddenInput();

    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "\u4e2d\u6587" })
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.ArrowLeft })
    );
    input.dispatchEvent(
      new CompositionEvent("compositionend", { data: "\u4e2d\u6587" })
    );

    expect(onTextInput.mock.calls).toEqual([
      [
        {
          kind: TextInputKind.CompositionUpdate,
          text: "\u4e2d\u6587",
          caretOffset: 2,
        },
      ],
      [
        {
          kind: TextInputKind.CompositionUpdate,
          text: "\u4e2d\u6587",
          caretOffset: 1,
        },
      ],
      [{ kind: TextInputKind.CompositionUpdate, text: "", caretOffset: 0 }],
      [{ kind: TextInputKind.Text, text: "\u4e2d\u6587" }],
    ]);
  });

  it("provides refocus and setPosition for the underlying hidden input", () => {
    const textInput = new WebTextInput();
    textInput.startListener();
    const input = getHiddenInput();
    const focusSpy = jest.spyOn(input, "focus");

    textInput.refocus();
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(input.style.position).toBe("fixed");

    textInput.setPosition(42, 84);
    expect(input.style.left).toBe("42px");
    expect(input.style.top).toBe("84px");

    textInput.stopListener();
    // After stopListener, it does not throw
    textInput.refocus();
    textInput.setPosition(10, 10);
  });

  it("prevents browser scrolling when edit-mode focus starts", () => {
    const focusSpy = jest
      .spyOn(HTMLInputElement.prototype, "focus")
      .mockImplementation(() => void 0);
    const textInput = new WebTextInput();

    textInput.startListener();
    const input = getHiddenInput();

    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(input.style.position).toBe("fixed");
    expect(input.style.left).toBe("0px");
    expect(input.style.top).toBe("0px");

    textInput.stopListener();
  });

  it("handles navigation keys during composition correctly", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn();
    textInput.subscribe({ onTextInput });
    textInput.startListener();
    const input = getHiddenInput();

    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "hello" })
    ); // len: 5, offset: 5

    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.ArrowRight })
    );
    // Still 5 (max)
    expect(onTextInput).toHaveBeenCalledTimes(1);

    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.ArrowLeft })
    );
    // offset 4
    expect(onTextInput).toHaveBeenLastCalledWith({
      kind: TextInputKind.CompositionUpdate,
      text: "hello",
      caretOffset: 4,
    });

    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.Home })
    );
    // offset 0
    expect(onTextInput).toHaveBeenLastCalledWith({
      kind: TextInputKind.CompositionUpdate,
      text: "hello",
      caretOffset: 0,
    });

    input.dispatchEvent(new KeyboardEvent("keydown", { key: KeyboardKey.End }));
    // offset 5
    expect(onTextInput).toHaveBeenLastCalledWith({
      kind: TextInputKind.CompositionUpdate,
      text: "hello",
      caretOffset: 5,
    });

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(onTextInput).toHaveBeenCalledTimes(4);
  });

  it("ignores empty event data and detaches listeners when stopped", () => {
    const textInput = new WebTextInput();
    const onTextInput = jest.fn();
    textInput.subscribe({ onTextInput });
    textInput.startListener();
    const input = getHiddenInput();
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "" })
    );
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("paste", { cancelable: true }));
    expect(onTextInput).not.toHaveBeenCalled();

    input.dispatchEvent(
      new CompositionEvent("compositionend", { data: "end text" })
    );
    expect(onTextInput).toHaveBeenLastCalledWith({
      kind: TextInputKind.Text,
      text: "end text",
    });
    textInput.stopListener();
    onTextInput.mockClear();
    input.dispatchEvent(
      new CompositionEvent("compositionend", { data: "detached" })
    );
    expect(onTextInput).not.toHaveBeenCalled();
  });

  it("handles optional chaining branches when no subscribers are attached and text is empty", () => {
    const textInput = new WebTextInput();
    // Do not subscribe any handlers!
    textInput.startListener();
    const input = getHiddenInput();

    // Composition events are safe without a subscriber.
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "some data" })
    );

    // Trigger handleComposingKeydown when NOT composing (hits !this.isComposing return)
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.ArrowLeft })
    );

    // Exercise composition caret updates without a subscriber.
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.dispatchEvent(
      new CompositionEvent("compositionupdate", { data: "hello" })
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.Home })
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: KeyboardKey.ArrowRight })
    );

    // Clear composition without committing text.
    input.dispatchEvent(new CompositionEvent("compositionend", { data: "" }));

    // Commit composition without a subscriber.
    input.dispatchEvent(
      new CompositionEvent("compositionend", { data: "not empty" })
    );

    // Empty input is not forwarded.
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    // Text input is safe without a subscriber.
    input.value = "not empty";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    // Empty paste is not forwarded.
    const paste1 = createClipboardEvent("paste", "");
    input.dispatchEvent(paste1);

    // Paste is safe without a subscriber.
    const paste2 = createClipboardEvent("paste", "not empty");
    input.dispatchEvent(paste2);

    // Trigger handleCut with no onDelete attached
    const cut = createClipboardEvent("cut", "");
    input.dispatchEvent(cut);

    // Trigger handleInput when isComposing is true
    input.dispatchEvent(new CompositionEvent("compositionstart"));
    input.dispatchEvent(new Event("input", { bubbles: true }));

    textInput.stopListener();
  });
});
