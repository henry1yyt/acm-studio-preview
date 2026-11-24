import DOMPurify from "dompurify";
import katex from "katex";
import renderMathInElement from "katex/contrib/auto-render";
import { problemMarkdown } from "./problemMarkdown";

export function renderProblemText(source: string) {
  const root = document.createElement("div");
  // Only source HTML is sanitized. Styles/MathML below are produced by KaTeX,
  // never accepted from imported content. No remote images or embedded documents.
  root.append(
    DOMPurify.sanitize(problemMarkdown(source), {
      RETURN_DOM_FRAGMENT: true,
      ALLOWED_TAGS: [
        "p",
        "div",
        "span",
        "br",
        "hr",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "strong",
        "b",
        "em",
        "i",
        "u",
        "s",
        "del",
        "sub",
        "sup",
        "center",
        "blockquote",
        "ul",
        "ol",
        "li",
        "table",
        "thead",
        "tbody",
        "tfoot",
        "tr",
        "th",
        "td",
        "a",
        "pre",
        "code",
      ],
      ALLOWED_ATTR: [
        "href",
        "title",
        "colspan",
        "rowspan",
        "start",
        "data-math-literal",
      ],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    }),
  );
  for (const link of root.querySelectorAll("a")) {
    const href = link.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(href)) link.removeAttribute("href");
    else {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }
  for (const node of root.querySelectorAll("[data-math-literal]")) {
    node.className = "math-literal";
    node.removeAttribute("data-math-literal");
  }
  let mathErrors = 0,
    formulaCount = 0;
  const macros: Record<string, string> = {};
  renderMathInElement(root, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
      { left: "\\[", right: "\\]", display: true },
    ],
    ignoredClasses: ["math-literal"],
    trust: false,
    throwOnError: true,
    strict: "error",
    maxExpand: 200,
    maxSize: 20,
    macros,
    preProcess(math) {
      // Keep expressions isolated; one \gdef must not rewrite later equations.
      for (const key of Object.keys(macros)) delete macros[key];
      if (++formulaCount > 200 || math.length > 2000)
        throw new katex.ParseError("公式过长或数量超过展示上限");
      return math;
    },
    errorCallback() {
      mathErrors++;
    },
  });
  // Every raw input attribute was filtered before the typesetter ran.
  return { html: root.innerHTML, mathErrors };
}
