// Maps a real road bike onto the marks of a Zwift Ride v2.
// This is "Matching formula", version 2, from the project's Linear documents.
//
// Every position is in mm from the centre of the cranks:
//   R forward to the handlebar centre, S up to it,
//   X back to the saddle where it is 80 mm wide, Y up to it.
// Angles are in degrees at the edges of this file and radians inside it.

/** One size of a bike, in its shop build with no spacers. */
export type Bike = {
  stack: number;
  reach: number;
  headAngle: number;
  seatAngle: number;
  stem: number;
  /** Negative points down. */
  stemAngle: number;
  stemClampHeight: number;
  /** Height left above the head tube with no spacers. null = unknown, treated as 0. */
  headsetCover: number | null;
  /** Every seatpost setback the bike can have. More than one if the clamp reverses. null = unknown. */
  setbacks: number[] | null;
  /** null = unknown. */
  crank: number | null;
  /**
   * The handlebar's own reach as brands publish it: bar centre at the stem to the furthest
   * forward point of the bend. This isn't the distance to the hands. null = unknown.
   */
  barReach: number | null;
};

/**
 * The nine ruler readings that calibrate a Ride. The comments give their numbers
 * on the measurement sheet.
 */
export type RideReadings = {
  seatPostAToX: number; // 1
  barPostAToX: number; // 2
  sliderAToX: number; // 3
  floorToCrank: number; // 4
  crankToBar: number; // 5, bar post and slider at A
  floorToBar: number; // 6, bar post and slider at A
  sliderRise: number; // 7, how much higher the bar is at slider X than at slider A
  crankToSaddle: number; // 8, seat post at A, clamp at 0, rails centred
  floorToSaddle: number; // 9, same set-up as 8
};

/** Figures that Zwift publishes for the Ride v2. */
export type RideLimits = {
  /** The seat post and the bar post are parallel. */
  postAngle: number;
  /** Bar centre with the bar post lowest and the slider fully back. */
  barLow: { R: number; S: number };
  /** Bar centre with the bar post highest and the slider fully forward. */
  barHigh: { R: number; S: number };
  /** Vertical height of the saddle above the cranks. */
  saddleY: { min: number; max: number };
  clampScale: number[];
  cranks: number[];
};

export type Ride = {
  readings: RideReadings;
  /** The Ride handlebar's own reach, measured the way brands publish it. null = not measured. */
  barReach: number | null;
  limits: RideLimits;
};

export type Rider = {
  /** From the crank centre along the seat tube to the top of the saddle, on the real bike. */
  saddleHeight: number;
  /** Measured X on the real bike. Better than working it out from the seatpost setback. */
  saddleX?: number;
  /** Crank length set on the Ride. The one nearest to the bike's is used if left out. */
  rideCrank?: number;
};

export type Mark = {
  /** 0 = A, 23 = X, -1 = Crown. */
  index: number;
  name: string;
  /** Millimetres past the mark, for checks only. It is finer than a tape measure, so don't show it. */
  rest: number;
};

export type SaddleForeAft = {
  /** The seatpost setback this answer is for. null if X was measured. */
  setback: number | null;
  clamp: number;
  /** How far to move the saddle on its rails. Positive = back, negative = forward. */
  rails: number;
  /** How much more stretched the rider is if the saddle stays at clamp 0 with the rails centred. */
  stretchIfLeft: number;
};

export type Warning =
  | { code: "bar-too-high" | "bar-post-too-high" | "slider-too-far-back" | "slider-too-far-forward"; mm: number }
  | { code: "saddle-too-low" | "saddle-too-high"; mm: number }
  | { code: "rails-far"; mm: number }
  | { code: "headset-cover-unknown" | "setback-unknown" | "crank-unknown" | "bar-reach-unknown" };

