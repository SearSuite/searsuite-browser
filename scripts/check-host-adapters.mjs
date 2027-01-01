import { createWebClassResolver } from './web-class-reference.mjs';
import { resolve, relative } from 'node:path';
import ts from 'typescript';

// Resolve imported aliases and transitive bases using the workspace's own compiler paths.
const project = resolve(process.argv[2] ?? 'tsconfig.json');
const config = ts.getParsedCommandLineOfConfigFile(project, { noEmit: true }, {
  ...ts.sys, onUnRecoverableConfigFileDiagnostic(error) { throw new Error(String(error.messageText)); },
});
const program = ts.createProgram(config.fileNames, config.options);
const checker = program.getTypeChecker();
const webClassReference = createWebClassResolver(ts, program);
const failures = [];
let checked = 0;

// A host constructor belongs in a wiring module. Rendering buffers may specialize
// their own backend, and all classes may refer to themselves (e.g. cloning).
function isComposition(path) {
  return /\/web\/(?:[^/]+\/)*(?:createWeb[A-Z]\w*|Web[A-Z]\w*Factory|WebSheetAdapterDefaults)\.ts$/.test(path)
    || /\/sear-assembly-[^/]+\/src\/create[A-Z]\w*Views\.ts$/.test(path);
}

function insideClass(node, declaration) {
  for (let scope = node.parent; scope; scope = scope.parent) {
    if (scope === declaration) return true;
  }
  return false;
}

function hasContract(type, seen = new Set()) {
  if (seen.has(type)) return false;
  seen.add(type);
  for (const base of type.getBaseTypes() ?? []) {
    for (const declaration of base.getSymbol()?.declarations ?? []) {
      if (!ts.isClassDeclaration(declaration)) continue;
      const path = declaration.getSourceFile().fileName;
      if (declaration.modifiers?.some(m => m.kind === ts.SyntaxKind.AbstractKeyword) &&
          !/\/(web|node|headless)\//.test(path)) return true;
    }
    if (hasContract(base, seen)) return true;
  }
  return false;
}

for (const path of config.fileNames) {
  if (!/\/packages\/[^/]+\/src\/.*\.tsx?$/.test(path) || path.endsWith('.d.ts')) continue;
  const source = program.getSourceFile(path);
  if (!source) continue;
  const report = (node, reason) => {
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    failures.push(relative(process.cwd(), path) + ':' + line + ' ' + reason);
  };
  const neutral = !/\/(web|node|headless)\//.test(path) && source.statements.some(s =>
    ts.isClassDeclaration(s) && s.modifiers?.some(m => m.kind === ts.SyntaxKind.AbstractKeyword));
  const assembly = isComposition(path);
  function visit(node) {
    // Resolve aliases and namespace members, including casts and static member access.
    if (!assembly) {
      const declaration = webClassReference(node);
      if (declaration === 'unresolved') report(node, 'review the unresolved host namespace key');
      else if (declaration && !insideClass(node, declaration)) {
        const buffer = /\/web\/sear-render-context\/Web(Hit|OffScreen)CanvasRenderContext\.ts$/.test(path)
          && ts.isExpressionWithTypeArguments(node.parent) && declaration.name.text === 'WebCanvasRenderContext';
        if (!buffer) report(node, 'depend on the adapter contract instead of ' + declaration.name.text);
      }
    }
    if (ts.isClassDeclaration(node) && node.name && /^(Web|Headless|Node)[A-Z]/.test(node.name.text) &&
        !node.modifiers?.some(m => m.kind === ts.SyntaxKind.AbstractKeyword) &&
        !['WebTextShaperError', 'WebServiceError'].includes(node.name.text)) {
      checked++;
      if (!hasContract(checker.getTypeAtLocation(node))) report(node, node.name.text + ' needs a platform-neutral abstract base');
    }
    if (neutral && ts.isImportDeclaration(node) && /\/(web|node|headless)\//.test(node.moduleSpecifier.text)) {
      report(node, 'host implementation imported from a neutral contract');
    }
    if (neutral && ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText();
      if (/^(HTML.*Element|SVG.*Element|Element|Document|Window|KeyboardEvent|MouseEvent|EventTarget|WebGL.+)$/.test(name)) {
        report(node, 'host type in neutral contract: ' + name);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
if (!checked) throw new Error('No host classes found in ' + project);
if (failures.length) throw new Error(failures.join('\n'));
console.log('Verified platform-neutral abstract bases for ' + checked + ' host classes.');
