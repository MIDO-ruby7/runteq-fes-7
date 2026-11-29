import { sessionPassword } from "../../src/lib/config";

export type SessionUser = { userId: string; githubId: string };

const encoder = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function b64urlJson(value: unknown): string {
  return b64url(encoder.encode(JSON.stringify(value)));
}

async function sign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(sessionPassword()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return b64url(new Uint8Array(sig));
}

export async function sealSession(user: SessionUser): Promise<string> {
  const body = b64urlJson({ ...user, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 });
  return `${body}.${await sign(body)}`;
}

export async function openSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || (await sign(body)) !== sig) return null;
  try {
    const padded = body.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((body.length + 3) % 4);
    const json = JSON.parse(atob(padded)) as SessionUser & { exp: number };
    if (!json.userId || !json.githubId || json.exp < Date.now()) return null;
    return { userId: json.userId, githubId: json.githubId };
  } catch {
    return null;
  }
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function sealState(state: string): Promise<string> {
  const body = b64urlJson({ state, exp: Date.now() + 1000 * 60 * 10 });
  return `${body}.${await sign(body)}`;
}

export async function openState(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || (await sign(body)) !== sig) return null;
  try {
    const padded = body.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((body.length + 3) % 4);
    const json = JSON.parse(atob(padded)) as { state?: string; exp: number };
    if (!json.state || json.exp < Date.now()) return null;
    return json.state;
  } catch {
    return null;
  }
}

export type GateIdentity = { githubId: string; login: string };

export async function sealGate(identity: GateIdentity): Promise<string> {
  const body = b64urlJson({ githubId: identity.githubId, login: identity.login, exp: Date.now() + 1000 * 60 * 30 });
  return `${body}.${await sign(body)}`;
}

export async function openGate(token: string | undefined): Promise<GateIdentity | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || (await sign(body)) !== sig) return null;
  try {
    const padded = body.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((body.length + 3) % 4);
    const json = JSON.parse(atob(padded)) as GateIdentity & { exp: number };
    if (!/^\d+$/.test(json.githubId) || !json.login || json.exp < Date.now()) return null;
    return { githubId: json.githubId, login: json.login };
  } catch {
    return null;
  }
}

export function gateCookie(token: string, clear = false): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  if (clear) return `runteq_login_gate=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  return `runteq_login_gate=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=1800; SameSite=Lax${secure}`;
}

export function stateCookie(token: string, clear = false): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  if (clear) return `runteq_oauth_state=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  return `runteq_oauth_state=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=600; SameSite=Lax${secure}`;
}

export function sessionCookie(token: string, clear = false): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const domain = process.env.COOKIE_DOMAIN ? `; Domain=${process.env.COOKIE_DOMAIN}` : "";
  if (clear) return `runteq_fes_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}${domain}`;
  return `runteq_fes_session=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}${domain}`;
}
