# Expert — export and output

**2 packages** for getting work out of the system as documents.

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
| `export-pdf-print` | Print-to-PDF without a PDF library, using the browser's own renderer (correct for Korean, Vietnamese, Arabic, etc.). |
| `export-word-doc` | Downloadable Word document built from HTML, with the Office namespaces Word needs to open it as a real document. |
