import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { createWebClassResolver } from './web-class-reference.mjs';

test('resolve host selections through aliases, loaders, computed keys and DI reflection', t => {
  const root = mkdtempSync(join(tmpdir(), 'sear-consumers-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const host = join(root, 'host.ts');
  const client = join(root, 'client.ts');
  writeFileSync(host, `
    export abstract class WebContract {}
    export class WebToolbar extends WebContract {
      static readonly symbol = Symbol.for("sheet.web.toolbar");
    }
    export { WebToolbar as Tool };
    export const neutral = 1;
  `);
  const probes = [
    ['const a = new Alias()', 'WebToolbar'],
    ['const b = new mod["Web" + "Toolbar"]()', 'WebToolbar'],
    ['const { [key]: c } = mod', 'WebToolbar'],
    ['const d = Reflect.construct(Reflect.get(mod, key), [])', 'WebToolbar'],
    ['const e = (await import("./host"))[key]', 'WebToolbar'],
    ['const f = (await import("./" + "host"))["Tool"]', 'WebToolbar'],
    ['const g = await import("./host").then(m => m[key])', 'WebToolbar'],
    ['const h = (mod as any)[key]', 'WebToolbar'],
    ['const i = Reflect.get(cjs, key)', 'WebToolbar'],
    ['const m1 = require("./host").Tool', 'WebToolbar'],
    ['const m2 = await import("./" + "host").then(m => m[key])', 'WebToolbar'],
    ['const m3 = read(mod, key)', 'WebToolbar'],
    ['const m4 = Reflect["g" + "et"](mod, key)', 'WebToolbar'],
    ['const m5 = grab(erased, key)', 'WebToolbar'],
    ['const m6 = symbolFor("sheet.web.toolbar")', 'WebToolbar'],
    ['const j = require("./host").WebToolbar', 'WebToolbar'],
    ['const k = Symbol.for("sheet.web." + "toolbar")', 'WebToolbar'],
    ['const l = (mod as any)[userInput]', 'unresolved'],
    ['const n = mod.neutral'],
    ['const o = Reflect.get(mod, "WebContract")'],
    ['const p = { WebToolbar: 123 }[key]'],
    ['const q = Symbol.for("SearToolbar")'],
    ['const r = dict[userInput]'],
    ['const s = (await import("./host")).neutral'],
    ['const u = services.require("WebToolbar")'],
  ];
  const setup = [
    'import { WebToolbar as Alias } from "./host"',
    'import * as mod from "./host"',
    'declare function require(path: string): any',
    'declare const dict: Record<string, unknown>, userInput: string, services: any',
    'const cjs = require("./host")',
    'const read = Reflect.get',
    'const {get: grab} = Reflect',
    'const symbolFor = Symbol.for',
    'const erased = mod as any',
    'const prefix = "Web"',
    'const key = `\${prefix}Tool` + "bar"',
  ];
  writeFileSync(client, [...setup, ...probes.map(([expr]) => expr)].join(';\n'));
  const program = ts.createProgram([client, host], {
    target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: [],
  });
  const resolve = createWebClassResolver(ts, program);
  const source = program.getSourceFile(client);
  function references(node, found = []) {
    const ref = resolve(node);
    if (ref) found.push(ref === 'unresolved' ? ref : ref.name.text);
    ts.forEachChild(node, child => { references(child, found); });
    return found;
  }
  for (const [i, [expr, expected]] of probes.entries()) {
    assert.deepEqual(references(source.statements[setup.length + i]), expected ? [expected] : [], expr);
  }
});
