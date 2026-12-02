import Cookies from "js-cookie";

/**
 * Utility functions for authentication
 * 
 * SECURITY NOTE: Currently using JavaScript-accessible cookies.
 * For production, tokens should be stored in HttpOnly cookies set by the backend
 * to prevent XSS attacks. This requires backend changes to set cookies in responses.
 */

/**
 * Get access token from cookies
 */
export function getAccessToken(): string | null {
    if (typeof document === "undefined") return null;
    return Cookies.get("access_token") || null;
}

/**
 * Get authorization header for API requests
 */
export function getAuthHeaders(): HeadersInit {
    const token = getAccessToken();
    return {
        "Content-Type": "application/json",
        "Accept": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

/**
 * Logout user by clearing cookies and redirecting to login
 */
export function logout() {
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    clearMeCache();
    if (typeof window !== "undefined") {
        window.location.href = "/login";
    }
}

// ----- /me cache & dedupe -----
// Multiple components (ProtectedRoute, GlobalHeaderWrapper, etc.) need /me.
// Without this, each one fires its own request on every navigation.
const ME_CACHE_KEY = "wrc_me_cache";
const ME_TTL_MS = 60_000; // 1 minute
let inFlight: Promise<any> | null = null;

export type MeData = { uid?: string; email?: string; role?: string;[k: string]: any };

export function getCachedMe(): MeData | null {
    if (typeof sessionStorage === "undefined") return null;
    try {
        const raw = sessionStorage.getItem(ME_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (Date.now() - parsed.t > ME_TTL_MS) return null;
        return parsed.data as MeData;
    } catch { return null; }
}

export function clearMeCache() {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(ME_CACHE_KEY);
    inFlight = null;
}

export async function fetchMe(): Promise<MeData | null> {
    const cached = getCachedMe();
    if (cached) return cached;
    if (inFlight) return inFlight;

    inFlight = (async () => {
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/me`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) return null;
            const data = await res.json();
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.setItem(ME_CACHE_KEY, JSON.stringify({ t: Date.now(), data }));
            }
            return data;
        } catch { return null; }
        finally { inFlight = null; }
    })();
    return inFlight;
}
