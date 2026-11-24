import test from "node:test";
import assert from "node:assert/strict";
import { codeInsertion, luoguLink } from "../src/utils/dailyEditor.ts";
import { splitSolution } from "../src/utils/solutionContent.ts";

test("selected code safely roundtrips through dynamic fences and preserves surrounding prose", () => {
  for (const code of [
    "int main() { return 0; }",
    'print("``` and ````")\r\n',
    "<script>alert(1)</script>",
  ]) {
    const source = "思路\n" + code + "\n复杂度";
    const result = codeInsertion(source, 3, 3 + code.length, "cpp");
    assert.equal(result.text.slice(result.start, result.end), code);
    const blocks = splitSolution(result.text);
    assert.equal(blocks[0].text, "思路\n");
    assert.equal(blocks[1].kind, "code");
    assert.equal(blocks[1].text, code + (code.endsWith("\n") ? "" : "\n"));
    assert.equal(blocks[2].text, "\n复杂度");
  }
  const empty = codeInsertion("", 0, 0, "python");
  assert.ok(empty.text.startsWith("```python\n# "));
});

test("only fixed https Luogu problem paths can auto import", () => {
  assert.equal(
    luoguLink("https://luogu.com.cn/problem/P1125/?x=1#top"),
    "https://www.luogu.com.cn/problem/P1125",
  );
  for (const text of [
    "http://www.luogu.com.cn/problem/P1125",
    "https://www.luogu.com.cn.evil.test/problem/P1125",
    "https://user@www.luogu.com.cn/problem/P1125",
    "https://www.luogu.com.cn:444/problem/P1125",
    "https://www.luogu.com.cn/problem/P1125/extra",
    "https://www.luogu.com.cn/problem/../P1125",
    "https://www.luogu.com.cn/problem/P1125\n",
    "https://127.0.0.1/problem/P1125",
    "bad",
  ])
    assert.equal(luoguLink(text), null);
});
