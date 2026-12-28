# No Spacers

Works out which marks to set on a Zwift Ride v2 to get the riding position of a real road bike. That mapping is the whole scope for now. Don't add other features unless asked.

## Read first

The project documents are in Linear, not in this public repository: team `Nospacers` (NOS), project `No Spacers` (P-NOS-1). Start with "Product spec". "Matching formula" (version 2) is what `src/match.ts` implements. If you can't reach Linear, say so. Don't guess a formula or a rule.

## Rules

1. **Baseline:** a stock bike with no spacers under the stem, against a stock Zwift Ride v2, with the same pedals on both. Still count any headset cover that can't be removed.
2. **Target:** the rider's reach to the hoods, worked out as bar centre plus the handlebar's published reach. Say so plainly wherever results are shown. While either reach is unknown, the bar centre is matched, and the result must say that.
3. **Marks, not millimetres:** results are the nearest printed mark. Keep full precision inside the calculation and round once, at the end. Never claim millimetre precision.
4. **Unknown stays unknown:** use `null` and show a warning. Don't fill in a guess.
5. **Bike data is YAML**, one file per bike, following the rules in `CONTRIBUTING.md`.
6. If the formula looks wrong, report it. Don't change it quietly.

## Code

- `src/match.ts`: the calculation. No dependencies and no file access.
- `src/data.ts`: reads and checks the YAML files.
- `src/cli.ts`: prints the settings for one bike.
- `data/ride/zwift-ride-v2.yaml`: the Ride's calibration. The readings are estimates while `measured` is `false`.

```
npm install
npm run typecheck
npm test
npm run match -- argon-18-krypton S 706
```

Node runs the TypeScript directly, so there is no build step.
