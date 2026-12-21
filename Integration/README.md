# Integration — connections to outside services

**6 packages** for outbound connections: AI, translation, Google Drive, GitHub, Cloudflare and webhooks.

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
| `integration-cloud-translate` | On-demand translation of content (titles, comments, categories); the original is stored with its language and translations are cached. |
| `integration-cloudflare-kv` | Snapshot storage in Cloudflare KV: token verification, put/get/delete on one key, 25 MiB limit handling. |
| `integration-gemini-ai` | Admin-entered AI API key sealed at rest with AES-256-GCM (PBKDF2-derived key), shown masked. |
| `integration-github-backup` | Snapshot backup to a file in a GitHub repository, with UTF-8-safe base64 and correct handling of the file `sha`. |
| `integration-google-drive` | Per-task Google Drive file exchange using a GIS token client that reuses a live token before asking the user. |
| `integration-webhook-connector` | Outbound eventing: a BroadcastChannel bus so dashboards on one origin hear each other's events, plus webhook delivery. |
