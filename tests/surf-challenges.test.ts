import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceObjective, newObjective } from "../src/surf/challenges";

test("only earned ride outcomes stamp a card, once", () => {
  const grab = newObjective("grab");
  assert.equal(advanceObjective(grab, undefined, false, 0.1), false);
  assert.equal(
    advanceObjective(
      grab,
      { kind: "landing", grab: false, halfTurns: 1, points: 120 },
      false,
      0.1,
    ),
    false,
  );
  assert.equal(
    advanceObjective(
      grab,
      { kind: "landing", grab: true, halfTurns: 0, points: 90 },
      false,
      0.1,
    ),
    true,
  );
  assert.equal(
    advanceObjective(
      grab,
      { kind: "landing", grab: true, halfTurns: 0, points: 90 },
      false,
      0.1,
    ),
    false,
  );
  assert.equal(
    advanceObjective(
      newObjective("spin"),
      { kind: "landing", grab: false, halfTurns: -1, points: 120 },
      false,
      0.1,
    ),
    true,
  );
  assert.equal(
    advanceObjective(
      newObjective("cutback"),
      { kind: "cutback", points: 50 },
      false,
      0.1,
    ),
    true,
  );
});

test("tube timer requires two uninterrupted seconds at simulation rate", () => {
  const card = newObjective("tube");
  for (let i = 0; i < 170; i++)
    assert.equal(advanceObjective(card, undefined, true, 1 / 90), false);
  advanceObjective(card, undefined, false, 1 / 90);
  assert.equal(card.hold, 0);
  for (let i = 0; i < 179; i++)
    assert.equal(advanceObjective(card, undefined, true, 1 / 90), false);
  assert.equal(advanceObjective(card, undefined, true, 1 / 90), true);
});
