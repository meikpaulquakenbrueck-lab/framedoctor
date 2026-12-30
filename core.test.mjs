import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, analyze } from "./web/core.js";
test("CSV with quoted names and different swap chains", () => {
  const r = parse(
    '\uFEFFApplication,ProcessID,SwapChainAddress,MsBetweenPresents\n"a,b",1,x,10\n"a,b",1,y,35\n"a,b",1,x,12\nfoo,1,x,NA',
  );
  assert.equal(r.skipped, 1);
  assert.deepEqual(r.groups[0], ["a,b · 1 · x", [10, 12]]);
});
test("German decimals and preamble", () =>
  assert.deepEqual(parse("sep=;\nTime;FrameTime (ms)\n0;8,33\n").groups[0][1], [
    8.33,
  ]));
test("percentiles, FPS and spikes", () => {
  const s = analyze([...Array(99).fill(10), 60], 100);
  assert.equal(s.p99, 10);
  assert.equal(s.low, 1000 / 60);
  assert.equal(s.over, 1);
  assert.equal(s.top[0].id, 100);
  assert.equal(s.slow, 1);
});
test("time slice and invalid input", () => {
  assert.equal(analyze([10, 20, 30], 60, 0.01, 0.03).count, 1);
  assert.throws(() => analyze([], 60));
  assert.throws(() => parse("not data"));
  assert.throws(() => parse("FrameTime\n0"));
});
