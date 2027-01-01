import { DocSelectionType, DocTableSelectionMode } from '@searsuite/sear-domain-doc';
import { createWebDocClipboardHtmlCodec } from "../../src";
import { DocClipboardCodecRegistry } from '@searsuite/sear-assembly-doc';
const context = { defaultBlockType: "paragraph", defaultTextType: "text" };
const text = (html: string) =>
  createWebDocClipboardHtmlCodec()
    .decode(html, context)
    ?.blocks.map((block) =>
      block.content?.map((node) => ("text" in node ? node.text : "")).join("")
    );

it('DOC-059 falls back to TSV for unsupported HTML tables without concatenating cells', () => {
  const codec = createWebDocClipboardHtmlCodec();
  const registry = new DocClipboardCodecRegistry();
  registry.register(codec);
  const html = '<table><tbody><tr><td>A</td><td>B</td></tr><tr><td>C</td><td>D</td></tr></tbody></table>';
  const fragment = registry.decode({ formats: { 'text/html': html, 'text/plain': 'A\tB\nC\tD' } }, context, () => true)!;
  expect(fragment.blocks.map(block => block.content?.map(node => node.text ?? '').join(''))).toEqual(['A\tB', 'C\tD']);
  expect(registry.decode({ formats: { 'text/html': html } }, context, () => true)).toBeNull();
});

it.each([
  ['<p>ONE\n    TWO</p>', 'ONE TWO'],
  ['<p>  ONE <b> \n TWO </b> </p>', 'ONE TWO'],
  ['<span>ONE</span> \n <span>TWO</span>', 'ONE TWO'],
  ['<p>ONE&nbsp;&nbsp;TWO</p>', 'ONE\u00a0\u00a0TWO'],
  ['<pre> ONE\n    TWO </pre>', ' ONE\n    TWO '],
  ['<p style="white-space:pre-wrap"> ONE  TWO </p>', ' ONE  TWO '],
])('DOC-057 respects HTML whitespace semantics in %s', (html, expected) => {
  expect(text(html)).toEqual([expected]);
});

it('DOC-057 standard HTML export preserves deliberate Doc spaces and tabs on reimport', () => {
  const codec = createWebDocClipboardHtmlCodec();
  const original = ' ONE  \t TWO ';
  const html = codec.encode({ blocks: [{ type: 'paragraph', content: [{ type: 'text', text: original }] }] }, context)!;
  expect(text(html)).toEqual([original]);
});

it.each([
  ['150%', 'multiple', 1.5],
  ['125%', 'multiple', 1.25],
  ['1.5', 'multiple', 1.5],
  ['24px', 'exact', 24],
  ['18pt', 'exact', 24],
])('DOC-054 decodes CSS line-height %s with its proper unit', (height, mode, value) => {
  const fragment = createWebDocClipboardHtmlCodec().decode(`<p style="line-height:${height}">A<br>B</p>`, context)!;
  expect(fragment.blocks[0].attrs?.["lineSpacing"]).toEqual({ mode, value });
});

it.each([
  ['multiple', 2, '2'],
  ['exact', 24, '24px'],
])('DOC-055 preserves %s paragraph spacing through standard HTML export and import', (mode, value, css) => {
  const codec = createWebDocClipboardHtmlCodec();
  const html = codec.encode({ blocks: [{
    type: 'paragraph', attrs: { lineSpacing: { mode, value }, spacingAfter: 24 },
    content: [{ type: 'text', text: 'ABC' }],
  }] }, context)!;
  const container = document.createElement('div');
  container.innerHTML = html;
  expect(container.querySelector('p')!.style.lineHeight).toBe(css);
  expect(codec.decode(html, context)?.blocks[0].attrs).toMatchObject({
    lineSpacing: { mode, value }, spacingAfter: 24,
  });
});

it("DOC-016 round-trips inline breaks inside one paragraph using the host registered node type", () => {
  const codec = createWebDocClipboardHtmlCodec();
  const withBreak = { ...context, inlineBreakType: "customBreak" };
  const fragment = codec.decode("<p>A<br><br>B<br></p>", withBreak)!;
  expect(fragment.blocks).toHaveLength(1);
  expect(
    fragment.blocks[0].content?.filter((node) => node.type === "customBreak")
  ).toHaveLength(3);
  expect(
    fragment.blocks[0].content?.map((node) => node.text ?? "").join("")
  ).toBe("A\n\nB\n");
  const html = codec.encode(fragment, withBreak)!;
  expect(html.match(/<br>/g)).toHaveLength(3);
  expect(codec.decode(html, withBreak)?.blocks).toHaveLength(1);
});

