# Data — storage, sync, files and audit

**7 packages** for the data layer that every module sits on: records, realtime updates, offline writes, files, audit trail,
backup and error reporting.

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
| `data-records-store` | One-table JSONB record store: every module's documents in one table keyed by workspace/app/module/id, paged reads, delta pulls. |
| `data-realtime-sync` | Realtime sync done safely: events are treated as hints to re-read, delta pulls move the cursor only after the data is applied. |
| `data-pending-queue` | Offline write queue: writes are kept in browser storage when the server is unreachable and retried only on network failures. |
| `data-file-storage` | Private-bucket file storage: object paths mirror the record key, signed URLs are minted on demand. |
| `data-audit-log` | Append-only audit trail writer: an entry never fails the write it describes, secrets are redacted, bulk values summarised. |
| `data-backup-restore` | Whole-workspace JSON export and restore: secrets blanked, demo rows excluded, a format marker rejects foreign files. |
| `data-client-errors` | Best-effort browser error reporting: capped per page load, deduplicated by fingerprint, noise filtered. |
