# Architecture overview

```
 generator (pure fn of seed+level)         locale catalogs (ICU)
            │                                      │
            ▼                                      ▼
   ExerciseInstance JSON ──────────────► renderers: render-web (HTML/KaTeX), render-pdf (M2)
            │      │                               ▲
            │      └── figure spec ──► figures ────┘ (SVG)
            ▼
   verify: invariants + independent oracle + determinism + variety + golden files
```

## Packages

- **core**: `ExerciseInstance` types, `defineExercise`/`generate`, `Rng` (xmur3 seed hash into mulberry32), exact
  rational arithmetic, `pickRationalDistractors`, `checkAnswer`.
- **i18n**: `Catalog` over `intl-messageformat`. Missing keys throw; no silent English fallback inside a key.
- **figures**: `renderSvg(FigureSpec)`: grid, axes, clipped lines, segments, labelled points. Pure and deterministic.
- **verify**: `fuzz`, `checkInvariants`, `variety`, `checkDeterminism`. Used by every pack's tests.
- **render-web**: single-page HTML exam with inline SVG; KaTeX via CDN in M0.
- **cli**: `exammaker list | generate | exam`.
- **packs/math-basics**: generators, `locales/en.json`, `locales/es.json`, tests and independent oracles.

Planned: `render-pdf`, `export` (GIFT/Moodle, QTI, JSONL), `template-dsl` (YAML tier).

## Determinism

An instance id is `${generator}/L${level}/${seed}/${index}`; the RNG is seeded with that whole string. Changing
the hash, the PRNG, the order in which a generator consumes randomness, or its parameter ranges changes what a
published seed produces. Golden files in `test/golden/` make such changes visible in review; treat them as a
versioning event.

## Verification model

The generator builds problems answer-first, so its own answer is exact by construction. That is not trusted:
each pack has an oracle that parses or brute-forces the stored `params` by another route, and fuzzing runs
thousands of seeds per level. `packages/verify/test` contains meta-tests proving the harness rejects broken
generators.

## Runtime

M0 runs TypeScript directly with `tsx`; packages point `main` at `src/`. A build step (tsup or tsc project
references) arrives with the first published package.
