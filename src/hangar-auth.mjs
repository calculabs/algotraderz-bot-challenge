import { ROSTER_ENDPOINT } from './roster.mjs';

const pending = 'algotraderz.hangar.pending';
const base64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

export async function hangarRequest(action, body, token) {
  const response = await fetch(new URL('/hangar/' + action, ROSTER_ENDPOINT), {
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Object.assign(new Error('Hangar request failed'), { status: response.status });
  return response.json();
}

export async function signIn(draft) {
  const { clientId, redirectUri } = await hangarRequest('config', {});
  if (new URL(redirectUri).origin !== location.origin) throw new Error('Unexpected redirect');
  const verifier = random(), state = random();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const params = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify',
    state, code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256',
  });
  // Only the single-use challenge and unsaved draft survive the round trip.
  sessionStorage.setItem(pending, JSON.stringify({ state, verifier, draft, at: Date.now() }));
  location.assign('https://discord.com/oauth2/authorize?' + params);
}

export async function finishLogin() {
  const params = new URLSearchParams(location.search);
  if (!params.has('code') && !params.has('error')) return;
  history.replaceState(null, '', location.pathname);
  let draft;
  try {
    const login = JSON.parse(sessionStorage.getItem(pending));
    sessionStorage.removeItem(pending);
    if (!login || login.state !== params.get('state') || Date.now() - login.at > 600000 ||
        (params.has('iss') && params.get('iss') !== 'https://discord.com')) {
      return { message: 'Sign-in expired or could not be verified. Please sign in again.' };
    }
    draft = login.draft;
    if (params.get('error') === 'access_denied') return { draft, message: 'Sign-in canceled. Nothing saved.' };
    const session = await hangarRequest('login', { code: params.get('code'), verifier: login.verifier });
    if (!session.accounts.length) return { draft, message: 'Use /join in Discord first, then sign in again.' };
    return { draft, session };
  } catch {
    return { draft, message: 'Couldn’t sign in. Try again or use /ship in Discord.' };
  }
}
