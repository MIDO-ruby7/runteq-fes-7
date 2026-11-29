const NO_START = new Set("、。，．！？）」』】〉》ゝゞ々ー".split(""));
const NO_END = new Set("（「『【〈《".split(""));

/** Split on particles and punctuation so a line is a phrase, not an arbitrary cut. */
export function phraseChunks(text: string): string[] {
  const chunks: string[] = [];
  let current = "";
  const chars = [...text.trim()];
  for (let index = 0; index < chars.length; index += 1) {
    current += chars[index];
    const mark = "、。！？".includes(chars[index]);
    const particle = "はがをにでとへ".includes(chars[index]) && index < chars.length - 1;
    if (mark || particle) {
      chunks.push(current);
      current = "";
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

function fixKinsoku(lines: string[]): string[] {
  const out = [...lines];
  for (let index = 1; index < out.length; index += 1) {
    while (out[index] && NO_START.has([...out[index]][0] ?? "") && out[index - 1]) {
      const [first, ...rest] = [...out[index]];
      out[index - 1] += first;
      out[index] = rest.join("");
    }
    while (out[index - 1] && NO_END.has([...out[index - 1]].at(-1) ?? "") && out[index]) {
      const chars = [...out[index - 1]];
      const last = chars.pop() ?? "";
      out[index - 1] = chars.join("");
      out[index] = last + out[index];
    }
  }
  return out.map((line) => line.trim()).filter(Boolean);
}

export function breakJapanese(text: string, maxChars: number): string[] {
  const limit = Math.max(4, maxChars);
  const lines: string[] = [];
  let current = "";
  for (const chunk of phraseChunks(text)) {
    if (current && [...current].length + [...chunk].length > limit) {
      lines.push(current);
      current = chunk;
    } else {
      current += chunk;
    }
  }
  if (current) lines.push(current);
  return fixKinsoku(lines).slice(0, 2);
}
