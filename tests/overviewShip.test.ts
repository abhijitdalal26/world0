import { test } from "node:test";
import assert from "node:assert/strict";
import { overviewPhase } from "../src/overviewShip";
import { showTime, periods } from "../src/mission";

test("world Starship follows launch, orbit and return for every interval", () => {
  for (const period of periods) {
    const at = (second: number) => overviewPhase(showTime(second, period));
    assert.equal(at(0), 0);
    assert.equal(at(8), 0);
    assert.equal(overviewPhase(15), 0);
    assert.ok(at(24) > 0 && at(24) < 1);
    assert.equal(overviewPhase(32), 1);
    assert.equal(overviewPhase(49), 0);
    assert.equal(at(53), 1);
    assert.equal(at(period - 47), 1);
    assert.ok(at(period - 36) > 0 && at(period - 36) < 1);
    assert.equal(at(period - 1), 0);
    assert.equal(at(period), 0);
  }
});
