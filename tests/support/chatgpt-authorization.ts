import { createHash, randomUUID } from 'node:crypto';
import { get } from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { expect } from 'vitest';
import type { ProviderWorkbench } from './provider-workbench';
import { json } from './workbench-server.mjs';

const signing = await generateKeyPair('RS256');
const publicKey = { ...(await exportJWK(signing.publicKey)), kid: 'test-key' };

export function openCallback(url: URL) {
  expect(url.protocol).toBe('http:');
  expect(url.hostname).toBe('127.0.0.1');
  return new Promise<number | undefined>((resolve, reject) => {
    get(url, { signal: AbortSignal.timeout(5000) }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
}

const provider = '/model-providers/openai';
export function connect(app: ProviderWorkbench, body: object, providerId = 'openai') {
  return app.api('/model-providers/' + providerId + '/authorization', json('POST', body));
}
export function cancel(app: ProviderWorkbench, id: string) {
  return app.api(provider + '/authorization', json('DELETE', { id }));
}
export function submit(app: ProviderWorkbench, id: string, url: URL | string) {
  return app.api(provider + '/authorization/callback', json('POST', { id, url: String(url) }));
}
export function disconnect(app: ProviderWorkbench) { return app.api(provider, { method: 'DELETE' }); }
export async function state(app: ProviderWorkbench) { return (await app.api('/model-providers')).json(); }
export async function login(app: ProviderWorkbench, options: { invalidNonce?: boolean; catalog?: () => Response | Promise<Response>; tokenStatus?: number; tokenError?: string; networkFailure?: boolean; scope?: string } = {}) {
  const id = randomUUID();
  expect((await connect(app, { id })).status).toBe(200);
  await expect.poll(async () => (await state(app)).authorization?.url).toBeTruthy();
  const authorization = new URL((await state(app)).authorization.url);
  const callback = new URL(authorization.searchParams.get('redirect_uri')!);
  callback.search = new URLSearchParams({
    code: 'test-code', state: authorization.searchParams.get('state')!, client_id: 'oaiapp_test',
  }).toString();
  app.upstream.respond = async request => {
    const { url } = request;
    if (url === 'https://auth.openai.com/.well-known/jwks.json') return Response.json({ keys: [publicKey] });
    if (url === 'https://api.openai.com/v1/models') {
      if (options.catalog) return options.catalog();
      return Response.json({ models: [
        { slug: 'gpt-6-luna', display_name: '账号可用模型', visibility: 'list' },
        { slug: 'not-in-sdk', display_name: '未知模型', visibility: 'list' },
      ] });
    }
    expect(url).toBe('https://auth.openai.com/api/accounts/oauth/token');
    const body = new URLSearchParams(await request.text());
    expect(body.get('redirect_uri')).toBe(authorization.searchParams.get('redirect_uri'));
    expect(createHash('sha256').update(body.get('code_verifier')!).digest('base64url')).toBe(authorization.searchParams.get('code_challenge'));
    if (options.networkFailure) return null;
    if (options.tokenStatus) return Response.json({ error: { code: options.tokenError } }, { status: options.tokenStatus });
    const identity = await new SignJWT({ nonce: options.invalidNonce ? 'wrong' : authorization.searchParams.get('nonce') })
      .setProtectedHeader({ alg: 'RS256', kid: publicKey.kid }).setIssuer('https://auth.openai.com')
      .setAudience('oaiapp_test').setSubject('test-account').setExpirationTime('1h').sign(signing.privateKey);
    return Response.json({ access_token: 'private-access', refresh_token: 'private-refresh', id_token: identity,
      expires_in: 3600, scope: options.scope ?? 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct' });
  };
  return { id, callback };
}
