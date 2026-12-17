/**
 * Cliente SSO oficial TributoApp S.A.S. para DeclaRenta Colombia (Formulario 210).
 * Valida tokens firmados HMAC-SHA256 contra https://www.tributoapp.me/api/apps/verify
 */

export const TRIBUTO_APP_SLUG = "declarenta-colombia";
export const TRIBUTO_SESSION_KEY = "tributo_declarenta_auth_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export const TRIBUTO_VERIFY_ENDPOINTS = [
  "https://www.tributoapp.me/api/apps/verify",
  "https://tributoapp.me/api/apps/verify",
];

export const TRIBUTO_LOGIN_URL =
  "https://www.tributoapp.me/login?return_to=%2Fsoluciones%2Fdeclarenta";
export const TRIBUTO_PRICING_URL =
  "https://www.tributoapp.me/soluciones/declarenta#precios";
export const TRIBUTO_PORTAL_URL = "https://www.tributoapp.me/recursos";

export interface TributoUser {
  userId?: string;
  email?: string;
  plan?: string;
  tier?: string;
  appId?: string;
  origenAcceso?: string;
  fechaFin?: string | null;
}

export interface TributoAuthSession {
  valid: boolean;
  isLocalDev?: boolean;
  user: TributoUser | null;
  authenticatedAt: string;
  token?: string;
}

export interface TokenPayloadClaims {
  userId?: string;
  email?: string;
  plan?: string;
  scope?: string;
  tier?: string;
  exp?: number;
  iss?: string;
}

export function isLocalDevelopmentHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (params.get("force_sso") === "1") return false;
  return host === "localhost" || host === "127.0.0.1";
}

export function parseTokenPayload(token: string): TokenPayloadClaims | null {
  if (!token || typeof token !== "string") return null;
  try {
    const parts = token.trim().split(".");
    if (parts.length !== 2) return null;
    let base64 = parts[0].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4) base64 += "=";
    const json =
      typeof atob !== "undefined"
        ? atob(base64)
        : Buffer.from(base64, "base64").toString("utf8");
    return JSON.parse(json) as TokenPayloadClaims;
  } catch {
    return null;
  }
}

export function getStoredSession(): TributoAuthSession | null {
  if (typeof window === "undefined") return null;
  const storages = [window.sessionStorage, window.localStorage];
  for (const storage of storages) {
    try {
      const raw = storage?.getItem(TRIBUTO_SESSION_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as TributoAuthSession;
      if (parsed?.valid) {
        const authTime = new Date(parsed.authenticatedAt).getTime();
        if (!Number.isNaN(authTime) && Date.now() - authTime < SESSION_TTL_MS) {
          return parsed;
        }
        storage.removeItem(TRIBUTO_SESSION_KEY);
      }
    } catch {
      // continuar
    }
  }
  return null;
}

export function saveSession(user: TributoUser | null, token?: string): TributoAuthSession {
  const session: TributoAuthSession = {
    valid: true,
    user,
    authenticatedAt: new Date().toISOString(),
    token,
  };
  const serialized = JSON.stringify(session);
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage?.setItem(TRIBUTO_SESSION_KEY, serialized);
    } catch {}
    try {
      window.localStorage?.setItem(TRIBUTO_SESSION_KEY, serialized);
    } catch {}
  }
  return session;
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage?.removeItem(TRIBUTO_SESSION_KEY);
  } catch {}
  try {
    window.localStorage?.removeItem(TRIBUTO_SESSION_KEY);
  } catch {}
}

export function extractTokenFromSearch(searchString?: string): string | null {
  const search =
    searchString ?? (typeof window !== "undefined" ? window.location.search : "");
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const token = params.get("auth_token") || params.get("token");
    return token ? token.trim() : null;
  } catch {
    return null;
  }
}

export function cleanUrlToken(): void {
  if (typeof window === "undefined" || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("auth_token");
    url.searchParams.delete("token");
    const next =
      url.pathname +
      (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "") +
      url.hash;
    window.history.replaceState({}, document.title, next || url.pathname);
  } catch {}
}

export async function verifyTributoToken(
  token: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ success: boolean; session?: TributoAuthSession; error?: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { success: false, error: "Token vacío." };
  }

  let lastError = "No fue posible validar el acceso con TributoApp.";
  for (const endpoint of TRIBUTO_VERIFY_ENDPOINTS) {
    try {
      const url = `${endpoint}?token=${encodeURIComponent(cleanToken)}&app=${encodeURIComponent(TRIBUTO_APP_SLUG)}`;
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;

      const res = await fetchFn(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller?.signal,
      });
      if (timer) clearTimeout(timer);

      const data = (await res.json().catch(() => null)) as {
        valid?: boolean;
        user?: TributoUser;
        message?: string;
      } | null;

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          return {
            success: false,
            error:
              data?.message ||
              "Tu suscripción de DeclaRenta no está activa o el enlace expiró.",
          };
        }
        lastError = `Error HTTP ${res.status}`;
        continue;
      }

      if (data?.valid) {
        return {
          success: true,
          session: {
            valid: true,
            user: data.user || null,
            authenticatedAt: new Date().toISOString(),
            token: cleanToken,
          },
        };
      }
      return { success: false, error: data?.message || "Enlace de acceso inválido." };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return { success: false, error: lastError };
}
