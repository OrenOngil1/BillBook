import { vi } from "vitest";
import { TEST_API_URL } from "./env";

/** Keyed by `"<METHOD> <path>"`, path relative to TEST_API_URL, e.g. `"POST /auth/login"`. */
export type Routes = Record<string, (init: RequestInit) => Response>;

/**
 * Fakes the backend at the fetch boundary, so everything above fetch (apiClient, endpoints, refresh) runs for real.
 * A request with no matching route rejects, like a network failure, so the test fails loudly.
 */
export function stubBackend(routes: Routes) {
    // apiClient always passes the URL as a string and an init object.
    const fetchMock = vi.fn<typeof fetch>((input, init = {}) => Promise.resolve().then(() => {
        const key = `${init.method ?? "GET"} ${(input as string).replace(TEST_API_URL, "")}`;
        const route = routes[key];
        if (!route) {
            throw new Error(`Unexpected request: ${key}`);
        }
        return route(init);
    }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

export const unauthorized = (error: string) => Response.json({ error }, { status: 401 });

export const bearerOf = (init: RequestInit) => (init.headers as Record<string, string> | undefined)?.Authorization;
