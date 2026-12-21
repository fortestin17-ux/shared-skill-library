# Platform — cross-cutting runtime pieces

**3 packages** used by almost every feature: date/time picking, unsaved-changes protection and translation.

## Structure of every package

```
<package-name>/
  SKILL.md      description (frontmatter name/description) + porting guide: API, wiring, pitfalls already solved
  package.json  name, version, "test" script
  CHANGELOG.md  change history
  scripts/      framework-free ESM library, no dependencies, no DOM access on import
  reference/    extra detail (schema, SQL, pitfalls) that SKILL.md points to
  tests/        runnable node:test tests
```

**How to use:** read the package's `SKILL.md`, copy `scripts/index.js` into your project, then pass in
`store`, `now`, `t`, etc. through the `createX({...})` factory (see the Wiring section of SKILL.md).
Run the tests with `node --test tests/*.test.mjs`.


## Packages

| Package | What it does |
|---|---|
| `platform-date-time-picker` | Self-drawn deadline picker replacing `<input type="datetime-local">`, with month and weekday names in the app's chosen language. |
| `platform-dirty-guard` | "Unsaved changes" guard for screens made of many independent cards: per-card dirty state against a committed baseline and an aggregate count. |
| `platform-i18n-engine` | Translation runtime: `{{var}}` interpolation, a language fallback chain that never prints a raw key, lazily loaded languages. |
