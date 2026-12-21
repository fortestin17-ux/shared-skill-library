# System Settings — "Transfer admin privileges"

Where it lives: **Admin page → System Settings → Ownership**, visible only when
`ADMIN.canTransfer()` is true. Not in a user-management list: moving the seat is a
different act from editing an account, and putting it next to "Edit user" invites a
misclick on something irreversible.

## 1. Handover banner

Shown on every admin screen while `ADMIN.isBootstrapAdmin()` is true. The point is that a
system cannot be quietly shipped still owned by the development account.

```html
<div class="banner banner-warn" id="bootstrapAdminBanner" hidden>
  <span data-i18n="admin.transfer.bootstrapNotice">
    This system is still owned by the development account. Transfer admin privileges to the
    owner before handover.
  </span>
  <button class="btn btn-sm" onclick="UI.go('settings/ownership')" data-i18n="admin.transfer.open">
    Open ownership settings
  </button>
</div>
```

## 2. Panel

```html
<section class="card" id="ownershipCard">
  <h2 data-i18n="admin.transfer.title">Admin privileges</h2>
  <p class="muted" data-i18n="admin.transfer.intro">
    Exactly one account holds admin ownership of this system. Transferring it removes your
    own ownership immediately — only the new owner can transfer it back.
  </p>

  <div class="field">
    <label data-i18n="admin.transfer.current">Current owner</label>
    <output id="adminCurrentEmail" class="form-input" readonly></output>
  </div>

  <div class="field">
    <label data-i18n="admin.transfer.target">Transfer to</label>
    <select class="form-input" id="adminTargetSelect" onchange="onPickCandidate(this.value)"></select>
  </div>

  <div class="field">
    <label data-i18n="admin.transfer.confirm">Retype the new owner's email to confirm</label>
    <input class="form-input" id="adminConfirmEmail" type="email" autocomplete="off"
           data-i18n-placeholder="admin.transfer.confirmPh" placeholder="Enter the email address again">
    <div class="form-error" id="adminTransferErr"></div>
  </div>

  <button class="btn btn-danger" id="adminTransferBtn" onclick="onTransfer()" disabled
          data-i18n="admin.transfer.submit">Transfer admin privileges</button>

  <h3 data-i18n="admin.transfer.history">Transfer history</h3>
  <table class="table" id="adminTransferLog"><tbody></tbody></table>
</section>
```

`#adminTargetSelect` is filled from `ADMIN.listCandidates()`. The hidden
`targetEmail` passed to `transfer()` is the selected option's value; the admin types the
same address into `#adminConfirmEmail`. The button stays disabled until the two match —
that mismatch is also re-checked on the server, so a tampered DOM gains nothing.

## 3. After a successful transfer

The caller has just demoted themselves. Do not keep the cached role:

```js
await reloadCurrentUser();   // or supabase.auth.refreshSession() then re-read get_my_access()
UI.go('dashboard');
```

Leaving the admin page rendered afterwards shows controls that every subsequent call
rejects, which reads as a broken system rather than a completed handover.

## 4. i18n keys

| Key | English |
|---|---|
| `admin.transfer.title` | Admin privileges |
| `admin.transfer.intro` | Exactly one account holds admin ownership… |
| `admin.transfer.current` | Current owner |
| `admin.transfer.target` | Transfer to |
| `admin.transfer.confirm` | Retype the new owner's email to confirm |
| `admin.transfer.confirmPh` | Enter the email address again |
| `admin.transfer.submit` | Transfer admin privileges |
| `admin.transfer.history` | Transfer history |
| `admin.transfer.done` | Admin privileges transferred to {{to}} |
| `admin.transfer.open` | Open ownership settings |
| `admin.transfer.bootstrapNotice` | This system is still owned by the development account… |
| `admin.transfer.err.not_super_admin` | Only the current owner can transfer admin privileges. |
| `admin.transfer.err.target_required` | Choose the account to transfer to. |
| `admin.transfer.err.target_invalid` | Enter a valid email address. |
| `admin.transfer.err.target_is_self` | You already hold admin privileges. |
| `admin.transfer.err.confirmation_mismatch` | The confirmation does not match the selected account. |
| `admin.transfer.err.target_not_found` | No account with that email exists in this system. |
| `admin.transfer.err.target_inactive` | That account is disabled. Activate it first. |
| `admin.transfer.err.network` | Cannot reach the server. Check your connection. |
| `admin.transfer.err.unknown` | Something went wrong. The transfer did not happen. |

Translate into every language the system declares (see `i18n-language-audit`); an untranslated
refusal on an irreversible action is where people guess and press anyway.

## 5. Handover checklist

1. The owner's account exists and is **active** — a transfer to an inactive account is refused.
2. The owner has signed in at least once (the profile row is created on first sign-in).
3. Transfer, then confirm `admin_transfer_log` holds the row.
4. Sign in as the owner and verify they can reach System Settings.
5. The dev account is now `MANAGER`. Deactivate it, or leave it active only if the client
   agreed to ongoing support — ask, do not assume.
