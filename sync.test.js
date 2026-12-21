import test from "node:test";
import assert from "node:assert/strict";
import { merge, importGuest, empty } from "./src/sync.js";
const one = {
  profiles: [{ id: "1", name: "Demo" }],
  active: "1",
  history: [{ profile: "1", bill: "A" }],
};
test("concurrent QR additions survive without duplicates", () => {
  const next = {
    ...one,
    history: [{ profile: "1", bill: "B" }, ...one.history],
  };
  const remote = {
    ...one,
    history: [{ profile: "1", bill: "C" }, ...one.history],
  };
  assert.deepEqual(
    merge(one, next, remote).history.map((h) => h.bill),
    ["B", "C", "A"],
  );
  assert.deepEqual(merge(one, next, next), next);
});
test("no stale account resurrection or lost edits", () => {
  const change = { ...one, profiles: [{ id: "1", name: "Changed" }] };
  assert.throws(() => merge(one, change, empty), /conflict/);
  assert.throws(() => merge(one, empty, change), /conflict/);
  assert.deepEqual(merge(one, empty, one), empty);
});
test("guest import preserves cloud edits and limits history", () => {
  assert.deepEqual(importGuest(one, one), one);
  const big = {
    ...one,
    history: Array.from({ length: 130 }, (_, i) => ({
      profile: "1",
      bill: String(i),
    })),
  };
  assert.equal(importGuest(one, big).history.length, 100);
  assert.equal(merge(empty, big, empty).history.length, 100);
});
