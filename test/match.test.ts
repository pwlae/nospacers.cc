import assert from "node:assert/strict";
import { test } from "node:test";
import { loadBikes, loadRide } from "../src/data.ts";
import { barPosition, matchBike, saddlePosition, toMark, type Bike, type Match, type Ride } from "../src/match.ts";

const bikes = loadBikes();
const estimated = loadRide();
const bikeOf = (id: string, size: string): Bike => {
  const bike = bikes.find((b) => b.id === id)?.sizes.get(size);
  assert.ok(bike, `${id} ${size}`);
  return bike;
};
const withReadings = (changes: Partial<Ride["readings"]>): Ride => ({
  ...estimated,
  readings: { ...estimated.readings, ...changes },
});
const flat = withReadings({ crankToBar: 387.8, floorToBar: 863, sliderRise: 0 });
const kryptonS = bikeOf("argon-18-krypton", "S");
const tarmac54 = bikeOf("specialized-tarmac-sl8", "54");

const near = (actual: number, expected: number, within: number, label = "") =>
  assert.ok(Math.abs(actual - expected) <= within, `${label} expected ${expected} ± ${within}, got ${actual}`);
const codes = (m: Match) => m.warnings.map((w) => w.code);

// The worked example in the matching formula document. It is rounded to 0.1 mm and
// so are the readings, so allow 0.15.
test("Krypton S on a tilted slider matches the worked example", () => {
  const m = matchBike(kryptonS, { saddleHeight: 706 }, estimated);
  assert.equal(m.barHeight.name, "Crown");
  near(m.barHeight.rest, -3.5, 0.15);
  assert.equal(m.barReach.name, "L");
  near(m.barReach.rest, -1.6, 0.15);
  assert.equal(m.saddleHeight.name, "J");
  near(m.saddleHeight.rest, 5.8, 0.15);
  assert.equal(m.crank, 170);
  const [at15, at25] = m.saddleForeAft;
  assert.equal(at25?.clamp, 0);
  near(at25.rails, -5.3, 0.15);
  assert.equal(at15?.clamp, 20);
  near(at15.rails, 4.7, 0.15);
  near(at15.stretchIfLeft, 15.3, 0.15);
  assert.equal(m.reachable, true);
});

test("Krypton S on a flat slider matches the worked example", () => {
  const m = matchBike(kryptonS, { saddleHeight: 706 }, flat);
  assert.equal(m.barHeight.name, "A");
  near(m.barHeight.rest, -2.9, 0.15);
  assert.equal(m.barReach.name, "L");
  near(m.barReach.rest, 0.3, 0.15);
});

test("a Tarmac SL8 54 is 13.9 mm further forward and 7.4 mm lower than the Krypton S", () => {
  const krypton = barPosition(kryptonS);
  const tarmac = barPosition(tarmac54);
  near(tarmac.R - krypton.R, 13.9, 0.05);
  near(krypton.S - tarmac.S, 7.4, 0.05);
});

// The checks below don't repeat the formula. They build each bike and the Ride out of
// plain vectors, put the settings back on the Ride, and compare where things end up.
type Vec = [forward: number, up: number];
const add = (...vs: Vec[]): Vec => [vs.reduce((t, v) => t + v[0], 0), vs.reduce((t, v) => t + v[1], 0)];
const along = (degrees: number, length: number): Vec => [
  length * Math.cos((degrees * Math.PI) / 180),
  length * Math.sin((degrees * Math.PI) / 180),
];

/** The bar centre on the real bike: up the steerer, then out along the stem. */
const bikeBar = (b: Bike): Vec =>
  add(
    [b.reach, b.stack],
    along(180 - b.headAngle, (b.headsetCover ?? 0) + b.stemClampHeight / 2),
    along(180 - b.headAngle - 90 + b.stemAngle, b.stem),
  );

/** Where the Ride's bar ends up when its marks are set as told. */
function rideBar({ readings: r, limits }: Ride, m: Match): Vec {
  const tilt = (Math.asin(r.sliderRise / r.sliderAToX) * 180) / Math.PI;
  const post = (m.barHeight.index * r.barPostAToX) / 23 + m.barHeight.rest;
  const slide = (m.barReach.index * r.sliderAToX) / 23 + m.barReach.rest;
  return add([r.crankToBar, r.floorToBar - r.floorToCrank], along(180 - limits.postAngle, post), along(tilt, slide));
}

