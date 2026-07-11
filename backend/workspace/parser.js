/**
 * Parse source code files into symbols, sections, and structural context
 */
function parseSourceFile(filePath, fileContent) {
  const ext = filePath.split(".").pop()?.toLowerCase();
  
  const result = {
    filePath,
    extension: ext,
    symbols: [], // Classes, functions, imports
    lines: fileContent.split("\n"),
    summary: "",
  };

  // Simple regex-based symbol parser for JS/TS/Python
  const lines = result.lines;
  
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const lineNum = index + 1;

    // 1. Detect Imports
    if (trimmed.startsWith("import ") || trimmed.startsWith("const ") && trimmed.includes("require(")) {
      result.symbols.push({
        type: "import",
        name: trimmed,
        line: lineNum,
      });
    }

    // 2. Detect Classes
    const classMatch = trimmed.match(/(?:export\s+)?class\s+([A-Za-z0-9_]+)/);
    if (classMatch) {
      result.symbols.push({
        type: "class",
        name: classMatch[1],
        line: lineNum,
      });
    }

    // 3. Detect Functions
    const funcMatch = trimmed.match(/(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)/) ||
                     trimmed.match(/(?:const|let|var)\s+([A-Za-z0-9_]+)\s*=\s*(?:async\s*)?\((?:[^)]*)\)\s*=>/) ||
                     trimmed.match(/def\s+([A-Za-z0-9_]+)\s*\(/);
    if (funcMatch) {
      result.symbols.push({
        type: "function",
        name: funcMatch[1],
        line: lineNum,
      });
    }
  });

  // Short summary based on symbols found
  const classes = result.symbols.filter(s => s.type === "class");
  const funcs = result.symbols.filter(s => s.type === "function");
  result.summary = `File contains ${classes.length} class(es), ${funcs.length} function(s).`;

  return result;
}

module.exports = {
  parseSourceFile,
};
