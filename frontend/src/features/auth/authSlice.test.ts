import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { authApi, usersApi } from "../../api/endpoints";
import { ApiError } from "../../api/errors";
import { getAccessToken, setAccessToken } from "../../api/accessToken";
import { createTestStore, TEST_USER } from "../../../tests/store";
import { initializeAuth, login, logout, register } from "./authSlice";

vi.mock(import("../../api/endpoints"));

const SESSION = { user: TEST_USER, accessToken: "token-1" };
const CREDENTIALS = { email: "me@example.com", password: "correct horse battery" };
const LOGGED_OUT = { user: null, isAuthenticated: false, isLoading: false };

beforeEach(() => {
    vi.resetAllMocks();
});

afterEach(() => {
    setAccessToken(null);
});

type TestStore = ReturnType<typeof createTestStore>;

describe.each([
    ["login", () => vi.mocked(authApi.login), (store: TestStore) => store.dispatch(login(CREDENTIALS))],
    ["register", () => vi.mocked(authApi.register),
        (store: TestStore) => store.dispatch(register({ ...CREDENTIALS, username: "Me" }))],
] as const)("%s", (_, api, submit) => {
    it("stores the user and the access token", async () => {
        api().mockResolvedValue(SESSION);
        const store = createTestStore(null);

        await submit(store);

        expect(store.getState().auth).toEqual({ user: TEST_USER, isAuthenticated: true, isLoading: false, error: null });
        expect(getAccessToken()).toBe(SESSION.accessToken);
    });

    it("keeps the server's message and stops loading on failure", async () => {
        api().mockRejectedValue(new ApiError(401, "Invalid email or password"));
        const store = createTestStore(null);

        await submit(store);

        expect(store.getState().auth).toEqual({ ...LOGGED_OUT, error: "Invalid email or password" });
        expect(getAccessToken()).toBeNull();
    });
});

describe("logout", () => {
    it("forgets the user and the access token", async () => {
        vi.mocked(authApi.logout).mockResolvedValue(undefined);
        setAccessToken(SESSION.accessToken);
        const store = createTestStore();

        await store.dispatch(logout());

        expect(store.getState().auth).toEqual({ ...LOGGED_OUT, error: null });
        expect(getAccessToken()).toBeNull();
    });
});

describe("initializeAuth", () => {
    it("restores the session from the refresh cookie, then loads the user", async () => {
        vi.mocked(authApi.refresh).mockResolvedValue({ accessToken: "fresh" });
        vi.mocked(usersApi.getMe).mockResolvedValue(TEST_USER);
        const store = createTestStore(null);

        await store.dispatch(initializeAuth());

        expect(store.getState().auth).toMatchObject({ user: TEST_USER, isAuthenticated: true, isLoading: false });
        expect(getAccessToken()).toBe("fresh");
    });

    it("ends logged out, not loading, when there is no session", async () => {
        vi.mocked(authApi.refresh).mockRejectedValue(new ApiError(401, "Missing or invalid token"));
        const store = createTestStore(null);

        await store.dispatch(initializeAuth());

        expect(store.getState().auth).toMatchObject(LOGGED_OUT);
        expect(usersApi.getMe).not.toHaveBeenCalled();
    });
});
