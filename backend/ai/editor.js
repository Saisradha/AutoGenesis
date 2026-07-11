/**
 * Line-by-line surgical code editing and diff compilation
 */

/**
 * Computes a line-by-line diff comparing original vs modified strings.
 * Returns array of: { type: 'unchanged' | 'added' | 'removed', content: string }
 */
function computeDiff(original = "", modified = "") {
  const originalLines = original.split("\n");
  const modifiedLines = modified.split("\n");
  const diff = [];

  let i = 0;
  let j = 0;

  while (i < originalLines.length || j < modifiedLines.length) {
    if (i < originalLines.length && j < modifiedLines.length && originalLines[i] === modifiedLines[j]) {
      diff.push({ type: "unchanged", content: originalLines[i] });
      i++;
      j++;
    } else {
      // Check if original line was deleted (look ahead in modified)
      let foundMatch = false;
      const lookAheadLimit = 15;
      
      for (let k = j; k < Math.min(j + lookAheadLimit, modifiedLines.length); k++) {
        if (originalLines[i] === modifiedLines[k]) {
          // Lines from j to k in modified are additions
          for (let m = j; m < k; m++) {
            diff.push({ type: "added", content: modifiedLines[m] });
          }
          j = k;
          foundMatch = true;
          break;
        }
      }

      if (!foundMatch) {
        // Line in original was removed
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

module.exports = {
  computeDiff,
};
