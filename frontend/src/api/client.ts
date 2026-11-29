import { getAccessToken } from "./accessToken";
import { ApiError, AuthError } from "./errors";
import { attemptRefresh } from "./refresh";

const BASE_URL = String(import.meta.env.VITE_API_URL);

interface RequestOptions extends Omit<RequestInit, 'body'> {
    body?: unknown
}

export async function apiClient<T>(
    endpoint: string,
    options: RequestOptions = {}
) {
    const { body, headers: customHeaders, ...restOptions } = options; 
    const headers: HeadersInit = {
        "Content-Type": "application/json",
        ...customHeaders
    };
    const token = getAccessToken();
    if (token) {
        (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${BASE_URL}/${endpoint}`, {
        ...restOptions,
        headers,
        credentials: "include",
        body: body ? JSON.stringify(body) : undefined
    });

    if (response.status == 401 && !endpoint.startsWith("auth")) {
        const refreshed = await attemptRefresh();
        if (!refreshed) {
            throw new AuthError("Session expired");
        }
        return apiClient<T>(endpoint, options);
    }

    if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error: string } | null;
        throw new ApiError(response.status, body?.error ?? "Request failed");
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return response.json() as Promise<T>;
}