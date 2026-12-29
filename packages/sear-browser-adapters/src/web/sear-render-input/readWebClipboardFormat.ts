import { type TextClipboardData } from "@searsuite/sear-domain-commands";

/** Reads a web custom format and its plain-text companion from the same clipboard item. */
export async function readWebClipboardFormat(clipboard: Clipboard, type: string): Promise<TextClipboardData | null> {
  if (!clipboard.read) return null;
  try {
    for (const item of await clipboard.read()) {
      const channel = item.types.find((name) => name === `web ${type}` || name === type);
      if (!channel) continue;
      const structured = await (await item.getType(channel)).text();
      const text = item.types.includes("text/plain") ? await (await item.getType("text/plain")).text() : "";
      return { formats: { "text/plain": text, [type]: structured } };
    }
  } catch {
    // A denied or unsupported custom read leaves the original native paste intact.
  }
  return null;
}
