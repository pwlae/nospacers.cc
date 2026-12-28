# No Spacers

Works out which marks to set on a Zwift Ride v2 to get the riding position of a real road bike.

This is only the calculation so far. There is no website yet.

## Try it

You need [Node.js](https://nodejs.org) 22.18 or later.

```
npm install
npm run match -- argon-18-krypton S 706
```

The last number is the saddle height in mm, from the crank centre along the seat tube, as you would set it on that bike. Run `npm run match` on its own to list the bikes and sizes.

## What is compared

- **The bike** as the manufacturer sells it, with all its stock parts and no spacers under the stem.
- **The Zwift Ride v2** as it comes, including its saddle.
- **The same pedals on both**, Shimano 105 SPD-SL. They cancel out, so they aren't in the calculation.

## What is matched: your reach to the hoods

Riders spend most of their time with their hands on the hoods, so the target is the reach from the saddle to the hoods, not to the bar.

Brands rarely publish hood measurements. The reach to the hoods is worked out from the bar position plus the handlebar's published reach, assuming that the hoods are about the same length on both bikes.

**For now, results match the bar centre instead**, because the Ride's handlebar reach hasn't been measured yet. Each result says which one it used.

## How good the answer is

The answer is the nearest mark, as a starting point to finish by feel. One mark is about 7 mm at the bar and 12 mm at the saddle.

- **The Ride's marks are still estimates.** Zwift doesn't publish where they sit. Nine readings from a real Ride will replace them in `data/ride/zwift-ride-v2.yaml`.
- **Tape measure errors:** 2 mm in every reading at once moves a result by one mark at most.
- **Headset cover:** most brands don't publish its height, so the real bar can be up to about 10 mm higher. That can move bar height by one or two marks.
- **Handlebar reach:** while it's unknown for the bike or the Ride, your hands could be about 10 mm out.
- **Saddle:** the forward/back setting assumes that both saddles are shaped like Zwift's.
- **Not matched:** hood length, hood shape and angle, bar width, and comfort. The Ride has no setting for them.

## Add a bike

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

**Bike data** in `data/bikes` is shared under [CC BY 4.0](data/bikes/LICENSE): anyone can reuse it if they credit No Spacers. **Everything else** is all rights reserved. See [LICENSE](LICENSE).

No Spacers isn't affiliated with or endorsed by Zwift or any bike brand.