it("DOC-028 decodes bold and italic as independent portable styles", () => {
  const fragment = createWebDocClipboardHtmlCodec().decode(
    "<p><strong>Bold</strong> <em>Italic</em></p>",
    context
  )!;
  expect(fragment.blocks).toHaveLength(1);
  expect(fragment.blocks[0].content).toEqual([
    expect.objectContaining({
      text: "Bold",
      attrs: { textStyle: { bold: true } },
    }),
    expect.objectContaining({ text: " ", attrs: {} }),
    expect.objectContaining({
      text: "Italic",
      attrs: { textStyle: { italic: true } },
    }),
  ]);
});
it("preserves empty paragraphs without adding blocks for structural wrappers", () => {
  expect(text("<div><p>A</p><p></p><p>B</p></div>")).toEqual(["A", "", "B"]);
});
it("ignores executable markup and decodes text entities as data", () => {
  expect(
    text(
      "<p>&lt;safe&gt;<script>window.bad=true</script><style>p{color:red}</style></p>"
    )
  ).toEqual(["<safe>"]);
});
it("escapes copied text and round-trips supported inline styling", () => {
  const codec = createWebDocClipboardHtmlCodec();
  const html = codec.encode(
    {
      blocks: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "<b>&",
              attrs: {
                textStyle: {
                  bold: true,
                  italic: true,
                  fontSize: 36,
                  color: "red",
                },
              },
            },
          ],
        },
      ],
    },
    context
  )!;
  expect(html).toContain("&lt;b&gt;&amp;");
  expect(codec.decode(html, context)?.blocks[0].content?.[0]).toMatchObject({
    text: "<b>&",
    attrs: { textStyle: { bold: true, italic: true, fontSize: 36 } },
  });
});

it('exports a mixed Doc selection as text blocks and a table with merged cells', () => {
  const codec = createWebDocClipboardHtmlCodec();
  const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const html = codec.encode({ blocks: [
    paragraph('before'),
    { type: 'table', content: [
      { type: 'tableRow', content: [{ type: 'tableCell', attrs: { colspan: 2 }, content: [paragraph('merged')] }] },
    ] },
    paragraph('after'),
  ] }, context)!;
  const template = document.createElement('template');
  template.innerHTML = html;
  expect(Array.from(template.content.children, node => node.tagName)).toEqual(['P', 'TABLE', 'P']);
  expect(template.content.querySelector('td')?.textContent).toBe('merged');
  expect(template.content.querySelector('td')?.colSpan).toBe(2);
});

it('round-trips installed semantic ranks while retaining paragraph fallback in a minimal host', () => {
  const codec = createWebDocClipboardHtmlCodec();
  const installed = { ...context, textBlocks: Array.from({ length: 6 }, (_, i) => ({
    id: 'heading' + (i + 1), type: 'heading', label: 'Heading ' + (i + 1), outlineLevel: i + 1, attrs: { level: i + 1 },
  })) };
  const html = installed.textBlocks.map(({ outlineLevel: n }) => `<h${n}><i>Title</i></h${n}>`).join('');
  const parsed = codec.decode(html, installed)!;
  expect(parsed.blocks.map(({ type, attrs }) => [type, attrs])).toEqual(installed.textBlocks.map(({ attrs }) => ['heading', attrs]));
  expect(codec.decode(codec.encode(parsed, installed)!, installed)).toEqual(parsed);
  expect(codec.decode(html, context)!.blocks.every((item) => item.type === 'paragraph')).toBe(true);
});

