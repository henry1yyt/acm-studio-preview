import test from "node:test";
import assert from "node:assert/strict";
import { checkinNote } from "../src/utils/checkinNotes.ts";

const dayAt = (index) =>
  new Date(Date.UTC(2026, 10, 21 + index)).toISOString().slice(0, 10);

test("each account has a stable draw for a valid Beijing date", () => {
  const day = dayAt(0);
  assert.deepEqual(checkinNote(day, 42), checkinNote(day, 42));
  assert.ok(new Set(Array.from({ length: 30 }, (_, n) => checkinNote(day, n + 1).title)).size > 20);
  assert.ok(new Set(Array.from({ length: 30 }, (_, n) => checkinNote(dayAt(n), 42).title)).size > 20);
  assert.ok(checkinNote("1969-12-31", 42));
  for (const invalid of ["", "2026-02-30", "2026-11-22T12:00:00Z"])
    assert.equal(checkinNote(invalid, 42), null);
  for (const invalid of [0, -1, 1.5, Number.NaN])
    assert.equal(checkinNote(day, invalid), null);
});

test("draws can reach all 240 distinct, non-dialogue notes", () => {
  const catalog = new Map();
  for (let userId = 1; userId <= 32; userId++) {
    for (let day = 0; day < 365; day++) {
      const note = checkinNote(dayAt(day), userId);
      assert.ok(note.title && note.body && !/队员|船长/.test(note.title + note.body));
      catalog.set(note.title, note);
    }
  }
  assert.equal(catalog.size, 240);
  assert.equal(new Set([...catalog.values()].map((note) => note.body)).size, catalog.size);
  const counts = { 技巧: 0, 感悟: 0, 算法梗: 0 };
  for (const { kind } of catalog.values()) counts[kind]++;
  assert.deepEqual(counts, { 技巧: 80, 感悟: 80, 算法梗: 80 });
});
