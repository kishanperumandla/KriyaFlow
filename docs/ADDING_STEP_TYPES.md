# Adding a new activity type

Example: a `breathing-pattern` step (inhale/hold/exhale cycles for N rounds).

1. **Schema**: in `src/domain/schema.ts` add a Zod object with `type: z.literal('breathing-pattern')`
   and its fields, and add it to the `stepSchema` union.
2. **Registry**: in `src/domain/stepTypes.ts` add an entry to `stepTypes` with
   `label`, `timeLimitMs`, `isComplete` and `estimate`. TypeScript will refuse to compile until you do.
   The engine needs no change: it only asks the registry.
3. **Defaults**: in `src/domain/practiceOps.ts` add the new type to `newStep()` so the editor can create it.
4. **Editor UI**: in `app/practice/edit/[id].tsx` add the type to `typeOptions` and render its fields.
5. **Session UI** (only if it needs a special display): in `app/session.tsx` extend the `body` switch.
6. **Tests**: add engine tests in `__tests__/session.test.ts`.

Existing saved practices are unaffected. If you change an existing field's shape, bump `SCHEMA_VERSION`
and add a migration step in `src/storage/migrations.ts`.

If the activity plays extra sounds during the step (for example guided breathing), add a cue id to the
library and have the step runner call `audio.play(id)`; the cue manager already prevents overlaps.
