import test from "node:test";
import assert from "node:assert/strict";
import { problemMarkdown } from "../src/utils/problemMarkdown.ts";

test("TeX is protected from Markdown emphasis and backslash escapes", () => {
  for (const formula of [
    String.raw`$a_1b_1+a_2b_2+\cdots+a_nb_n$`,
    String.raw`\(a_1 < b_2\)`,
    String.raw`\[\frac{n(n+1)}{2}\]`,
    "$$\n\\begin{aligned}\na_1 &= b_2 \\\\\n\n c_3 &= d_4\n\\end{aligned}\n$$",
  ]) {
    const html = problemMarkdown("题目\n\n" + formula);
    assert.ok(!html.includes("<em>"), html);
    assert.ok(html.includes("a_1") || html.includes("frac"), html);
    assert.ok(html.includes("\\") || html.includes("$"), html);
  }
  assert.ok(
    problemMarkdown("价格 \\$5，不作为公式。").includes("data-math-literal"),
  );
});

test("Markdown and sample code keep their structure and literal contents", () => {
  const html = problemMarkdown(
    "## 输入格式\n\n**整数** $n$\n\n```text\n<script>$n$</script>\n```\n\n`$x$`\n\n| n | m |\n|---|---|\n| 1 | 2 |",
  );
  assert.ok(html.includes("<h2>输入格式</h2>"));
  assert.ok(html.includes("<strong>整数</strong>"));
  assert.ok(html.includes("&lt;script&gt;$n$&lt;/script&gt;"));
  assert.ok(html.includes("<code>$x$</code>"));
  assert.ok(html.includes("<table>"));
  assert.equal(problemMarkdown("<b>x</b>"), "<p><b>x</b></p>\n"); // sanitizer owns the trust boundary
});
