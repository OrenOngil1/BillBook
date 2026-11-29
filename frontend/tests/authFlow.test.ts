import { afterEach, describe, expect, it, vi } from "vitest";
import { initializeAuth, login } from "../src/features/auth/authSlice";
import { getAccessToken, setAccessToken } from "../src/api/accessToken";
import { TEST_API_URL as API_URL } from "./env";
import { createTestStore, TEST_USER } from "./store";

const CREDENTIALS = { email: TEST_USER.email!, password: "correct horse battery" };

type Route = (init?: RequestInit) => Response;

/** Fakes the backend at the fetch boundary, so the thunks, endpoints, apiClient and refresh run for real. */
function stubBackend(routes: Record<string, Route>) {
    const fetchMock = vi.fn<typeof fetch>((input, init) => Promise.resolve().then(() => {
        const route = routes[`${init?.method ?? "GET"} ${input as string}`];
        if (!route) {
            throw new Error(`Unexpected request: ${init?.method ?? "GET"} ${input as string}`);
        }
        return route(init);
    }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

const unauthorized = (error: string) => () => Response.json({ error }, { status: 401 });

afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
});

describe("app start", () => {
    it("restores the session from the refresh cookie and loads the user with the new token", async () => {
        stubBackend({
            [`POST ${API_URL}/auth/refresh`]: () => Response.json({ accessToken: "fresh" }),
            [`GET ${API_URL}/users/me`]: (init) =>
                (init?.headers as Record<string, string>).Authorization === "Bearer fresh"
                    ? Response.json(TEST_USER)
                    : unauthorized("Missing or invalid token")(),
        });
        const store = createTestStore(null);

        await store.dispatch(initializeAuth());

        expect(store.getState().auth).toMatchObject({ user: TEST_USER, isAuthenticated: true, isLoading: false });
    });

    it("settles logged out when there is no refresh cookie", { timeout: 1000 }, async () => {
        const fetchMock = stubBackend({
            [`POST ${API_URL}/auth/refresh`]: unauthorized("Missing or invalid token"),
        });
        const store = createTestStore(null);

        await store.dispatch(initializeAuth());

        expect(store.getState().auth).toMatchObject({ user: null, isAuthenticated: false, isLoading: false });
        expect(fetchMock).toHaveBeenCalledOnce();
    });
});

describe("login", () => {
    it("shows the server's message for a wrong password", async () => {
        stubBackend({
            [`POST ${API_URL}/auth/login`]: unauthorized("Invalid email or password"),
            [`POST ${API_URL}/auth/refresh`]: unauthorized("Missing or invalid token"),
        });
        const store = createTestStore(null);

        await store.dispatch(login({ ...CREDENTIALS, password: "wrong password" }));

        expect(store.getState().auth).toMatchObject({ isAuthenticated: false, error: "Invalid email or password" });
        expect(getAccessToken()).toBeNull();
    });
});