export type Match = {
  /** Where the bar and saddle have to be on the Ride, after the crank and bar reach corrections. */
  target: { R: number; S: number; Y: number };
  crank: number | null;
  barHeight: Mark;
  barReach: Mark;
  saddleHeight: Mark;
  /** One answer per possible seatpost setback. Empty if it is unknown. */
  saddleForeAft: SaddleForeAft[];
  /** false if the Ride can't be set to this position. */
  reachable: boolean;
  warnings: Warning[];
};

/** Marks go from A to X, so there are 23 gaps between them. */
const GAPS = 23;
/** How far the 80 mm wide point of Zwift's saddle sits ahead of the clamp. */
const SADDLE_POINT_AHEAD = 26;
/** Differences up to this many mm outside the Ride's range are ignored. */
const TOLERANCE = 0.5;
/** The clamp positions are 20 mm apart, so the rails never need more than this inside its range. */
const RAILS_NORMAL = 10;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Section 1, bar: where the centre of the handlebar is on the real bike. */
export function barPosition(bike: Bike): { R: number; S: number } {
  const head = rad(bike.headAngle);
  const up = (bike.headsetCover ?? 0) + bike.stemClampHeight / 2;
  const rise = rad(90 - bike.headAngle + bike.stemAngle);
  return {
    R: bike.reach - up * Math.cos(head) + bike.stem * Math.cos(rise),
    S: bike.stack + up * Math.sin(head) + bike.stem * Math.sin(rise),
  };
}

/** Section 1, saddle: where the saddle is on the real bike, for one seatpost setback. */
export function saddlePosition(bike: Bike, saddleHeight: number, setback: number): { X: number; Y: number } {
  const seat = rad(bike.seatAngle);
  const Y = saddleHeight * Math.sin(seat);
  return { X: Y / Math.tan(seat) + setback - SADDLE_POINT_AHEAD, Y };
}

/** Section 3: turn the nine readings into the Ride's own geometry. */
export function calibrate({ readings: r, limits }: Ride) {
  return {
    seatStep: r.seatPostAToX / GAPS,
    postStep: r.barPostAToX / GAPS,
    slideStep: r.sliderAToX / GAPS,
    tilt: Math.asin(r.sliderRise / r.sliderAToX),
    postAngle: rad(limits.postAngle),
    barAtA: { R: r.crankToBar, S: r.floorToBar - r.floorToCrank },
    saddleAtA: { X: r.crankToSaddle, Y: r.floorToSaddle - r.floorToCrank },
  };
}

type Calibration = ReturnType<typeof calibrate>;

/** Section 4: how far to move the slider and the bar post from A, in mm along each part. */
export function solveBar(c: Calibration, R: number, S: number): { slide: number; post: number } {
  const a = R - c.barAtA.R;
  const b = S - c.barAtA.S;
  const k = Math.sin(c.postAngle + c.tilt);
  return {
    slide: (a * Math.sin(c.postAngle) + b * Math.cos(c.postAngle)) / k,
    post: (b * Math.cos(c.tilt) - a * Math.sin(c.tilt)) / k,
  };
}

/** Section 6: millimetres along a scale to the nearest mark plus what is left over. */
export function toMark(mm: number, step: number): Mark {
  const index = Math.round(mm / step);
  return { index, name: markName(index), rest: mm - index * step };
}

function markName(index: number): string {
  if (index > GAPS) return `${index - GAPS} above X`;
  if (index >= 0) return String.fromCharCode(65 + index);
  return ["Crown", "Smiley", "Thumbs-up"][-index - 1] ?? `${-index} below A`;
}

const nearest = (options: number[], wanted: number) =>
  options.reduce((best, option) => (Math.abs(option - wanted) < Math.abs(best - wanted) ? option : best));

