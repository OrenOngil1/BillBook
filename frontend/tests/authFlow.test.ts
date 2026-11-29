import { afterEach, describe, expect, it, vi } from "vitest";
import { initializeAuth, login } from "../src/features/auth/authSlice";
import { getAccessToken, setAccessToken } from "../src/api/accessToken";
import { bearerOf, stubBackend, unauthorized } from "./backend";
import { createTestStore, TEST_USER } from "./store";

const CREDENTIALS = { email: TEST_USER.email!, password: "correct horse battery" };

afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
});

describe("app start", () => {
    it("restores the session from the refresh cookie and loads the user with the new token", async () => {
        stubBackend({
            "POST /auth/refresh": () => Response.json({ accessToken: "fresh" }),
            "GET /users/me": (init) =>
                bearerOf(init) === "Bearer fresh" ? Response.json(TEST_USER) : unauthorized("Missing or invalid token"),
        });
        const store = createTestStore(null);

        await store.dispatch(initializeAuth());

        expect(store.getState().auth).toMatchObject({ user: TEST_USER, isAuthenticated: true, isLoading: false });
    });

    it("settles logged out when there is no refresh cookie", { timeout: 1000 }, async () => {
        const fetchMock = stubBackend({
            "POST /auth/refresh": () => unauthorized("Missing or invalid token"),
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
            "POST /auth/login": () => unauthorized("Invalid email or password"),
            "POST /auth/refresh": () => unauthorized("Missing or invalid token"),
        });
        const store = createTestStore(null);

        await store.dispatch(login({ ...CREDENTIALS, password: "wrong password" }));

        expect(store.getState().auth).toMatchObject({ isAuthenticated: false, error: "Invalid email or password" });
        expect(getAccessToken()).toBeNull();
    });
});
