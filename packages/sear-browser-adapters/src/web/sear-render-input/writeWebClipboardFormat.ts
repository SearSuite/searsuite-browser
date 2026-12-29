/** Publishes a portable range for Async Clipboard readers after a native fallback has been supplied. */
export async function writeWebClipboardFormat(
  clipboard: Clipboard,
  formats: Readonly<Record<string, string>>,
  type: string,
): Promise<void> {
  if (!clipboard.write || !globalThis.ClipboardItem || !formats[type]) return;
  try {
    const channels: Record<string, Blob> = {
      'text/plain': new Blob([formats['text/plain'] ?? ''], { type: 'text/plain' }),
      [`web ${type}`]: new Blob([formats[type]], { type }),
    };
    if (formats['text/html']) channels['text/html'] = new Blob([formats['text/html']], { type: 'text/html' });
    await clipboard.write([new ClipboardItem(channels)]);
  } catch {
    // Restricted browsers retain the caller's native clipboard representation.
  }
}
