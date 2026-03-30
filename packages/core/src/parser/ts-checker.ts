import ts from 'typescript';
import { resolve, dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import type { Range } from '@code-insight/shared';

export interface TypeCheckerResult {
  program: ts.Program;
  checker: ts.TypeChecker;
}

export interface ResolvedReExport {
  exportName: string;
  originalName: string;
  originalFile: string;
}

export interface TypeHierarchyEdge {
  childName: string;
  childFile: string;
  parentName: string;
  parentFile: string;
  relationship: 'extends' | 'implements';
  range: Range;
}

/**
 * Create a TypeScript program from a tsconfig.json path.
 * Returns null if the tsconfig doesn't exist or is invalid.
 */
export function createTypeChecker(workspacePath: string): TypeCheckerResult | null {
  const tsconfigPath = findTsConfig(workspacePath);
  if (!tsconfigPath) return null;

  try {
    const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
    if (configFile.error) return null;

    const parsed = ts.parseJsonConfigFileContent(
      configFile.config,
      ts.sys,
      dirname(tsconfigPath),
    );

    if (parsed.errors.length > 0) {
      // Log but don't fail — some errors are non-fatal
      for (const err of parsed.errors) {
        if (err.category === ts.DiagnosticCategory.Error) {
          console.error(`tsconfig error: ${ts.flattenDiagnosticMessageText(err.messageText, '\n')}`);
        }
      }
    }

    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: {
        ...parsed.options,
        noEmit: true,
        skipLibCheck: true,
      },
    });

    return { program, checker: program.getTypeChecker() };
  } catch (error) {
    console.error('Failed to create TypeScript program:', error);
    return null;
  }
}

/**
 * Find tsconfig.json by walking up from the workspace root.
 */
function findTsConfig(workspacePath: string): string | null {
  const candidates = ['tsconfig.json', 'tsconfig.app.json'];

  for (const name of candidates) {
    const path = join(workspacePath, name);
    if (existsSync(path)) return path;
  }

  return null;
}

/**
 * Resolve re-exports through barrel files.
 * Given a file that does `export { foo } from './other'`, trace back to
 * where `foo` is actually defined.
 */
export function resolveReExports(
  result: TypeCheckerResult,
  workspacePath: string,
): ResolvedReExport[] {
  const { program, checker } = result;
  const reExports: ResolvedReExport[] = [];

  for (const sourceFile of program.getSourceFiles()) {
    if (sourceFile.isDeclarationFile) continue;
    if (sourceFile.fileName.includes('node_modules')) continue;

    const symbol = checker.getSymbolAtLocation(sourceFile);
    if (!symbol?.exports) continue;

    symbol.exports.forEach((exportSymbol, exportName) => {
      // Check if this is a re-export (alias)
      const declarations = exportSymbol.getDeclarations();
      if (!declarations || declarations.length === 0) return;

      for (const decl of declarations) {
        if (ts.isExportSpecifier(decl)) {
          // This is an `export { foo } from './bar'` or `export { foo }`
          const resolved = resolveSymbolOrigin(exportSymbol, checker);
          if (resolved && resolved.fileName !== sourceFile.fileName) {
            const relativeFile = resolved.fileName.startsWith(workspacePath)
              ? resolved.fileName.slice(workspacePath.length + 1)
              : resolved.fileName;

            reExports.push({
              exportName: exportName as string,
              originalName: resolved.name,
              originalFile: relativeFile,
            });
          }
        }
      }
    });
  }

  return reExports;
}

/**
 * Extract type hierarchy edges (extends, implements).
 */
export function extractTypeHierarchy(
  result: TypeCheckerResult,
  workspacePath: string,
): TypeHierarchyEdge[] {
  const { program, checker } = result;
  const edges: TypeHierarchyEdge[] = [];

  for (const sourceFile of program.getSourceFiles()) {
    if (sourceFile.isDeclarationFile) continue;
    if (sourceFile.fileName.includes('node_modules')) continue;

    ts.forEachChild(sourceFile, function visit(node) {
      if (ts.isClassDeclaration(node) && node.name) {
        const childName = node.name.text;
        const childFile = relativize(sourceFile.fileName, workspacePath);

        // extends clause
        if (node.heritageClauses) {
          for (const clause of node.heritageClauses) {
            const relationship: 'extends' | 'implements' =
              clause.token === ts.SyntaxKind.ExtendsKeyword ? 'extends' : 'implements';

            for (const typeExpr of clause.types) {
              const parentInfo = resolveTypeExpression(typeExpr, checker, workspacePath);
              if (parentInfo) {
                edges.push({
                  childName,
                  childFile,
                  parentName: parentInfo.name,
                  parentFile: parentInfo.file,
                  relationship,
                  range: nodeToRange(node, sourceFile),
                });
              }
            }
          }
        }
      }

      if (ts.isInterfaceDeclaration(node) && node.name) {
        const childName = node.name.text;
        const childFile = relativize(sourceFile.fileName, workspacePath);

        // extends clause for interfaces
        if (node.heritageClauses) {
          for (const clause of node.heritageClauses) {
            for (const typeExpr of clause.types) {
              const parentInfo = resolveTypeExpression(typeExpr, checker, workspacePath);
              if (parentInfo) {
                edges.push({
                  childName,
                  childFile,
                  parentName: parentInfo.name,
                  parentFile: parentInfo.file,
                  relationship: 'extends',
                  range: nodeToRange(node, sourceFile),
                });
              }
            }
          }
        }
      }

      ts.forEachChild(node, visit);
    });
  }

  return edges;
}

function resolveSymbolOrigin(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
): { name: string; fileName: string } | null {
  // Follow aliases to their original declaration
  let current = symbol;
  for (let i = 0; i < 10; i++) {
    if (current.flags & ts.SymbolFlags.Alias) {
      try {
        current = checker.getAliasedSymbol(current);
      } catch {
        break;
      }
    } else {
      break;
    }
  }

  const declarations = current.getDeclarations();
  if (!declarations || declarations.length === 0) return null;

  const decl = declarations[0];
  const sourceFile = decl.getSourceFile();

  return {
    name: current.getName(),
    fileName: sourceFile.fileName,
  };
}

function resolveTypeExpression(
  typeExpr: ts.ExpressionWithTypeArguments,
  checker: ts.TypeChecker,
  workspacePath: string,
): { name: string; file: string } | null {
  const type = checker.getTypeAtLocation(typeExpr.expression);
  const symbol = type.getSymbol();
  if (!symbol) return null;

  const declarations = symbol.getDeclarations();
  if (!declarations || declarations.length === 0) return null;

  const sourceFile = declarations[0].getSourceFile();
  if (sourceFile.fileName.includes('node_modules')) return null;

  return {
    name: symbol.getName(),
    file: relativize(sourceFile.fileName, workspacePath),
  };
}

function relativize(fileName: string, workspacePath: string): string {
  if (fileName.startsWith(workspacePath)) {
    return fileName.slice(workspacePath.length + 1);
  }
  return fileName;
}

function nodeToRange(node: ts.Node, sourceFile: ts.SourceFile): Range {
  const start = sourceFile.getLineAndCharacterOfPosition(node.getStart());
  const end = sourceFile.getLineAndCharacterOfPosition(node.getEnd());
  return {
    startLine: start.line + 1,
    startColumn: start.character,
    endLine: end.line + 1,
    endColumn: end.character,
  };
}
