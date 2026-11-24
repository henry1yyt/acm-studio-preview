import test from "node:test";
import assert from "node:assert/strict";
import {
  parseProblemImport,
  serializeProblemLinks,
} from "../src/utils/problemImport.ts";

test("IDs and official problem links normalize, mix platforms and deduplicate", () => {
  const r = parseProblemImport(
    "p1125 P1125 codeforces:4a https://www.luogu.com.cn/problem/P1001 https://codeforces.com/contest/921/problem/1 https://atcoder.jp/contests/abc300/tasks/abc300_a https://ac.nowcoder.com/acm/problem/123 https://qoj.ac/contest/15/problem/2",
    "luogu",
    "ids",
  );
  assert.deepEqual(r.errors, []);
  assert.equal(r.entries.length, 7);
  assert.equal(r.duplicates, 1);
  assert.equal(r.entries[2].original_id, "P1001");
  assert.equal(r.entries[3].original_id, "921/1");
  assert.equal(r.entries[6].original_id, "15-2");
});
test("CSV/TSV/Excel paste preserve quoted titles and per-problem notes", () => {
  for (const text of [
    '\ufeff平台,题号,题名,备注\r\n洛谷,p1125,"笨小猴,测试","第一行\n第二行"\r\ncf,4a,Watermelon,思考',
    "平台\t链接\t题名\t备注\n洛谷\thttps://www.luogu.com.cn/problem/P1125\t笨小猴\t计数\ncf\t4A\tWatermelon\t思考",
  ]) {
    const r = parseProblemImport(text, "luogu", "table");
    assert.deepEqual(r.errors, []);
    assert.equal(r.entries.length, 2);
    assert.equal(r.entries[1].platform, "codeforces");
  }
  assert.deepEqual(
    parseProblemImport("P1125,笨小猴,计数", "luogu", "table").entries[0],
    { platform: "luogu", original_id: "P1125", title: "笨小猴", notes: "计数" },
  );
});
test("bad URLs, malformed CSV, unsupported rows and limits stop import", () => {
  for (const value of [
    "https://www.luogu.com.cn.evil.test/problem/P1",
    "http://www.luogu.com.cn/problem/P1",
    "https://user:secret@www.luogu.com.cn/problem/P1",
    "https://www.luogu.com.cn:123/problem/P1",
    "javascript:alert(1)",
    "https://127.0.0.1/problem/P1",
    "https://www.luogu.com.cn/training/1",
  ])
    assert.ok(parseProblemImport(value, "luogu", "links").errors.length, value);
  assert.ok(
    parseProblemImport('题号,题名\nP1,"unclosed', "luogu", "table").errors
      .length,
  );
  assert.ok(
    parseProblemImport("题号,题号\nP1,P2", "luogu", "table").errors.length,
  );
  assert.ok(parseProblemImport("P1 P2 P3", "luogu", "ids", 2).errors.length);
  assert.ok(
    parseProblemImport("x".repeat(60001), "luogu", "ids").errors.length,
  );
  assert.ok(
    parseProblemImport(
      Array.from({ length: 101 }, (_, i) => "P" + i).join(" "),
      "luogu",
      "ids",
    ).errors.length,
  );
});
test("draft references remain local negative IDs until document save", () => {
  assert.deepEqual(
    serializeProblemLinks([
      { problem_id: 8, notes: "old" },
      {
        problem_id: -1,
        platform: "luogu",
        key: "P1125",
        title: "猴",
        notes: "新",
      },
    ]),
    [
      { problem_id: 8, notes: "old" },
      { platform: "luogu", original_id: "P1125", title: "猴", notes: "新" },
    ],
  );
});