/** The settings that put a Zwift Ride v2 in the same position as the bike. */
export function matchBike(bike: Bike, rider: Rider, ride: Ride): Match {
  const { limits } = ride;
  const c = calibrate(ride);
  const warnings: Warning[] = [];

  // Section 2: with a different crank, move the saddle and bar together along the
  // seat line, so that leg extension and saddle to bar stay the same.
  const crank = rider.rideCrank ?? (bike.crank === null ? null : nearest(limits.cranks, bike.crank));
  const longer = bike.crank === null || crank === null ? 0 : bike.crank - crank;
  const crankX = longer * Math.cos(rad(bike.seatAngle));
  const crankY = longer * Math.sin(rad(bike.seatAngle));

  // The target is the rider's reach to the hoods, so make up for any difference between the
  // two handlebars' own reach. This assumes hoods of about the same length on both bikes.
  // Without both figures there is nothing to compare, and the bar centre is matched instead.
  const barReachKnown = bike.barReach !== null && ride.barReach !== null;
  const barReachDifference = barReachKnown ? bike.barReach! - ride.barReach! : 0;

  const bar = barPosition(bike);
  const R = bar.R + barReachDifference - crankX;
  const S = bar.S + crankY;
  const Y = rider.saddleHeight * Math.sin(rad(bike.seatAngle)) + crankY;

  // Section 4, and the limits from section 8.
  const low = solveBar(c, limits.barLow.R, limits.barLow.S);
  const high = solveBar(c, limits.barHigh.R, limits.barHigh.S);
  let { slide, post } = solveBar(c, R, S);
  if (post < low.post) {
    // The bar can't go low enough. Keep the reach and accept the extra height.
    post = low.post;
    slide = (R - c.barAtA.R + post * Math.cos(c.postAngle)) / Math.cos(c.tilt);
    const tooHigh = c.barAtA.S + slide * Math.sin(c.tilt) + post * Math.sin(c.postAngle) - S;
    if (tooHigh > TOLERANCE) warnings.push({ code: "bar-too-high", mm: tooHigh });
  }
  if (post > high.post + TOLERANCE) warnings.push({ code: "bar-post-too-high", mm: post - high.post });
  if (slide < low.slide - TOLERANCE) warnings.push({ code: "slider-too-far-back", mm: low.slide - slide });
  if (slide > high.slide + TOLERANCE) warnings.push({ code: "slider-too-far-forward", mm: slide - high.slide });
  if (Y < limits.saddleY.min - TOLERANCE) warnings.push({ code: "saddle-too-low", mm: limits.saddleY.min - Y });
  if (Y > limits.saddleY.max + TOLERANCE) warnings.push({ code: "saddle-too-high", mm: Y - limits.saddleY.max });
  const reachable = warnings.length === 0;

  // Section 5.
  const seat = (Y - c.saddleAtA.Y) / Math.sin(c.postAngle);
  const foreAft = (X: number, setback: number | null): SaddleForeAft => {
    const back = X + crankX - c.saddleAtA.X - seat * Math.cos(c.postAngle);
    const clamp = nearest(limits.clampScale, -back);
    return { setback, clamp, rails: back + clamp, stretchIfLeft: -back };
  };
  const saddleForeAft =
    rider.saddleX !== undefined
      ? [foreAft(rider.saddleX, null)]
      : (bike.setbacks ?? []).map((setback) => foreAft(saddlePosition(bike, rider.saddleHeight, setback).X, setback));

  const rails = Math.max(0, ...saddleForeAft.map((s) => Math.abs(s.rails)));
  if (rails > RAILS_NORMAL + TOLERANCE) warnings.push({ code: "rails-far", mm: rails });
  if (bike.headsetCover === null) warnings.push({ code: "headset-cover-unknown" });
  if (saddleForeAft.length === 0) warnings.push({ code: "setback-unknown" });
  if (bike.crank === null) warnings.push({ code: "crank-unknown" });
  if (!barReachKnown) warnings.push({ code: "bar-reach-unknown" });

  return {
    target: { R, S, Y },
    crank,
    barHeight: toMark(post, c.postStep),
    barReach: toMark(slide, c.slideStep),
    saddleHeight: toMark(seat, c.seatStep),
    saddleForeAft,
    reachable,
    warnings,
  };
}
