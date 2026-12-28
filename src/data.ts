// Reads the YAML files in data/ and rejects anything that can't be right.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parse } from "yaml";
import type { Bike, Ride, RideReadings } from "./match.ts";

export type BikeFile = {
  id: string;
  name: string;
  year: number;
  build: string;
  /** Which of the stem and headset values are assumptions. */
  assumed: string[];
  sizes: Map<string, Bike>;
};

export type RideFile = Ride & {
  /** false while the readings are estimates. */
  measured: boolean;
};

const DATA = join(import.meta.dirname, "..", "data");

type Raw = Record<string, unknown>;

/** Collects every problem in a file, so a contributor sees them all at once. */
class Checker {
  problems: string[] = [];

  number(raw: Raw, field: string, min: number, max: number, where = ""): number {
    const value = raw[field];
    if (typeof value !== "number" || !(value >= min && value <= max)) {
      this.problems.push(`${where}${field} must be a number from ${min} to ${max}, not ${JSON.stringify(value)}`);
      return NaN;
    }
    return value;
  }

  numberOrNull(raw: Raw, field: string, min: number, max: number, where = ""): number | null {
    return raw[field] === null ? null : this.number(raw, field, min, max, where);
  }

  text(raw: Raw, field: string, where = ""): string {
    const value = raw[field];
    if (typeof value !== "string" || value.trim() === "") {
      this.problems.push(`${where}${field} must be text in quotes, not ${JSON.stringify(value)}`);
      return "";
    }
    return value;
  }

  list(raw: Raw, field: string): unknown[] {
    const value = raw[field];
    if (Array.isArray(value)) return value;
    this.problems.push(`${field} must be a list`);
    return [];
  }

  setbacks(value: unknown, where = ""): number[] | null {
    if (value === null) return null;
    const list = Array.isArray(value) ? value : [value];
    if (list.length === 0 || !list.every((v) => typeof v === "number" && v >= -40 && v <= 40)) {
      this.problems.push(`${where}seatpost_setback must be null, or one or more numbers from -40 to 40`);
      return null;
    }
    return list as number[];
  }

  done(file: string) {
    if (this.problems.length > 0) throw new Error(`${file}:\n  - ${this.problems.join("\n  - ")}`);
  }
}

const isRaw = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

const ASSUMABLE = ["stem_angle", "stem_clamp_height", "headset_cover"];

export function parseBike(yaml: string, id: string): BikeFile {
  const raw: unknown = parse(yaml);
  if (!isRaw(raw)) throw new Error(`${id}: the file must be a list of fields`);
  const c = new Checker();

  const name = c.text(raw, "name");
  c.text(raw, "short");
  const year = c.number(raw, "year", 1990, 2100);
  const build = c.text(raw, "build");
  const stemAngle = c.number(raw, "stem_angle", -30, 30);
  const stemClampHeight = c.number(raw, "stem_clamp_height", 20, 60);
  const headsetCover = c.numberOrNull(raw, "headset_cover", 0, 50);
  const assumed = c.list(raw, "assumed").map(String);
  for (const field of assumed) {
    if (!ASSUMABLE.includes(field)) c.problems.push(`assumed can only list ${ASSUMABLE.join(", ")}, not ${field}`);
  }
  if (typeof raw["brand_checked"] !== "boolean") c.problems.push("brand_checked must be true or false");
  const sources = c.list(raw, "sources");
  if (sources.length === 0) c.problems.push("sources needs at least one link");
  for (const source of sources) {
    if (typeof source !== "string" || !source.startsWith("https://")) {
      c.problems.push(`each source must be an https link, not ${JSON.stringify(source)}`);
    }
  }
  const bikeBarReach = "bar_reach" in raw ? c.numberOrNull(raw, "bar_reach", 50, 120) : null;
  const bikeSetbacks = c.setbacks(raw["seatpost_setback"]);

  const sizes = new Map<string, Bike>();
  const rows = c.list(raw, "sizes");
  if (rows.length === 0) c.problems.push("sizes needs at least one size");
  let previous: Bike | undefined;
  for (const row of rows) {
    if (!isRaw(row)) {
      c.problems.push("each size must be a list of fields");
      continue;
    }
    const size = c.text(row, "size", "a size's ");
    const where = `size ${size}: `;
    const bike: Bike = {
      stack: c.number(row, "stack", 400, 750, where),
      reach: c.number(row, "reach", 300, 480, where),
      headAngle: c.number(row, "head_angle", 65, 78, where),
      seatAngle: c.number(row, "seat_angle", 70, 80, where),
      stem: c.number(row, "stem", 40, 160, where),
      stemAngle,
      stemClampHeight,
      headsetCover,
      setbacks: "seatpost_setback" in row ? c.setbacks(row["seatpost_setback"], where) : bikeSetbacks,
      crank: c.numberOrNull(row, "crank", 140, 190, where),
      barReach: "bar_reach" in row ? c.numberOrNull(row, "bar_reach", 50, 120, where) : bikeBarReach,
    };
    c.number(row, "bar_width", 300, 520, where);
    if (sizes.has(size)) c.problems.push(`${where}listed twice`);
    if (previous && !(bike.stack > previous.stack && bike.reach > previous.reach)) {
      c.problems.push(`${where}stack and reach must both be larger than the size before it`);
    }
    sizes.set(size, bike);
    previous = bike;
  }

  c.done(id);
  return { id, name, year, build, assumed, sizes };
}

