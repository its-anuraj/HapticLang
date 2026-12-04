import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';

let cachedJwksUrl: string | null = null;
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(jwksUrl: string) {
  if (cachedJwks && cachedJwksUrl === jwksUrl) {
    return cachedJwks;
  }
  cachedJwksUrl = jwksUrl;
  cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  return cachedJwks;
}

export async function verifyClerkTokenFromRequest(
  req: Request
): Promise<{ userId: string } | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const configuredJwksUrl = Deno.env.get('CLERK_JWKS_URL');
  if (!configuredJwksUrl) {
    throw new Error('CLERK_JWKS_URL is not configured on the backend.');
  }

  const jwks = getJwks(configuredJwksUrl);
  const { payload } = await jwtVerify(token, jwks);

  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    return null;
  }

  return { userId: payload.sub };
}
