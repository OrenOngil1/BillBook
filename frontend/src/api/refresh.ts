import { authApi } from "./endpoints";
import { setAccessToken } from "./accessToken";

let refreshPromise: Promise<boolean> | null = null;

export async function attemptRefresh() {
    if (refreshPromise) {
        return refreshPromise;
    }

    refreshPromise = tryRefresh();
    const result = await refreshPromise;
    refreshPromise = null;
    return result;
}

async function tryRefresh() {
    try {
        const { accessToken } = await authApi.refresh();
        setAccessToken(accessToken);
        return true
    } catch {
        setAccessToken(null);
        return false;
    }
}