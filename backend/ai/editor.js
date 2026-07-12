/**
 * Phase 5 — Enhanced diff engine with LCS-based algorithm.
 * Computes line-by-line diffs with summary statistics.
 */

/**
 * Compute LCS (Longest Common Subsequence) table for two arrays of lines.
 */
function buildLCSTable(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp;
}

/**
 * Backtrack through LCS table to produce diff entries.
 */
function backtrackDiff(dp, a, b) {
  const diff = [];
  let i = a.length;
  let j = b.length;

  const stack = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      stack.push({ type: "unchanged", content: a[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      stack.push({ type: "added", content: b[j - 1] });
      j--;
    } else if (i > 0) {
      stack.push({ type: "removed", content: a[i - 1] });
      i--;
    }
  }

  // Reverse because we built from bottom-up
  for (let k = stack.length - 1; k >= 0; k--) {
    diff.push(stack[k]);
  }

  return diff;
}

/**
 * Computes a line-by-line diff comparing original vs modified strings.
 * Uses LCS algorithm for accurate diffing.
 * 
 * @param {string} original - Original file content
 * @param {string} modified - Modified file content
 * @returns {Array<{type: 'unchanged'|'added'|'removed', content: string}>}
 */
function computeDiff(original = "", modified = "") {
  if (original === modified) {
    return original.split("\n").map((line) => ({ type: "unchanged", content: line }));
  }

  if (!original) {
    return modified.split("\n").map((line) => ({ type: "added", content: line }));
  }

  if (!modified) {
    return original.split("\n").map((line) => ({ type: "removed", content: line }));
  }

  const originalLines = original.split("\n");
  const modifiedLines = modified.split("\n");

  // For very large files, fall back to simpler approach to avoid memory issues
  if (originalLines.length * modifiedLines.length > 2_000_000) {
    return computeDiffSimple(originalLines, modifiedLines);
  }

  const dp = buildLCSTable(originalLines, modifiedLines);
  return backtrackDiff(dp, originalLines, modifiedLines);
}

/**
 * Simple line-by-line diff for very large files (fallback).
 */
function computeDiffSimple(originalLines, modifiedLines) {
  const diff = [];
  let i = 0;
  let j = 0;

  while (i < originalLines.length || j < modifiedLines.length) {
    if (i < originalLines.length && j < modifiedLines.length && originalLines[i] === modifiedLines[j]) {
      diff.push({ type: "unchanged", content: originalLines[i] });
      i++;
      j++;
    } else {
      let foundMatch = false;
      const lookAhead = 20;

      for (let k = j; k < Math.min(j + lookAhead, modifiedLines.length); k++) {
        if (i < originalLines.length && originalLines[i] === modifiedLines[k]) {
          for (let m = j; m < k; m++) {
            diff.push({ type: "added", content: modifiedLines[m] });
          }
          j = k;
          foundMatch = true;
          break;
        }
      }

      if (!foundMatch) {
        if (i < originalLines.length) {
          diff.push({ type: "removed", content: originalLines[i] });
          i++;
        } else if (j < modifiedLines.length) {
          diff.push({ type: "added", content: modifiedLines[j] });
          j++;
        }
      }
    }
  }

  return diff;
}

/**
 * Compute diff statistics.
 * @param {Array} diffLines
 * @returns {{ linesAdded: number, linesRemoved: number, linesUnchanged: number }}
 */
function computeDiffStats(diffLines) {
  let linesAdded = 0;
  let linesRemoved = 0;
  let linesUnchanged = 0;

  diffLines.forEach((line) => {
    if (line.type === "added") linesAdded++;
    else if (line.type === "removed") linesRemoved++;
    else linesUnchanged++;
  });

  return { linesAdded, linesRemoved, linesUnchanged };
}

module.exports = {
  computeDiff,
  computeDiffStats,
};
