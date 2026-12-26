// ============================================================
// /api/profile-picture — a student's own picture, kept private.
// ============================================================
// Every call needs a signed-in Chula account (a member, api/_lib/chula-gate.js);
// a guest, or an account that is not the university's, gets nothing, whether
// the wall is on or off.
//
//   GET    ?users=<id>,<id>  signed, minutes-lived links to the pictures of up
//                            to 60 accounts: a shown picture for any member, a
//                            hidden one only for its owner (and the admin). The
//                            database decides who sees what (profile_pictures_for,
//                            supabase/migrations/20261116120000_profile_pictures.sql).
//   POST                     the student's new picture, as 'b64:' + base64 (the
//                            edge in front of these functions damages raw
//                            non-ASCII bytes). Judged by its bytes and redrawn
//                            here (api/_lib/profile-picture-image.js); the
//                            upload itself is never stored.
//   POST   ?report=<id>      reports another member's shown picture.
//   DELETE                   removes the student's picture: back to the ready-made one.
//
// Storage is the private bucket the library uses, under profile-pictures/, at a
// key this function makes up (a random id; never the account id, never the
// file's name). A picture is read only through /api/library-blob with a link
// minted here, and only by the callers above. Nothing here is shared publicly:
// no share card, link cover or preview reads this function.
import { createHash, randomUUID } from 'node:crypto';
import { chulaGate, CHULA_REQUIRED, SIGNIN_REQUIRED } from './_lib/chula-gate.js';
import { limitCaller, sendRateLimitFailure } from './_lib/rate-limit.js';
import { backendConfig, signedRpc } from './_lib/app-backend.js';
import { mintBlobToken } from './_lib/blob-token.js';
import { r2Config, writeObject } from './_lib/r2.js';
import { remakePicture, PICTURE_LIMITS } from './_lib/profile-picture-image.js';
import { readEncodedBytes } from './_lib/body.js';

export const RATES = Object.freeze({
  read: { max: 300, windowMs: 10 * 60 * 1000 },
  // Uploads and removals together: a student trying pictures for a while is
  // fine; a script replacing one every few seconds is not.
  write: { max: 12, windowMs: 60 * 60 * 1000 },
  report: { max: 30, windowMs: 60 * 60 * 1000 },
});
export const MAX_ACCOUNTS = 60;
// Base64 of the largest picture accepted, its 'b64:' prefix and a little slack.
const MAX_BODY_CHARS = Math.ceil(PICTURE_LIMITS.maxBytes / 3) * 4 + 16;
// Links live on fixed windows so a picture asked for twice in one window gets
// the same address, between 5 and 20 minutes; each answer carries its expiry
// and the browser keeps a link no longer than that.
const WINDOW_SEC = 900;
const GRACE_SEC = 300;
// Which picture a link leads to, without its storage key: the owner's device keeps a copy of their own picture
// and fetches it again only when this is another one.
const pictureId = (key) => createHash('sha256').update(String(key)).digest('base64url').slice(0, 16);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(body));
}

