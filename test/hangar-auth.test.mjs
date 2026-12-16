import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { finishLogin, signIn } from '../src/hangar-auth.mjs';

const origin = 'https://board.example', pathname = '/challenge/';
const draft = { key: 'preview', ship: { hull: 'oracle', canopy: 'jade' } };

async function start(t) {
  const storage = new Map(), exchanges = [];
  let authorize;
  const browser = {
    location: { origin, pathname, assign: url => { authorize = new URL(url); } },
    sessionStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: key => storage.get(key) ?? null,
      removeItem: key => storage.delete(key),
    },
    history: { replaceState: (_state, _title, path) => {
      assert.equal(path, pathname);
      browser.location.search = '';
    } },
  };
  for (const [key, value] of Object.entries(browser)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname === '/hangar/config') return Response.json({ clientId: '123', redirectUri: origin + pathname });
    assert.equal(url.pathname, '/hangar/login');
    assert.equal(browser.location.search, '');
    exchanges.push(JSON.parse(init.body));
    return Response.json({ accounts: [{ slot: 1 }], token: 'session' });
  });
  await signIn(draft);
  assert.equal(authorize.origin + authorize.pathname, 'https://discord.com/oauth2/authorize');
  const params = authorize.searchParams;
  assert.equal(params.get('scope'), 'identify');
  assert.equal(params.get('code_challenge_method'), 'S256');
  assert.equal(params.has('code_verifier'), false);
  const callback = new URLSearchParams({ iss: authorize.origin, state: params.get('state'), code: 'code' });
  const finish = () => {
    browser.location.search = '?' + callback;
    return finishLogin();
  };
  return { storage, exchanges, callback, finish, params };
}

test('Discord sign-in restores a draft and consumes the matching PKCE verifier once', async t => {
  const { storage, exchanges, finish, params } = await start(t);
  const result = await finish();
  assert.deepEqual(result.draft, draft);
  assert.equal(result.session.token, 'session');
  assert.equal(storage.size, 0);
  assert.equal(exchanges[0].code, 'code');
  assert.equal(createHash('sha256').update(exchanges[0].verifier).digest('base64url'), params.get('code_challenge'));
  assert.equal((await finish()).session, undefined);
  assert.equal(exchanges.length, 1);
});

for (const field of ['state', 'iss', 'error']) {
  test('no exchange on Discord callback with invalid ' + field, async t => {
    const { callback, exchanges, finish } = await start(t);
    callback.set(field, field === 'error' ? 'access_denied' : 'invalid');
    const result = await finish();
    assert.equal(result.session, undefined);
    if (field === 'error') assert.deepEqual(result.draft, draft);
    assert.equal(exchanges.length, 0);
  });
}
