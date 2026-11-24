import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ html: true, breaks: true, linkify: false });

// Protect TeX from Markdown's escapes/emphasis before typesetting the sanitized DOM.
// Code spans/fences remain Markdown's responsibility and are never typeset.
markdown.inline.ruler.before("escape", "problem_math", (state, silent) => {
  const source = state.src;
  const pos = state.pos;
  if (source.startsWith("\\$", pos)) {
    if (!silent) state.push("escaped_dollar", "", 0);
    state.pos += 2;
    return true;
  }
  const left = ["$$", "\\[", "\\(", "$"].find((s) => source.startsWith(s, pos));
  if (!left) return false;
  const right = left === "\\[" ? "\\]" : left === "\\(" ? "\\)" : left;
  if (left === "$" && /\s/.test(source[pos + 1] || " ")) return false;
  let end = pos + left.length;
  while ((end = source.indexOf(right, end)) >= 0 && end < state.posMax) {
    let slashes = 0;
    for (let i = end - 1; i >= 0 && source[i] === "\\"; i--) slashes++;
    if (slashes % 2 === 0 && (left !== "$" || !/\s/.test(source[end - 1]!)))
      break;
    end += right.length;
  }
  if (end < 0 || end >= state.posMax) return false;
  const content = source.slice(pos, end + right.length);
  if ((left === "$" || left === "\\(") && content.includes("\n")) return false;
  if (!silent) {
    const token = state.push("problem_math", "", 0);
    token.content = content;
  }
  state.pos = end + right.length;
  return true;
});
markdown.renderer.rules.problem_math = (tokens, index) =>
  `<span>${markdown.utils.escapeHtml(tokens[index]!.content)}</span>`;
markdown.renderer.rules.escaped_dollar = () =>
  '<span data-math-literal="">$</span>';

// Display equations may contain blank lines; don't let Markdown split their body.
markdown.block.ruler.before(
  "fence",
  "problem_math_block",
  (state, start, end, silent) => {
    const first = state.src
      .slice(state.bMarks[start]! + state.tShift[start]!, state.eMarks[start])
      .trim();
    const left = first.startsWith("$$")
      ? "$$"
      : first.startsWith("\\[")
        ? "\\["
        : "";
    if (!left) return false;
    const right = left === "$$" ? "$$" : "\\]";
    let last = start;
    while (last < end) {
      const line = state.src
        .slice(state.bMarks[last]! + state.tShift[last]!, state.eMarks[last])
        .trim();
      if (
        line.endsWith(right) &&
        (last > start || line.length > left.length + right.length)
      )
        break;
      last++;
    }
    if (last === end) return false;
    if (!silent) {
      const token = state.push("problem_math_block", "div", 0);
      token.content = state.src.slice(
        state.bMarks[start]! + state.tShift[start]!,
        state.eMarks[last],
      );
      token.map = [start, last + 1];
      state.line = last + 1;
    }
    return true;
  },
);
markdown.renderer.rules.problem_math_block = (tokens, index) =>
  `<div>${markdown.utils.escapeHtml(tokens[index]!.content)}</div>\n`;

// Not safe HTML yet. Only problemRichText may put this through the sanitizer.
export function problemMarkdown(source: string) {
  return markdown.render(source.slice(0, 20000));
}
