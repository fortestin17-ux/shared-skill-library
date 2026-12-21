---
name: auth-admin-transfer
description: Bootstrap a new system on a known development admin so testing never waits on the client, then hand that super-admin seat to the real owner from System Settings — one seat enforced by the database, one server-side transaction, a retyped-email confirmation, and an audit row per handover. Use when starting a new system, building the admin page's System Settings, or changing who owns a dashboard.
---

# Bootstrap admin + transferring the seat

> **When developing a new system: initially set the admin to `owner@example.com` for
> continuous testing, and implement a feature in the admin page's system settings to allow
> transferring admin privileges to another account.**

## 1. Why both halves are required

A development admin without a handover is a backdoor: the dev account still owns the
client's live system. A handover without a development admin means every test cycle waits
for the client to log in and grant something. The directive asks for both because each one
is what makes the other safe.

The seat is therefore **temporary by design**. Shipping is not done until it has moved.

## 2. The invariant

**Exactly one super admin, always.** Never zero (nobody can lock the owner out of their own
system), never two (two people silently editing each other's permissions).

It is held by a partial unique index, not by application code:

```sql
create unique index profiles_one_super_admin
  on app.profiles (is_super_admin) where is_super_admin;
```

Every qualifying row holds `true`, so uniqueness over the partial index means at most one.
A later refactor cannot quietly drop it the way it can drop an `if`.

## 3. `role = 'ADMIN'` is not the seat

A system may have several admins; it has one **super admin**, flagged by
`is_super_admin`. Only the seat holder can move the seat. If any `ADMIN` could, then any
admin could demote the owner — which is the thing the whole feature exists to prevent.

## 4. API

| Member | Notes |
|---|---|
| `BOOTSTRAP_ADMIN_EMAIL` | `owner@example.com` |
| `isBootstrapAdmin()` | true while the system is still on the dev account — drive the "not handed over yet" banner off this |
| `canTransfer()` | `isSuperAdmin && isActive`; UI-only, the server re-checks |
| `listCandidates()` | active accounts that are not the current holder |
| `transfer({targetEmail, confirmEmail})` | `{ok:true, from, to}` or `{ok:false, reason}` — returns, never throws |
| `validateTransfer(...)` / `classifyTransferError(err)` / `messageKey(reason)` | exported pure |

Reasons: `not_super_admin · target_required · target_invalid · target_is_self ·
confirmation_mismatch · target_not_found · target_inactive · network · unknown`.

## 5. Wiring

```js
import { createAdminTransfer } from './skills/auth-admin-transfer/index.js';

const ADMIN = createAdminTransfer({
  db: supabase,                      // only `.rpc()` is used
  user: () => S.currentUser,         // {email, isSuperAdmin, isActive}
  audit: (e) => AUDIT.push(e),
});

async function onTransfer() {
  const r = await ADMIN.transfer({
    targetEmail:  $('#adminTargetEmail').value,
    confirmEmail: $('#adminConfirmEmail').value,
  });
  if (!r.ok) return toast.warn(t(ADMIN.messageKey(r.reason)));
  // The caller has just demoted themselves: re-read the session, do not trust cached role.
  await reloadCurrentUser();
  toast.ok(t('admin.transfer.done', { to: r.to }));
}
```

Run `reference/schema.sql` first (replace `app` with your schema). `reference/ui.md` has the
Settings panel markup and the i18n keys.

## 6. Pitfalls already solved

1. **Demote-then-promote as two client calls.** If the second fails the system has zero
   admins and no account left that can repair it. One `SECURITY DEFINER` transaction.
2. **Promoting before demoting** inside that transaction trips the unique index. Clear the
   old holder first — the index is checked per statement.
3. **A plain UPDATE on `is_super_admin`.** An admin who can write the column never needs the
   transfer flow; they just promote themselves. A trigger blocks the column for every caller
   but the `SECURITY DEFINER` functions.
4. **Two admins pressing Transfer at once.** `SELECT … FOR UPDATE` on both rows serialises
   them; without it the seat can be handed to two people in one instant.
5. **A bootstrap that can reclaim the seat.** The trigger fires only while *no* super admin
   exists, so once handed over the dev account can never take a live system back.
6. **Re-pointing `bootstrap_admin_email` on an existing system.** The seed is
   `on conflict do nothing`.
7. **No confirmation on an irreversible act.** Once the seat moves, only the new holder can
   move it back. The admin retypes the target address; a dropdown alone is one misclick.
8. **Trusting the cached role after a successful transfer.** The caller has just demoted
   *themselves*. Re-read the session, or the UI shows admin controls that every call rejects.
9. **Shipping while still on the dev account.** `isBootstrapAdmin()` exists so the admin page
   can say so in a banner, loudly, until the handover happens.

## 7. Reference

- `reference/schema.sql` — tables, the unique index, bootstrap trigger, `transfer_super_admin`, grants, RLS.
- `reference/ui.md` — System Settings panel, i18n keys, the handover checklist.
