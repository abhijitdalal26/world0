import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readVisit, surfLink, surfRoute, travelUrl, visitLink } from "../src/visitLink";
import { areasFor } from "../src/campus";
import { people, hosts, figureFor } from "../src/people";
import type { World } from "../src/layout";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("island and facility links round trip on subpath hosting", () => {
  const start = new URL("https://example.org/world0/?demo=1");
  for (const c of companies) {
    for (const district of [-1, 0, 3, areasFor(c).length - 1]) {
      const url = visitLink(start, c, district);
      const hit = readVisit(url, companies);
      assert.equal(hit.company, c);
      assert.equal(hit.district, district);
      assert.equal(visitLink(url, undefined, -1).href, start.href);
    }
  }
});
test("full profile links preserve the island without leaking into attractions", () => {
  const start = new URL("https://example.org/world0/?a=1");
  const url = visitLink(start, companies[0], -1, true);
  assert.ok(readVisit(url, companies).expanded);
  assert.equal(
    readVisit(visitLink(url, companies[0], 0), companies).expanded,
    false,
  );
  assert.equal(visitLink(url, undefined, -1).href, start.href);
});
test("outdated links fall back to the island or the map", () => {
  const url = new URL("https://example.org/?company=AMZN&place=missing");
  assert.equal(readVisit(url, companies).district, -1);
  url.searchParams.set("company", "unknown");
  assert.equal(readVisit(url, companies).company, undefined);
});
test("every active leader and visiting host has a full-body PNG", () => {
  for (const p of [...Object.values(people).flat(), ...hosts]) {
    const data = readFileSync("public/" + figureFor(p));
    assert.equal(data.toString("ascii", 1, 4), "PNG");
    assert.equal(data.readUInt32BE(16), 320);
    assert.equal(data.readUInt32BE(20), 480);
  }
});

test("surf launches preserve the selected company under a hosted subpath", () => {
  const page = new URL("https://example.org/world0/?company=TM&view=profile#old");
  for (const id of ["TM", "R&D + SEA/1", null]) {
    const launch = new URL(surfLink(id), page);
    assert.equal(launch.pathname, "/world0/surf");
    assert.equal(surfRoute(launch), "");
    assert.equal(launch.searchParams.get("company"), id);
    assert.equal(launch.searchParams.has("view"), false);
    assert.equal(launch.hash, "");
  }
});

test("surf URLs survive directory redirects and preserve legacy destinations", () => {
  const root = new URL("https://example.org/world0/");
  assert.equal(surfRoute(root), null);
  for (const link of ["surf", "surf/", "surf/index.html", "surfing", "surfing/", "surfing/index.html", "?surf"]) {
    const url = new URL(link, root);
    assert.equal(surfRoute(url), "");
    const ride = travelUrl(url, true);
    assert.equal(ride.href, root.href + "surf");
    assert.equal(travelUrl(ride, false).href, root.href);
  }
  for (const route of ["north", "bamboo"]) {
    const url = new URL("?surf=" + route + "&company=TM#pin", root);
    const ride = travelUrl(url, true);
    assert.equal(surfRoute(ride), route);
    assert.equal(travelUrl(ride, false).href, root.href + "?company=TM#pin");
  }
});