/** Where the Ride's saddle ends up. */
function rideSaddle({ readings: r, limits }: Ride, m: Match, option: number): Vec {
  const s = m.saddleForeAft[option]!;
  const post = (m.saddleHeight.index * r.seatPostAToX) / 23 + m.saddleHeight.rest;
  return add(
    [-r.crankToSaddle, r.floorToSaddle - r.floorToCrank],
    along(180 - limits.postAngle, post),
    [s.clamp - s.rails, 0],
  );
}

const nearPoint = (actual: Vec, expected: Vec, label: string) => {
  near(actual[0], expected[0], 1e-6, `${label} forward`);
  near(actual[1], expected[1], 1e-6, `${label} up`);
};

test("setting the marks puts the Ride's bar and saddle where the real bike has them", () => {
  let checked = 0;
  const ignored = new Set<string>();
  for (const ride of [estimated, flat, withReadings({ sliderRise: -5, crankToSaddle: 158, seatPostAToX: 259 })]) {
    for (const file of bikes) {
      for (const [size, bike] of file.sizes) {
        for (const saddleHeight of [620, 706, 790]) {
          const m = matchBike(bike, { saddleHeight }, ride);
          const label = `${file.id} ${size} at ${saddleHeight}`;
          const got = rideBar(ride, m);
          const real = bikeBar(bike);
          near(got[0], real[0], 1e-6, `${label} bar forward`);
          // The Ride can't go low enough for some bikes. Up to 0.5 mm of that is ignored.
          if (codes(m).includes("bar-too-high")) assert.ok(got[1] > real[1] + 0.5);
          else if (got[1] !== real[1] && got[1] - real[1] > 1e-6) {
            assert.ok(got[1] - real[1] <= 0.5);
            ignored.add(`${file.id} ${size}`);
          } else near(got[1], real[1], 1e-6, `${label} bar up`);
          m.saddleForeAft.forEach((s, i) => {
            const real = add(along(180 - bike.seatAngle, saddleHeight), [26 - s.setback!, 0]);
            nearPoint(rideSaddle(ride, m, i), real, `${label} saddle`);
          });
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 300);
  assert.deepEqual([...ignored], ["cannondale-supersix-evo 50"]);
});

test("a different crank keeps leg extension and saddle to bar the same", () => {
  const same = matchBike(tarmac54, { saddleHeight: 706 }, estimated);
  const shorter = matchBike(tarmac54, { saddleHeight: 706, rideCrank: 165 }, estimated);
  assert.equal(same.crank, 172.5);

  const saddleA = rideSaddle(estimated, same, 0);
  const saddleB = rideSaddle(estimated, shorter, 0);
  const barA = rideBar(estimated, same);
  const barB = rideBar(estimated, shorter);
  near(barB[0] - saddleB[0], barA[0] - saddleA[0], 1e-6);
  near(barB[1] - saddleB[1], barA[1] - saddleA[1], 1e-6);
  // Saddle to pedal at its furthest point.
  near(Math.hypot(...saddleB) + 165, Math.hypot(...saddleA) + 172.5, 0.05);
  assert.ok(saddleB[1] > saddleA[1], "a shorter crank raises the saddle");
});

test("a handlebar with a longer reach moves the Ride's bar forward by the difference", () => {
  assert.equal(kryptonS.barReach, 80);
  const known = matchBike(kryptonS, { saddleHeight: 706 }, { ...estimated, barReach: 70 });
  const wanted = bikeBar(kryptonS);
  nearPoint(rideBar(estimated, known), [wanted[0] + 10, wanted[1]], "bar");
  assert.ok(!codes(known).includes("bar-reach-unknown"));
});

test("handlebar reach isn't corrected unless it is known on both bikes", () => {
  const wanted = bikeBar(kryptonS);
  for (const [bike, barReach] of [[80, null], [null, 70], [null, null]]) {
    const m = matchBike({ ...kryptonS, barReach: bike! }, { saddleHeight: 706 }, { ...estimated, barReach: barReach! });
    nearPoint(rideBar(estimated, m), wanted, "bar");
    assert.ok(codes(m).includes("bar-reach-unknown"));
  }
});

test("tape measure errors of 2 mm in every reading at once move a result by one mark at most", () => {
  // Tries every combination of readings that are too long and too short.
  const base = matchBike(kryptonS, { saddleHeight: 706 }, estimated);
  const fields = Object.keys(estimated.readings) as (keyof Ride["readings"])[];
  for (let mask = 0; mask < 2 ** fields.length; mask++) {
    const readings = { ...estimated.readings };
    fields.forEach((f, i) => (readings[f] += mask & (1 << i) ? 2 : -2));
    const m = matchBike(kryptonS, { saddleHeight: 706 }, { ...estimated, readings });
    for (const scale of ["barHeight", "barReach", "saddleHeight"] as const) {
      const moved = Math.abs(m[scale].index - base[scale].index);
      assert.ok(moved <= 1, `${scale} moved ${moved} marks`);
    }
  }
});

test("a measured saddle position is used instead of the seatpost setback", () => {
  const X = saddlePosition(kryptonS, 706, 25).X;
  const measured = matchBike(kryptonS, { saddleHeight: 706, saddleX: X }, estimated).saddleForeAft;
  assert.equal(measured.length, 1);
  assert.equal(measured[0]?.setback, null);
  near(measured[0]!.rails, matchBike(kryptonS, { saddleHeight: 706 }, estimated).saddleForeAft[1]!.rails, 1e-9);
});

test("the ends of Zwift's published range are reachable and just past them is not", () => {
  // A bike whose bar centre is exactly at R, S: no stem, no stem clamp.
  const at = (reach: number, stack: number): Bike => ({
    ...kryptonS, reach, stack, stem: 0, stemClampHeight: 0, headsetCover: 0,
  });
  const run = (R: number, S: number) => matchBike(at(R, S), { saddleHeight: 706 }, { ...estimated, barReach: 80 });
  assert.equal(run(381, 559).reachable, true);
  assert.equal(run(490, 758).reachable, true);
  assert.deepEqual(codes(run(370, 559)), ["slider-too-far-back"]);
  assert.deepEqual(codes(run(500, 758)), ["slider-too-far-forward"]);
  assert.deepEqual(codes(run(480, 775)), ["bar-post-too-high"]);
});

test("a bar that is too low keeps its reach and says how much too high it is", () => {
  const bike = bikeOf("specialized-tarmac-sl8", "44");
  const m = matchBike(bike, { saddleHeight: 650 }, estimated);
  const got = rideBar(estimated, m);
  const wanted = bikeBar(bike);
  near(got[0], wanted[0], 1e-6);
  const warning = m.warnings[0];
  assert.equal(warning?.code, "bar-too-high");
  near((warning as { mm: number }).mm, got[1] - wanted[1], 1e-6);
  assert.ok(got[1] > wanted[1]);
  assert.equal(m.reachable, false);
});

test("the saddle's range is checked", () => {
  assert.ok(codes(matchBike(kryptonS, { saddleHeight: 560 }, estimated)).includes("saddle-too-low"));
  assert.ok(codes(matchBike(kryptonS, { saddleHeight: 870 }, estimated)).includes("saddle-too-high"));
});

test("unknown figures give a warning instead of a guess", () => {
  const soloist = matchBike(bikeOf("cervelo-soloist", "54"), { saddleHeight: 706 }, estimated);
  assert.deepEqual(soloist.saddleForeAft, []);
  assert.ok(codes(soloist).includes("setback-unknown"));
  assert.ok(codes(soloist).includes("headset-cover-unknown"));
  const madone = matchBike(bikeOf("trek-madone-sl", "M"), { saddleHeight: 706 }, estimated);
  assert.equal(madone.crank, null);
  assert.ok(codes(madone).includes("crank-unknown"));
  assert.ok(!codes(matchBike(tarmac54, { saddleHeight: 706 }, estimated)).includes("headset-cover-unknown"));
});

test("a saddle that has to slide far on its rails gives a warning", () => {
  const m = matchBike(kryptonS, { saddleHeight: 706, saddleX: 230 }, estimated);
  assert.equal(m.saddleForeAft[0]?.clamp, 0);
  assert.ok(codes(m).includes("rails-far"));
});

test("marks are named from the printed scale", () => {
  const names = [-4, -3, -2, -1, 0, 1, 23, 25].map((i) => toMark(i * 7, 7).name);
  assert.deepEqual(names, ["4 below A", "Thumbs-up", "Smiley", "Crown", "A", "B", "X", "2 above X"]);
  const m = toMark(24, 7);
  assert.equal(m.name, "D");
  assert.equal(m.rest, 3);
});
