// Resolve the declaration, not the local spelling. No inspected code is evaluated.
export function createWebClassResolver(ts, program) {
  const checker = program.getTypeChecker();
  const modules = new Map();
  const tokens = new Map();

  function concrete(symbol) {
    if (!symbol) return;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    return symbol.declarations?.find(decl => ts.isClassDeclaration(decl)
      && /^Web[A-Z]/.test(decl.name?.text ?? '') && !['WebServiceError', 'WebTextShaperError'].includes(decl.name.text)
      && !decl.getSourceFile().fileName.includes('/node_modules/')
      && !decl.modifiers?.some(m => m.kind === ts.SyntaxKind.AbstractKeyword));
  }

  function unwrap(node) {
    while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)
      || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) node = node.expression;
    return node;
  }

  function initializer(node) {
    if (!ts.isIdentifier(node)) return;
    const decl = checker.getSymbolAtLocation(node)?.valueDeclaration;
    if (decl && ts.isVariableDeclaration(decl) && decl.parent.flags & ts.NodeFlags.Const) return decl.initializer;
  }

  function constant(expr, depth = 0) {
    if (!expr || depth > 12) return;
    const node = unwrap(expr);
    if (ts.isStringLiteralLike(node)) return node.text;
    const literal = checker.getTypeAtLocation(node);
    if (literal.isStringLiteral()) return literal.value;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = constant(node.left, depth + 1);
      const right = constant(node.right, depth + 1);
      if (left !== undefined && right !== undefined) return left + right;
    }
    if (ts.isTemplateExpression(node)) {
      let text = node.head.text;
      for (const span of node.templateSpans) {
        const part = constant(span.expression, depth + 1);
        if (part === undefined) return;
        text += part + span.literal.text;
      }
      return text;
    }
    return constant(initializer(node), depth + 1);
  }

  // TypeScript can infer an awaited namespace and .then callbacks, but an
  // untyped require() or a concatenated module specifier may return any.
  function loadedModule(expr, depth = 0) {
    if (!expr || depth > 12) return;
    const node = unwrap(expr);
    if (ts.isAwaitExpression(node)) return loadedModule(node.expression, depth + 1);
    if (ts.isIdentifier(node)) {
      const symbol = checker.getTypeAtLocation(node).getSymbol();
      if (symbol && symbol.flags & ts.SymbolFlags.Module) return symbol;
      const decl = checker.getSymbolAtLocation(node)?.valueDeclaration;
      if (decl && ts.isParameter(decl) && decl.parent.parameters[0] === decl) {
        const call = decl.parent.parent;
        if (ts.isCallExpression(call) && call.arguments[0] === decl.parent && ts.isPropertyAccessExpression(call.expression)
            && call.expression.name.text === 'then') return loadedModule(call.expression.expression, depth + 1);
      }
      return loadedModule(initializer(node), depth + 1);
    }
    if (!ts.isCallExpression(node)) return;
    if (node.expression.kind !== ts.SyntaxKind.ImportKeyword
      && !(ts.isIdentifier(node.expression) && node.expression.text === 'require')) return;
    const name = constant(node.arguments[0]);
    if (!name) return;
    const file = node.getSourceFile().fileName;
    const key = file + '\0' + name;
    if (!modules.has(key)) {
      const resolved = ts.resolveModuleName(name, file, program.getCompilerOptions(), ts.sys).resolvedModule;
      const source = resolved && program.getSourceFile(resolved.resolvedFileName);
      modules.set(key, source && checker.getSymbolAtLocation(source));
    }
    return modules.get(key);
  }

  function lookup(target, key) {
    if (!target) return;
    const type = checker.getTypeAtLocation(unwrap(target));
    if (key !== undefined) {
      const property = type.getProperty(key);
      if (property) return concrete(property);
      const module = loadedModule(target);
      if (module) return concrete(checker.getExportsOfModule(module).find(item => item.name === key));
    } else {
      // Unknown keys on an actual host namespace require manual review.
      const symbol = type.getSymbol();
      const module = symbol && symbol.flags & ts.SymbolFlags.Module ? symbol : loadedModule(target);
      if (module && checker.getExportsOfModule(module).some(concrete)) return 'unresolved';
    }
  }

  function builtin(expr, owner, method, depth = 0) {
    if (!expr || depth > 6) return false;
    const fn = unwrap(expr);
    if (ts.isIdentifier(fn)) {
      const decl = checker.getSymbolAtLocation(fn)?.valueDeclaration;
      if (decl && ts.isBindingElement(decl) && ts.isObjectBindingPattern(decl.parent)
          && ts.isVariableDeclaration(decl.parent.parent) && (decl.propertyName ?? decl.name).text === method) {
        const target = decl.parent.parent.initializer;
        return !!target && ts.isIdentifier(target) && target.text === owner;
      }
      return builtin(initializer(fn), owner, method, depth + 1);
    }
    if (!ts.isPropertyAccessExpression(fn) && !ts.isElementAccessExpression(fn)) return false;
    if (!ts.isIdentifier(fn.expression) || fn.expression.text !== owner) return false;
    return (ts.isPropertyAccessExpression(fn) ? fn.name.text : constant(fn.argumentExpression)) === method;
  }

  // Include the actual host token, which need not match the exported class name.
  function token(node) {
    if (ts.isCallExpression(node) && builtin(node.expression, 'Symbol', 'for')) return constant(node.arguments[0]);
  }

  for (const source of program.getSourceFiles()) {
    if (source.isDeclarationFile) continue;
    for (const decl of source.statements) {
      if (!ts.isClassDeclaration(decl) || !decl.name || !concrete(checker.getSymbolAtLocation(decl.name))) continue;
      for (const member of decl.members) {
        if (!ts.isPropertyDeclaration(member) || !member.initializer) continue;
        const key = token(member.initializer);
        if (key) tokens.set(key, decl);
      }
    }
  }

  return function resolve(node) {
    const parent = node.parent;
    if (ts.isElementAccessExpression(node)) return lookup(node.expression, constant(node.argumentExpression));
    if (ts.isCallExpression(node)) {
      if (builtin(node.expression, 'Reflect', 'get'))
        return lookup(node.arguments[0], constant(node.arguments[1]));
      const key = token(node);
      if (key) return tokens.get(key);
    }
    if (ts.isBindingElement(node) && ts.isObjectBindingPattern(parent)) {
      if (node.dotDotDotToken) return;
      const key = node.propertyName ?? node.name;
      const name = ts.isComputedPropertyName(key) ? constant(key.expression) : key.text;
      const target = ts.isVariableDeclaration(parent.parent) ? parent.parent.initializer : parent;
      return lookup(target, name);
    }
    if (ts.isIdentifier(node) && !ts.isImportSpecifier(parent) && !ts.isExportSpecifier(parent)
      && !ts.isImportClause(parent) && !ts.isBindingElement(parent)) {
      const symbol = ts.isShorthandPropertyAssignment(parent)
        ? checker.getShorthandAssignmentValueSymbol(parent)
        : checker.getSymbolAtLocation(node);
      if (!symbol && ts.isPropertyAccessExpression(parent) && node === parent.name)
        return lookup(parent.expression, node.text);
      return concrete(symbol);
    }
  };
}
