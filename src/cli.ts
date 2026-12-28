// npm run match -- <bike> <size> <saddle height in mm>
import { loadBikes, loadRide } from "./data.ts";
import { matchBike, type Warning } from "./match.ts";

const bikes = loadBikes();
const [id, size, height] = process.argv.slice(2);
const file = bikes.find((b) => b.id === id);
const bike = file?.sizes.get(size ?? "");
const saddleHeight = Number(height);

if (!file || !bike || !(saddleHeight >= 400 && saddleHeight <= 1000)) {
  console.error("Usage: npm run match -- <bike> <size> <saddle height in mm>");
  console.error("Saddle height is from the crank centre along the seat tube, as you would set it on that bike.\n");
  for (const b of bikes) console.error(`  ${b.id}: ${[...b.sizes.keys()].join(", ")}`);
  process.exit(1);
}

const ride = loadRide();
const match = matchBike(bike, { saddleHeight }, ride);

// Tape measures and published figures aren't good to a millimetre, so the settings are the
// nearest marks and every other length is rounded to 5 mm.
const roughly = (value: number) => Math.round(Math.abs(value) / 5) * 5;
const mm = (value: number) => (roughly(value) === 0 ? "a few mm" : `about ${roughly(value)} mm`);

function explain(w: Warning): string {
  switch (w.code) {
    case "bar-too-high":
      return `The Ride can't go low enough. The bar will be ${mm(w.mm)} too high.`;
    case "bar-post-too-high":
      return `The bar post would have to go ${mm(w.mm)} above its highest position.`;
    case "slider-too-far-back":
      return `The bar would have to go ${mm(w.mm)} further back than the slider allows.`;
    case "slider-too-far-forward":
      return `The bar would have to go ${mm(w.mm)} further forward than the slider allows.`;
    case "saddle-too-low":
      return `The saddle would have to go ${mm(w.mm)} below its lowest position.`;
    case "saddle-too-high":
      return `The saddle would have to go ${mm(w.mm)} above its highest position.`;
    case "rails-far":
      return `The saddle has to slide ${mm(w.mm)} on its rails. Check that it can.`;
    case "headset-cover-unknown":
      return "The headset cover height isn't known. The real bar could be up to about 10 mm higher.";
    case "setback-unknown":
      return "The seatpost setback isn't known, so there is no saddle forward/back setting.";
    case "crank-unknown":
      return "The bike's crank length isn't known. Use the crank you would ride.";
    case "bar-reach-unknown":
      return "This matches the bar centre, not your reach to the hoods, because handlebar reach isn't known for both bikes. Your hands could be about 10 mm out.";
  }
}

console.log(`${file.name} ${file.year}, size ${size}, saddle height ${saddleHeight} mm\n`);
if (match.crank !== null) console.log(`Crank          ${match.crank} mm`);
console.log(`Bar height     ${match.barHeight.name}`);
console.log(`Bar reach      ${match.barReach.name}`);
console.log(`Saddle height  ${match.saddleHeight.name}`);
for (const s of match.saddleForeAft) {
  const rails = roughly(s.rails) === 0 ? "rails centred" : `saddle ${mm(s.rails)} ${s.rails > 0 ? "back" : "forward"}`;
  const which = match.saddleForeAft.length > 1 ? `  (seatpost setback ${s.setback} mm)` : "";
  console.log(`Saddle clamp   ${s.clamp}, ${rails}${which}`);
}

const notes = match.warnings.map(explain);
if (!match.warnings.some((w) => w.code === "bar-reach-unknown")) {
  notes.unshift("This matches your reach to the hoods, assuming hoods of about the same length on both bikes.");
}
if (file.assumed.length > 0) notes.push(`Assumed, not published: ${file.assumed.join(", ").replaceAll("_", " ")}.`);
notes.push("Settings are the nearest marks. Even on a measured Ride they can be one mark out, so finish by feel.");
if (!ride.measured) notes.push("The Ride's marks are estimates until a real Ride is measured.");
console.log(`\n${notes.map((n) => `- ${n}`).join("\n")}`);
