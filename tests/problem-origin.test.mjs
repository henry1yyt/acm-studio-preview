import test from "node:test";
import assert from "node:assert/strict";
import { problemOrigin } from "../src/utils/problemOrigin.ts";

test("OJ links accept canonical stored keys and fixed official origins", () => {
  for (const [platform, key, url] of [
    ["luogu", "luogu:P1125", "https://www.luogu.com.cn/problem/P1125"],
    ["nowcoder", "12345", "https://ac.nowcoder.com/acm/problem/12345"],
    [
      "codeforces",
      "codeforces:1352A",
      "https://codeforces.com/problemset/problem/1352/A",
    ],
    ["codeforces", "921/1", "https://codeforces.com/problemset/problem/921/1"],
    [
      "atcoder",
      "abc300_a",
      "https://atcoder.jp/contests/abc300/tasks/abc300_a",
    ],
    ["qoj", "qoj:123", "https://qoj.ac/problem/123"],
    ["qoj", "123-4", "https://qoj.ac/contest/123/problem/4"],
  ])
    assert.equal(problemOrigin(platform, key), url);
  for (const value of [
    "javascript:alert(1)",
    "https://evil.test",
    "../x",
    "P1?x",
    'P1\" onclick=x',
    "",
  ]) {
    for (const platform of [
      "luogu",
      "nowcoder",
      "codeforces",
      "atcoder",
      "qoj",
      "manual",
    ])
      assert.equal(problemOrigin(platform, value), null);
  }
  assert.equal(problemOrigin("manual", "P1125"), null);
  // Older task IDs do not reliably encode the contest slug; do not guess it.
  assert.equal(problemOrigin("atcoder", "tenka1_2018_beginner_a"), null);
});
