import hljs from "highlight.js/lib/core";
import cpp from "highlight.js/lib/languages/cpp";
import python from "highlight.js/lib/languages/python";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";

hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("python", python);
hljs.registerLanguage("java", java);
hljs.registerLanguage("javascript", javascript);

export type SolutionPart = {
  kind: "text" | "code";
  text: string;
  language: string;
};

// A small fenced-code format, not an HTML/Markdown interpreter. Keep prose literal.
export function splitSolution(source: string): SolutionPart[] {
  const lines = source.match(/[^\n]*\n|[^\n]+$/g) || [];
  const parts: SolutionPart[] = [];
  let prose = "";
  for (let i = 0; i < lines.length; i++) {
    const start = lines[i]!.replace(/\r?\n$/, "").match(
      /^ {0,3}(`{3,}|~{3,})[ \t]*([\w+#.-]*)[ \t]*$/,
    );
    if (!start) {
      prose += lines[i];
      continue;
    }
    const marker = start[1]!;
    let end = i + 1;
    while (
      end < lines.length &&
      !new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`).test(
        lines[end]!.replace(/\r?\n$/, ""),
      )
    )
      end++;
    if (end === lines.length) {
      prose += lines.slice(i).join("");
      break;
    }
    if (prose) parts.push({ kind: "text", text: prose, language: "" });
    prose = "";
    parts.push({
      kind: "code",
      text: lines.slice(i + 1, end).join(""),
      language: (start[2] || "text").toLowerCase(),
    });
    i = end;
  }
  if (prose) parts.push({ kind: "text", text: prose, language: "" });
  return parts;
}

export function codeLanguage(value: string) {
  const aliases: Record<string, string> = {
    c: "cpp",
    "c++": "cpp",
    cc: "cpp",
    cxx: "cpp",
    py: "python",
    js: "javascript",
  };
  const language = aliases[value] || value;
  return hljs.getLanguage(language) ? language : "text";
}

export function highlightCode(code: string, language: string) {
  const safe = codeLanguage(language);
  // Only the highlighter's escaped output is rendered as HTML, never source HTML.
  return safe === "text"
    ? code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#x27;")
    : hljs.highlight(code, { language: safe, ignoreIllegals: true }).value;
}
