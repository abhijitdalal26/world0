import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import roster from "../src/leadership.json";

const everyone = [...Object.values(roster.people).flat(), ...roster.hosts];
const slug = (photo: string) => photo.split("/").pop()!;

test("Every leader and visiting creator has a local animated model", () => {
  for (const person of everyone) {
    const file = "public/models/figures/" + slug(person.photo) + ".glb";
    assert.ok(existsSync(file), file);
    const data = readFileSync(file);
    assert.equal(data.toString("latin1", 0, 4), "glTF", file);
    // JSON chunk starts at byte 20; it names the shared clips the page plays.
    const json = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
    const clips = json.animations.map((a: { name: string }) => a.name);
    for (const name of ["Walk", "Idle", "Wave"]) assert.ok(clips.includes(name), file + " " + name);
    const nodes = json.nodes.map((n: { name: string }) => n.name);
    assert.ok(nodes.includes("Face"), file + " has a head node");
    assert.ok(data.length < 600_000, file + " stays light");
  }
});

test("The packaging script ships the animated models", () => {
  assert.match(readFileSync("scripts/package_static.py", "utf8"), /models\/.*\.glb/);
});
