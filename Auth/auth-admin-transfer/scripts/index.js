/**
 * auth-admin-transfer — bootstrap a new system with a known test admin, then hand that
 * admin over to the real owner from the System Settings page.
 *
 * A new system starts with owner@example.com as admin for continuous testing, and the
 * admin page's system settings can transfer admin privileges to another account.
 *
 * The rule the whole package exists to keep: **exactly one super admin, always.**
 * The seat is never empty (nobody can lock the owner out of their own system) and never
 * doubled (two people silently editing each other's permissions). The database enforces
 * that with a partial unique index; this module is the client half — validation before the
 * call, and one error→message mapping so no two screens word a refusal differently.
 *
 * The transfer itself happens in ONE server-side transaction (`transfer_super_admin`).
 * Doing it as two client calls — demote me, promote them — leaves the system with zero
 * admins if the second call fails. See reference/schema.sql.
 */

/** The account every new system starts on, so testing never waits on the client. */
export const BOOTSTRAP_ADMIN_EMAIL = 'owner@example.com';

/** Refusals this module can produce. One list, so UI and audit log agree. */
export const TRANSFER_REASONS = [
  'not_super_admin',      // the caller does not hold the seat
  'target_required',      // no target typed
  'target_invalid',       // not an email
  'target_is_self',       // handing the seat to yourself
  'confirmation_mismatch',// the typed confirmation does not equal the target email
  'target_not_found',     // no such account in this system
  'target_inactive',      // account exists but is disabled
  'network',
  'unknown',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (v) => String(v ?? '').trim().toLowerCase();
export const isValidEmail = (v) => EMAIL_PATTERN.test(normalizeEmail(v));

/** True while the system is still on the development bootstrap account. */
export const isBootstrapAdmin = (user) =>
  !!user && normalizeEmail(user.email) === BOOTSTRAP_ADMIN_EMAIL;

/**
 * Only the sitting super admin may hand the seat on. A plain `role === 'ADMIN'` is NOT
 * enough: a system can have several admins but only one seat, and letting any admin move
 * it means any admin can demote the owner.
 */
export const canTransfer = (user) => !!user && user.isActive !== false && user.isSuperAdmin === true;

/**
 * Maps a thrown error to one of TRANSFER_REASONS. The server raises named conditions
 * (see reference/schema.sql); anything unrecognised stays `unknown` rather than being
 * guessed at, so a new server error is visible instead of mislabelled.
 */
export function classifyTransferError(err) {
  const message = String((err && (err.message || err.error_description)) || '');
  const hit = TRANSFER_REASONS.find((r) => r !== 'unknown' && r !== 'network' && message.includes(r));
  if (hit) return hit;
  if (err && (err.status === 0 || /fetch|network|timeout|offline/i.test(message))) return 'network';
  return 'unknown';
}

/** One mapping from reason to i18n key, so two screens cannot word the same refusal differently. */
export function messageKey(reason) {
  return `admin.transfer.err.${TRANSFER_REASONS.includes(reason) ? reason : 'unknown'}`;
}

/**
 * Client-side checks. Runs before the call so an obvious typo never reaches the server —
 * but it is a convenience, not the gate: `transfer_super_admin` re-checks every one of
 * these with the caller's real identity, which the browser cannot forge.
 *
 * @param {object} input
 * @param {string} input.targetEmail   the account receiving the seat
 * @param {string} input.confirmEmail  retyped by the admin, must match exactly
 * @param {string} input.currentEmail  the signed-in admin's own email
 * @returns {{ok:true, email:string}|{ok:false, reason:string}}
 */
export function validateTransfer({ targetEmail, confirmEmail, currentEmail } = {}) {
  const email = normalizeEmail(targetEmail);
  if (!email) return { ok: false, reason: 'target_required' };
  if (!isValidEmail(email)) return { ok: false, reason: 'target_invalid' };
  if (email === normalizeEmail(currentEmail)) return { ok: false, reason: 'target_is_self' };
  // Retyping the address is the whole safety net on an irreversible action: once the seat
  // moves, only the new holder can move it back.
  if (normalizeEmail(confirmEmail) !== email) return { ok: false, reason: 'confirmation_mismatch' };
  return { ok: true, email };
}

/**
 * @param {object} opts
 * @param {{rpc:(fn:string, args:object)=>Promise<{data:any,error:any}>}} opts.db
 *        Supabase-shaped adapter. Two methods are used: `rpc` and nothing else, so the
 *        same module runs on any backend that can expose two stored procedures.
 * @param {()=>object} [opts.user]   returns the signed-in user ({email, isSuperAdmin, isActive})
 * @param {(entry:object)=>void} [opts.audit]
 */
export function createAdminTransfer(opts = {}) {
  const { db, user = () => null, audit = () => {} } = opts;
  const me = () => user() || {};

  const log = (action, label, extra) => {
    try { audit({ module: 'admin', action, label, actor: normalizeEmail(me().email) || null, ...extra }); }
    catch { /* auditing must never break the operation it is recording */ }
  };

  return {
    BOOTSTRAP_ADMIN_EMAIL,
    canTransfer: () => canTransfer(me()),
    isBootstrapAdmin: () => isBootstrapAdmin(me()),
    messageKey,

    /** Accounts the seat can be handed to — active, not the current holder. */
    async listCandidates() {
      const { data, error } = await db.rpc('list_admin_candidates', {});
      if (error) throw error;
      const mine = normalizeEmail(me().email);
      return (data || []).filter((c) => normalizeEmail(c.email) !== mine);
    },

    /**
     * Hands the super-admin seat over. Returns a result object rather than throwing, so the
     * caller renders a message instead of writing a try/catch per screen.
     *
     * @returns {Promise<{ok:true, from:string, to:string}|{ok:false, reason:string}>}
     */
    async transfer({ targetEmail, confirmEmail } = {}) {
      const currentEmail = normalizeEmail(me().email);

      if (!canTransfer(me())) {
        log('denied', 'not_super_admin');
        return { ok: false, reason: 'not_super_admin' };
      }

      const checked = validateTransfer({ targetEmail, confirmEmail, currentEmail });
      if (!checked.ok) {
        log('denied', checked.reason);
        return checked;
      }

      try {
        const { data, error } = await db.rpc('transfer_super_admin', {
          p_target_email: checked.email,
          p_confirm_email: checked.email,
        });
        if (error) throw error;
        log('transfer', 'super_admin', { to: checked.email });
        return { ok: true, from: currentEmail, to: checked.email, receipt: data ?? null };
      } catch (err) {
        const reason = classifyTransferError(err);
        log('denied', reason, { to: checked.email });
        return { ok: false, reason };
      }
    },
  };
}

export default createAdminTransfer;
