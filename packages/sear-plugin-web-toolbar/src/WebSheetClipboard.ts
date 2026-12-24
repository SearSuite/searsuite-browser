import { readWebClipboardFormat } from '@searsuite/sear-browser-adapters';
import {
  SHEET_CLIPBOARD_MIME_TYPE,
  decodeSheetClipboardFormats,
  encodeSheetClipboardFormats,
  SheetClipboard,
  type SheetClipboardPayload,
} from '@searsuite/sear-plugin-clipboard';
import { Injectable } from '@searsuite/sear-foundation-di';

const WEB_SHEET_CLIPBOARD_MIME_TYPE = `web ${SHEET_CLIPBOARD_MIME_TYPE}`;

/** Browser Clipboard API adapter; DOM events never cross this boundary. */
@Injectable()
export class WebSheetClipboard extends SheetClipboard {
  #lastWritten: SheetClipboardPayload | null = null;
  #pendingWrite: Promise<void> = Promise.resolve();

  public async read(): Promise<SheetClipboardPayload | null> {
    const clipboard = globalThis.navigator?.clipboard;
    if (!clipboard) return null;
    const data = await readWebClipboardFormat(clipboard, SHEET_CLIPBOARD_MIME_TYPE);
    if (data) return decodeSheetClipboardFormats(data.formats);
    const plainText = await clipboard.readText();
    if (!plainText.length) return null;
    return this.#lastWritten?.plainText === plainText ? this.#lastWritten : { plainText };
  }

  public write(payload: SheetClipboardPayload): Promise<void> {
    const write = this.#pendingWrite.then(() => this.#writePayload(payload));
    this.#pendingWrite = write.catch(() => {});
    return write;
  }

  async #writePayload(payload: SheetClipboardPayload): Promise<void> {
    const clipboard = globalThis.navigator?.clipboard;
    if (!clipboard) return;
    const formats = encodeSheetClipboardFormats(payload);
    await clipboard.writeText(formats['text/plain']);
    this.#lastWritten = payload;
    if (!payload.structured) return;
    const extendedClipboard = clipboard as Clipboard & { write?: (items: ClipboardItems) => Promise<void> };
    if (extendedClipboard.write && globalThis.ClipboardItem) {
      const item = new ClipboardItem({
        'text/plain': new Blob([formats['text/plain']], { type: 'text/plain' }),
        [WEB_SHEET_CLIPBOARD_MIME_TYPE]: new Blob([formats[SHEET_CLIPBOARD_MIME_TYPE]], {
          type: SHEET_CLIPBOARD_MIME_TYPE,
        }),
      });
      try {
        await extendedClipboard.write([item]);
      } catch {
        // The plain-text channel was written before the optional native payload.
      }
    }
  }
}
