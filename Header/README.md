# Header — the top bar of every screen

**5 packages** for the controls that sit across the top of the app: clock, search, language, notifications and theme.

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
| `header-clock` | One app-wide clock from a configured IANA time zone plus a ±720-minute offset, ticking aligned to the minute/second boundary. |
| `header-global-search` | Header search box: one scorer shared by all modules (exact > prefix > contains, weighted by field), AND semantics across words. |
| `header-language-switcher` | Flag language switcher: 11 locales drawn as inline SVG flags, endonym labels, RTL support. |
| `header-notification-center` | The bell: notifications derived from live data instead of a table, with stable per-item keys and per-viewer read marks. |
| `header-theme-mode` | Day/night switch plus the customer-selectable background palette, applied as `data-theme` + `data-palette` attributes. |