export function parseRide(yaml: string, id: string): RideFile {
  const raw: unknown = parse(yaml);
  if (!isRaw(raw) || !isRaw(raw["readings"]) || !isRaw(raw["published"])) {
    throw new Error(`${id}: the file needs readings and published figures`);
  }
  const c = new Checker();
  const r = raw["readings"];
  const readings: RideReadings = {
    seatPostAToX: c.number(r, "seat_post_a_to_x", 100, 400),
    barPostAToX: c.number(r, "bar_post_a_to_x", 50, 300),
    sliderAToX: c.number(r, "slider_a_to_x", 50, 300),
    floorToCrank: c.number(r, "floor_to_crank", 200, 350),
    crankToBar: c.number(r, "crank_to_bar", 300, 480),
    floorToBar: c.number(r, "floor_to_bar", 750, 1000),
    sliderRise: c.number(r, "slider_rise", -30, 30),
    crankToSaddle: c.number(r, "crank_to_saddle", 50, 300),
    floorToSaddle: c.number(r, "floor_to_saddle", 700, 1000),
  };
  const p = raw["published"];
  const numbers = (field: string, count?: number): number[] => {
    const value = c.list(p, field);
    if (value.length === 0 || (count !== undefined && value.length !== count) || !value.every(Number.isFinite)) {
      c.problems.push(`${field} must be a list of ${count ?? "one or more"} numbers`);
    }
    return value as number[];
  };
  const range = (field: string): [number, number] => {
    const [min = NaN, max = NaN] = numbers(field, 2);
    return [min, max];
  };
  const [reachLow, reachHigh] = range("bar_reach");
  const [stackLow, stackHigh] = range("bar_stack");
  const [saddleLow, saddleHigh] = range("saddle_y");
  const limits = {
    postAngle: c.number(p, "post_angle", 65, 80),
    barLow: { R: reachLow, S: stackLow },
    barHigh: { R: reachHigh, S: stackHigh },
    saddleY: { min: saddleLow, max: saddleHigh },
    clampScale: numbers("clamp_scale"),
    cranks: numbers("cranks"),
  };
  const barReach = c.numberOrNull(raw, "bar_reach", 50, 120);
  if (typeof raw["measured"] !== "boolean") c.problems.push("measured must be true or false");
  c.done(id);
  return { measured: raw["measured"] === true, readings, barReach, limits };
}

export function loadBikes(): BikeFile[] {
  const folder = join(DATA, "bikes");
  return readdirSync(folder)
    .filter((file) => file.endsWith(".yaml"))
    .sort()
    .map((file) => parseBike(readFileSync(join(folder, file), "utf8"), basename(file, ".yaml")));
}

export function loadRide(): RideFile {
  return parseRide(readFileSync(join(DATA, "ride", "zwift-ride-v2.yaml"), "utf8"), "zwift-ride-v2");
}
