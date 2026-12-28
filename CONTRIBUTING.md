# Add or correct a bike

Each bike is one file in `data/bikes`, named `brand-model.yaml`. Copy an existing file and change the values. All lengths are in mm and angles in degrees.

| Field | Meaning |
| -- | -- |
| `name`, `short`, `year`, `build` | Which bike and which shop build |
| `stem_angle` | Negative points down |
| `stem_clamp_height` | How much of the steerer the stem covers |
| `headset_cover` | Height that remains with no spacers. `null` if unknown |
| `assumed` | Which of the three values above are assumptions |
| `brand_checked` | `true` only if every size was compared with the brand's own figures |
| `bar_reach` | The handlebar's published reach, not the distance to the hoods. Optional, `null` if unknown |
| `seatpost_setback` | How far the saddle clamp sits behind the seat tube line. A list such as `[15, 25]` if the clamp reverses. Negative means in front. `null` if unknown |
| `sources` | Links to the pages used |
| `note` | Optional short explanation |
| `sizes` | `size`, `stack`, `reach`, `head_angle`, `seat_angle`, `stem`, `bar_width`, `crank` (`null` if unknown), and `seatpost_setback` or `bar_reach` if they differ by size |

Put names, builds and sizes in quotes. List sizes from smallest to largest.

## Rules for the data

- Use the stock shop build.
- Type the figures by hand from the brand's page, a manual or a measured bike, and link the source.
- Add numbers only: no brand photos, logos, drawings, charts or marketing text.
- Don't copy from other geometry databases.
- Use `null` for anything you can't find. Don't guess.

## Check it

```
npm install
npm test
npm run match -- brand-model 54 706
```

## Licence

By adding or correcting bike data, you agree to share it under [CC BY 4.0](data/bikes/LICENSE), and you confirm that you typed the figures yourself from the source you linked. Anyone can then reuse the data if they give credit.

The code is all rights reserved for now, so please open an issue before proposing a code change.
