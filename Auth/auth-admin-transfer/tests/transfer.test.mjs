import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOOTSTRAP_ADMIN_EMAIL,
  canTransfer,
  classifyTransferError,
  createAdminTransfer,
  isBootstrapAdmin,
  messageKey,
  normalizeEmail,
  validateTransfer,
} from '../scripts/index.js';

const OWNER = { email: 'Owner@Example.com', isSuperAdmin: true, isActive: true };
const TARGET = 'owner@petclinic.com.au';

/** Minimal Supabase-shaped stub: records calls, returns whatever it is told to. */
function stubDb(handler) {
  const calls = [];
  return {
    calls,
    rpc(fn, args) {
      calls.push({ fn, args });
      return Promise.resolve(handler(fn, args));
    },
  };
}

test('the bootstrap address is the one the directive names', () => {
  assert.equal(BOOTSTRAP_ADMIN_EMAIL, 'owner@example.com');
});

test('isBootstrapAdmin ignores the casing the provider happens to return', () => {
  assert.equal(isBootstrapAdmin(OWNER), true);
  assert.equal(isBootstrapAdmin({ email: 'owner@petclinic.com.au' }), false);
  assert.equal(isBootstrapAdmin(null), false);
});

test('an ADMIN who does not hold the seat cannot move it', () => {
  assert.equal(canTransfer({ role: 'ADMIN', isSuperAdmin: false, isActive: true }), false);
  assert.equal(canTransfer({ isSuperAdmin: true, isActive: true }), true);
  assert.equal(canTransfer({ isSuperAdmin: true, isActive: false }), false);
  assert.equal(canTransfer(null), false);
});

test('validateTransfer refuses each bad shape with its own reason', () => {
  const base = { currentEmail: OWNER.email };
  const r = (o) => validateTransfer({ ...base, ...o }).reason;

  assert.equal(r({ targetEmail: '', confirmEmail: '' }), 'target_required');
  assert.equal(r({ targetEmail: 'not-an-email', confirmEmail: 'not-an-email' }), 'target_invalid');
  assert.equal(r({ targetEmail: OWNER.email, confirmEmail: OWNER.email }), 'target_is_self');
  assert.equal(r({ targetEmail: TARGET, confirmEmail: 'typo@petclinic.com.au' }), 'confirmation_mismatch');

  const ok = validateTransfer({ ...base, targetEmail: `  ${TARGET.toUpperCase()} `, confirmEmail: TARGET });
  assert.deepEqual(ok, { ok: true, email: TARGET });
});

test('a successful transfer sends the normalised address and reports both ends', async () => {
  const db = stubDb(() => ({ data: { ok: true }, error: null }));
  const audit = [];
  const ADMIN = createAdminTransfer({ db, user: () => OWNER, audit: (e) => audit.push(e) });

  const res = await ADMIN.transfer({ targetEmail: ` ${TARGET.toUpperCase()}`, confirmEmail: TARGET });

  assert.equal(res.ok, true);
  assert.equal(res.to, TARGET);
  assert.equal(res.from, 'owner@example.com');
  assert.deepEqual(db.calls[0], {
    fn: 'transfer_super_admin',
    args: { p_target_email: TARGET, p_confirm_email: TARGET },
  });
  assert.equal(audit.at(-1).action, 'transfer');
});

test('a caller without the seat never reaches the server', async () => {
  const db = stubDb(() => ({ data: null, error: null }));
  const ADMIN = createAdminTransfer({ db, user: () => ({ email: 'staff@x.com', isSuperAdmin: false }) });

  const res = await ADMIN.transfer({ targetEmail: TARGET, confirmEmail: TARGET });

  assert.deepEqual(res, { ok: false, reason: 'not_super_admin' });
  assert.equal(db.calls.length, 0, 'a refused transfer must not burn an RPC call');
});

test('a mistyped confirmation never reaches the server either', async () => {
  const db = stubDb(() => ({ data: null, error: null }));
  const ADMIN = createAdminTransfer({ db, user: () => OWNER });

  const res = await ADMIN.transfer({ targetEmail: TARGET, confirmEmail: 'owner@petclinic.com' });

  assert.equal(res.reason, 'confirmation_mismatch');
  assert.equal(db.calls.length, 0);
});

test('server refusals come back as reasons, not as thrown errors', async () => {
  for (const reason of ['target_not_found', 'target_inactive', 'not_super_admin']) {
    const db = stubDb(() => ({ data: null, error: new Error(`${reason}: refused`) }));
    const ADMIN = createAdminTransfer({ db, user: () => OWNER });
    const res = await ADMIN.transfer({ targetEmail: TARGET, confirmEmail: TARGET });
    assert.deepEqual(res, { ok: false, reason }, reason);
  }
});

test('an unrecognised server error stays unknown rather than being guessed at', () => {
  assert.equal(classifyTransferError(new Error('deadlock detected')), 'unknown');
  assert.equal(classifyTransferError({ message: 'Failed to fetch', status: 0 }), 'network');
  assert.equal(classifyTransferError(new Error('target_inactive')), 'target_inactive');
});

test('messageKey maps every reason, and anything else to unknown', () => {
  assert.equal(messageKey('target_inactive'), 'admin.transfer.err.target_inactive');
  assert.equal(messageKey('made_up'), 'admin.transfer.err.unknown');
});

test('listCandidates never offers the seat holder themselves', async () => {
  const db = stubDb(() => ({
    data: [
      { id: '1', email: 'Owner@Example.com' },
      { id: '2', email: TARGET },
    ],
    error: null,
  }));
  const ADMIN = createAdminTransfer({ db, user: () => OWNER });

  const list = await ADMIN.listCandidates();

  assert.deepEqual(list.map((c) => c.email), [TARGET]);
});

test('a throwing audit sink does not break the transfer it records', async () => {
  const db = stubDb(() => ({ data: { ok: true }, error: null }));
  const ADMIN = createAdminTransfer({
    db,
    user: () => OWNER,
    audit: () => { throw new Error('audit backend down'); },
  });

  const res = await ADMIN.transfer({ targetEmail: TARGET, confirmEmail: TARGET });
  assert.equal(res.ok, true);
});

test('normalizeEmail is total', () => {
  assert.equal(normalizeEmail(null), '');
  assert.equal(normalizeEmail('  A@B.C '), 'a@b.c');
});
