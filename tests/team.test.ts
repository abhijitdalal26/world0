import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { World } from "../src/layout";

import { teamFor } from "../src/team";
import profiles from "../src/teamProfiles.json";
test("Team badges resolve to mapped locations and unique X accounts with evidence", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  const seen = new Set<string>();
  for (const id of Object.keys(profiles)) {
    const c = world.companies.find((x) => x.id === id);
    assert.ok(c, id);

    assert.ok(teamFor(id).length > 0);
    for (const profile of teamFor(id)) {
      assert.match(profile.x, /^[a-zA-Z0-9_]{1,15}$/);
      assert.ok(!seen.has(profile.x.toLowerCase()), profile.name);
      seen.add(profile.x.toLowerCase());
      assert.equal(new URL(profile.source).protocol, "https:");
      assert.ok(profile.name && profile.about);
    }
  }
  assert.equal(teamFor("UNKNOWN").length, 0);
});
