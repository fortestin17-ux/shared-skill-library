# Auth — sign-in and multi-company access

**6 packages** that cover getting into the app and knowing which company and permissions you have once you are in.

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
| `auth-company-routing` | Multi-company (multi-tenant) routing on one deployment and one domain: the company is chosen by the URL path `/c/{slug}`. |
| `auth-email-login` | Email + password sign-in, including classification of failures (bad credentials / rate limited / network / unknown) so the user sees the right message. |
| `auth-google-oauth` | "Sign in with Google": builds an exact redirect URL from the live origin (avoids `redirect_uri_mismatch`) and reads the returned session. |
| `auth-password-recovery` | Forgot-password flow: the request answers the same whether or not the account exists; reads the recovery fragment before the app consumes it. |
| `auth-role-guard` | Runtime permission check `can(user, module, action)` with the manager rule and a display role. |
| `auth-admin-transfer` | A new system starts on `owner@example.com` for testing; System Settings hands that super-admin seat to the real owner, in one transaction, with exactly one seat enforced by the database. |