async function postgrest(name, args, token, env, fetchImpl) {
  const { url, key } = backendConfig(env);
  if (!url || !key) return { status: 503, data: null };
  const response = await fetchImpl(`${url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    redirect: 'error',
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8000),
  });
  return { status: response.status, data: response.ok ? await response.json() : null };
}

export function createHandler({
  env = process.env,
  fetchImpl = fetch,
  gate = null, // tests only: a stand-in for the Chula gate
  limit = limitCaller,
  rpc = (name, args, token) => postgrest(name, args, token, env, fetchImpl),
  signed = (name, purpose, data, token) => signedRpc(name, purpose, data, token, env),
  store = (method, key, opts) => writeObject(method, key, { ...opts, bucket: r2Config(env).bucket, env, fetchImpl }),
  remake = remakePicture,
  now = () => Date.now(),
  makeKey = () => `profile-pictures/${randomUUID()}.webp`,
  log = console,
} = {}) {
  const bucket = () => r2Config(env).bucket;
  // A link and the moment it stops working (ms), so the browser keeps it no longer.
  const link = (key, userId) => {
    const nowSec = Math.floor(now() / 1000);
    const expiresAtSec = (Math.floor(nowSec / WINDOW_SEC) + 1) * WINDOW_SEC + GRACE_SEC;
    const token = mintBlobToken(
      { storage_bucket: bucket(), storage_key: key, mime: 'image/webp', status: 'restricted', file_name: 'picture.webp' },
      { expiresAtSec, env, now: now(), user: userId },
    );
    // expiresIn (seconds left) lets the browser count from its own clock, so a
    // phone whose clock is off neither keeps a dead link nor re-asks at once.
    return token ? { url: `/api/library-blob?t=${token.t}&s=${token.s}`, expiresAt: expiresAtSec * 1000, expiresIn: expiresAtSec - nowSec } : null;
  };
  // Removes a stored picture. A failure leaves the object behind, so it is
  // logged with its key and the reason; the student's answer does not change.
  const discard = async (key, why) => {
    let reason;
    try {
      if (await store('DELETE', key)) return true;
      reason = 'storage did not accept the delete';
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error);
    }
    log.error(`[profile-picture] could not remove ${key} (${why}): ${reason}`);
    return false;
  };
  const ownRow = async (who) => {
    const asked = await rpc('profile_pictures_for', { p_users: [who.userId] }, who.token);
    if (asked.status === 404) return { missing: true };
    if (!Array.isArray(asked.data)) return { failed: true };
    return { row: asked.data[0] || null };
  };

  return async function handler(req, res) {
    const method = req.method;
    if (!['GET', 'POST', 'DELETE'].includes(method)) return send(res, 405, { error: 'method_not_allowed' });
    const url = new URL(req.url, 'http://localhost');

    let who;
    try {
      who = gate ? await gate(req) : await chulaGate(req, { env, fetchImpl });
    } catch {
      return send(res, 503, { error: 'backend-unavailable' });
    }
    if (!who.ok) return send(res, who.status, who.body);
    // A university account only, wall or no wall.
    if (!who.userId || !who.token) return send(res, SIGNIN_REQUIRED.status, SIGNIN_REQUIRED.body);
    if (who.member !== true) return send(res, CHULA_REQUIRED.status, CHULA_REQUIRED.body);

    const report = url.searchParams.get('report');
    // Removing is not counted: it is cheap, repeats harmlessly, and account
    // deletion relies on it after a student has tried several pictures.
    if (method !== 'DELETE') {
      const route = method === 'GET' ? 'read' : report !== null ? 'report' : 'write';
      const rate = RATES[route];
      const limited = await limit(req, who, `profile-picture-${route}`, rate.max, rate.windowMs);
      if (!limited.ok) return sendRateLimitFailure(res, limited);
    }

    try {
      if (method === 'GET') {
        const ids = [...new Set(String(url.searchParams.get('users') || '').split(',').filter(Boolean))];
        if (ids.length === 0 || ids.length > MAX_ACCOUNTS || !ids.every((id) => UUID.test(id))) return send(res, 400, { error: 'bad_users' });
        const asked = await rpc('profile_pictures_for', { p_users: ids }, who.token);
        // Before the migration: nobody has a picture yet, so everyone keeps the ready-made one.
        if (asked.status === 404) return send(res, 200, { pictures: {}, ready: false });
        if (!Array.isArray(asked.data)) return send(res, 502, { error: 'database_unavailable' });
        const pictures = {};
        for (const row of asked.data) {
          if (!UUID.test(row?.user_id)) continue;
          if (!row.picture_key) {
            // The owner's own account under the admin's block, with no picture.
            if (row.blocked === true && row.user_id === who.userId) pictures[row.user_id] = { url: null, state: 'blocked' };
            continue;
          }
          const shown = row.picture_state === 'shown';
          // Hidden pictures reach only their owner (and the admin): the database
          // already filtered, and the owner is the one who needs to see which.
          const address = link(row.picture_key, who.userId);
          if (!address) return send(res, 503, { error: 'storage_not_configured' });
          pictures[row.user_id] = { url: address.url, expiresAt: address.expiresAt, expiresIn: address.expiresIn, id: pictureId(row.picture_key), state: shown ? 'shown' : row.picture_state };
        }
        return send(res, 200, { pictures, ready: true });
      }

      if (method === 'POST' && report !== null) {
        if (!UUID.test(report)) return send(res, 400, { error: 'bad_user' });
        if (report === who.userId) return send(res, 400, { error: 'own_picture' });
        const asked = await rpc('report_profile_picture', { p_owner: report }, who.token);
        if (asked.status === 404) return send(res, 503, { error: 'not_ready' });
        if (!asked.data || typeof asked.data !== 'object') return send(res, 502, { error: 'database_unavailable' });
        return send(res, 200, { reported: asked.data.reported === true, hidden: asked.data.hidden === true });
      }

      if (method === 'DELETE') {
        const own = await ownRow(who);
        if (own.missing) return send(res, 503, { error: 'not_ready' });
        if (own.failed) return send(res, 502, { error: 'database_unavailable' });
        if (!own.row) return send(res, 200, { ok: true, removed: false });
        const result = await signed('set_profile_picture', 'profile-picture', { user_id: who.userId, key: null }, who.token);
        if (result?.ok !== true) return send(res, 502, { error: 'database_unavailable' });
        if (result.previous_key) await discard(result.previous_key, 'removed');
        return send(res, 200, { ok: true, removed: true });
      }

      // POST: a new picture.
      const body = await readEncodedBytes(req, MAX_BODY_CHARS);
      if (body?.tooLarge) return send(res, 413, { error: 'too_large' });
      if (!body) return send(res, 415, { error: 'not_picture' });
      const own = await ownRow(who);
      if (own.missing) return send(res, 503, { error: 'not_ready' });
      if (own.failed) return send(res, 502, { error: 'database_unavailable' });
      // The admin's block outlives the picture: refused before anything is stored.
      if (own.row?.blocked === true || own.row?.picture_state === 'hidden_admin') return send(res, 403, { error: 'refused' });
      const made = await remake(body.bytes);
      if (!made.ok) {
        const status = made.reason === 'too_large' ? 413 : made.reason === 'too_many_pixels' ? 422 : 415;
        return send(res, status, { error: made.reason });
      }
      const key = makeKey();
      if (!(await store('PUT', key, { body: made.bytes, mime: 'image/webp' }).catch(() => false))) {
        return send(res, 503, { error: 'storage_unavailable' });
      }
      let result;
      try {
        result = await signed('set_profile_picture', 'profile-picture', { user_id: who.userId, key }, who.token);
      } catch (error) {
        await discard(key, 'not saved');
        throw error;
      }
      if (result?.ok !== true) {
        await discard(key, 'not saved');
        return send(res, result?.reason === 'refused' ? 403 : 502, { error: result?.reason === 'refused' ? 'refused' : 'database_unavailable' });
      }
      if (result.previous_key && result.previous_key !== key) await discard(result.previous_key, 'replaced');
      const address = link(key, who.userId);
      return send(res, 200, { url: address?.url || null, expiresAt: address?.expiresAt || null, expiresIn: address?.expiresIn || null, id: pictureId(key), state: 'shown' });
    } catch {
      return send(res, 502, { error: 'database_unavailable' });
    }
  };
}

export default createHandler();