describe('native clipboard block boundaries', () => {
  const codec = createWebDocClipboardHtmlCodec();
  const withBreak = { ...context, inlineBreakType: 'hardBreak' };
  it.each([['BUG-1455', 'pre-wrap'], ['BUG-1480', 'pre-line']])('%s converts preserved newlines in %s to editable breaks', (_, whiteSpace) => {
    const blocks = codec.decode('<p style="white-space:' + whiteSpace + '">A\nB\nC</p>', withBreak)!.blocks;
    expect(blocks[0]!.content?.map(node => node.type)).toEqual(['text', 'hardBreak', 'text', 'hardBreak', 'text']);
  });
  it('BUG-1456 separates main, section and article while suppressing extra wrapper paragraphs', () => {
    expect(text('<main><section>A</section><article>B</article></main><aside>C</aside>')).toEqual(['A','B','C']);
  });
  it('BUG-1475 treats a single placeholder BR as an empty block', () => {
    const blocks = codec.decode('<div>A</div><div><br></div><div>B</div>', withBreak)!.blocks;
    expect(blocks.map(b => b.content?.map(x => x.text).join(''))).toEqual(['A','','B']);
  });
  it('BUG-1460 converts margin lengths to CSS pixels', () => {
    const blocks = codec.decode('<div style="margin-bottom:72pt">A</div><div style="font-size:20px;margin-bottom:5em">B</div>', context)!.blocks;
    expect(blocks.map(b => b.attrs?.['spacingAfter'])).toEqual([96, 100]);
  });
  it('BUG-1470 inherits decorations through inline children with their own decoration styles', () => {
    const block = codec.decode('<p><s>A<span style="text-decoration:underline">B</span></s></p>', context)!.blocks[0]!;
    expect(block.content?.at(-1)?.attrs?.['textStyle']).toMatchObject({ strikethrough: true, underline: true });
  });
  it('BUG-1472 uses the plain representation to distinguish space substitutions from deliberate NBSP', () => {
    const registry = new DocClipboardCodecRegistry();
    registry.register(codec);
    const formats = { 'text/html': '<p>A&nbsp;<b>B</b>&nbsp;C</p>', 'text/plain': 'A B\u00a0C' };
    const block = registry.decode({ formats }, context, () => true)!.blocks[0]!;
    expect(block.content?.map(n => n.text).join('')).toBe(formats['text/plain']);
    expect(block.content?.[1]?.attrs?.['textStyle']).toMatchObject({ bold: true });
  });
  it('BUG-1454 exports nested ordered list text', () => {
    const html = codec.encode({ blocks: [{ type: 'list', attrs: { kind: 'ordered' }, content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] }] },
    ] }] }, context)!;
    expect(html).toContain('<ol>');
    expect(html).toContain('One');
  });
  it('BUG-1459 projects table cell background into HTML', () => {
    const html = codec.encode({ blocks: [{ type: 'table', content: [{ type: 'tableRow', content: [
      { type: 'tableCell', attrs: { backgroundColor: '#ff0000' }, content: [] },
    ] }] }] }, context)!;
    expect(html).toContain('background-color: rgb(255, 0, 0)');
  });
  it('BUG-1479 adds a real caret position to every exported blank paragraph', () => {
    const html = codec.encode({ blocks: [{ type: 'paragraph', content: [{ type: 'text', text: '' }] }] }, context)!;
    expect(html).toContain('<br>');
  });
});

it('BUG-1459 projects sparse fills at logical columns following a span', () => {
  const html = createWebDocClipboardHtmlCodec().encode({ blocks: [{
    type: 'table', attrs: { cellFills: { data: ['#ff0000'], indices: [0, 1], indptr: [2] } },
    content: [{ type: 'tableRow', content: [
      { type: 'tableCell', attrs: { colspan: 2 }, content: [] },
      { type: 'tableCell', attrs: { backgroundColor: '#ffff00' }, content: [] },
    ] }],
  }] }, context)!;
  const template = document.createElement('template');
  template.innerHTML = html;
  expect(Array.from(template.content.querySelectorAll('td'), cell => cell.style.backgroundColor)).toEqual(['', 'rgb(255, 0, 0)']);
});

it('BUG-1476 projects only a cell destination as an HTML grid with inner breaks', () => {
  const cell = { row: 0, column: 0 };
  const selection = { primary: null, selections: [{
    type: DocSelectionType.Table, mode: DocTableSelectionMode.Cells, tablePath: [0],
    id: 'cell', groupId: 'one', anchor: cell, head: cell,
  }] };
  const html = '<table><tr><td>A<br>AA</td><td>B</td></tr><tr><td>C</td><td>D</td></tr></table>';
  const result = createWebDocClipboardHtmlCodec().decode(html, { ...context, selection, inlineBreakType: 'softBreak' });
  const rows = result?.blocks[0]?.content;
  expect(rows?.map(row => row.content?.map(cell => cell.content?.flatMap(p => p.content?.map(n => n.text)).join(''))))
    .toEqual([['A\nAA','B'],['C','D']]);
});
