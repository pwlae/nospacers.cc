import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { loadBikes, loadRide, parseBike, parseRide } from "../src/data.ts";

const good = readFileSync(new URL("../data/bikes/argon-18-krypton.yaml", import.meta.url), "utf8");
const change = (from: string, to: string) => {
  assert.ok(good.includes(from), from);
  return good.replace(from, to);
};

test("every bike file and the Ride file pass the checks", () => {
  assert.ok(loadBikes().length > 0);
  assert.equal(loadRide().limits.postAngle, 73.5);
});

test("a size can have its own seatpost setback", () => {
  const evo = loadBikes().find((b) => b.id === "cannondale-supersix-evo");
  assert.deepEqual(evo?.sizes.get("54")?.setbacks, [0]);
  assert.deepEqual(evo?.sizes.get("56")?.setbacks, [15]);
});

test("bar reach is optional and can differ by size", () => {
  const without = parseBike(change("bar_reach: 80\n", ""), "bike");
  assert.equal(without.sizes.get("S")?.barReach, null);
  const bySize = parseBike(change('size: "S",', 'size: "S", bar_reach: 75,'), "bike");
  assert.equal(bySize.sizes.get("S")?.barReach, 75);
  assert.equal(bySize.sizes.get("M")?.barReach, 80);
});

const bad: [name: string, yaml: string, message: RegExp][] = [
  ["a missing field", change("stem_angle: -6\n", ""), /stem_angle must be a number/],
  ["a missing seat angle", change(" seat_angle: 74.3,", ""), /size S: seat_angle/],
  ["an impossible seat angle", change("seat_angle: 74.3", "seat_angle: 64.3"), /size S: seat_angle must be a number from 70 to 80/],
  ["a size without quotes", change('size: "S"', "size: 54"), /size must be text in quotes/],
  ["a size listed twice", change('size: "M"', 'size: "S"'), /size S: listed twice/],
  ["sizes that don't grow", change("stack: 584", "stack: 560"), /size M: stack and reach must both be larger/],
  ["no source", good.replace(/sources:\n(  - .*\n)+/, "sources: []\n"), /at least one link/],
  ["a setback in words", change("seatpost_setback: [15, 25]", "seatpost_setback: some"), /seatpost_setback must be/],
];
for (const [name, yaml, message] of bad) {
  test(`${name} is rejected`, () => assert.throws(() => parseBike(yaml, "bike"), message));
}

test("a Ride with a missing reading is rejected", () => {
  const ride = readFileSync(new URL("../data/ride/zwift-ride-v2.yaml", import.meta.url), "utf8");
  assert.throws(() => parseRide(ride.replace(/ {2}slider_rise.*\n/, ""), "ride"), /slider_rise must be a number/);
});
