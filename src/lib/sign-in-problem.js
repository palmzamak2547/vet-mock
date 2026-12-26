// Only the sign-in wall asks for this, so it is not part of the first download (lib/chula.js is).
import { CHULA_REFUSAL_MARK } from './chula.js';

/**
 * Which plain-language problem a sign-in error is. Takes an Error, an auth-js
 * error, or the error/error_description pair of an OAuth return URL.
 */
export function signInProblem(error, { online = true } = {}) {
  if (!error) return null;
  const code = String(error.code || error.error_code || error.error || '').toLowerCase();
  const text = `${error.message || ''} ${error.error_description || ''} ${error.description || ''}`;
  if (text.includes(CHULA_REFUSAL_MARK) || /chula_only|chula_member_required|database error saving new user/i.test(text)) return 'not-chula';
  if (code === 'identity_already_exists' || /already (been )?linked|identity_already_exists/i.test(text)) return 'identity-taken';
  if (code === 'manual_linking_disabled' || /manual linking/i.test(text)) return 'linking-off';
  if (code === 'access_denied' || /cancel|closed|dismiss|popup_closed|user denied|access_denied/i.test(`${code} ${text}`)) return 'cancelled';
  if (!online || /failed to fetch|networkerror|network request failed|load failed/i.test(text)) return 'offline';
  if (/refresh token|session.*(expired|missing|not found)|jwt expired/i.test(text)) return 'expired';
  return 'unknown';
}
