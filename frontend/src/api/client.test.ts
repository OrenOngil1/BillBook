import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_API_URL } from "../../tests/env";
import { apiClient } from "./client";
import { ApiError, AuthError } from "./errors";
import { getAccessToken, setAccessToken } from "./accessToken";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    setAccessToken(null);
});

const REFRESH_URL = `${TEST_API_URL}/auth/refresh`;
const unauthorized = () => Response.json({ error: "Expired Access Token" }, { status: 401 });

/** Answers the refresh endpoint with `refresh`, and every other URL by calling `other`. */
function stubRoutes(refresh: () => Response, other: (init?: RequestInit) => Response) {
    fetchMock.mockImplementation((input, init) =>
        Promise.resolve(input === REFRESH_URL ? refresh() : other(init)));
}

const bearerOf = (init?: RequestInit) => (init?.headers as Record<string, string> | undefined)?.Authorization;
const refreshCalls = () => fetchMock.mock.calls.filter(([url]) => url === REFRESH_URL);

describe("apiClient", () => {
    it("returns the parsed JSON body on success", async () => {
        fetchMock.mockResolvedValue(Response.json([{ id: 1 }]));

        await expect(apiClient("groups/")).resolves.toEqual([{ id: 1 }]);
    });

    it("sends the body as JSON with the access token and cookies", async () => {
        fetchMock.mockResolvedValue(Response.json({}));
        setAccessToken("token-1");

        await apiClient("groups/1/settlements", { method: "POST", body: { amountCents: 500 } });

        expect(fetchMock).toHaveBeenCalledOnce();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`${TEST_API_URL}/groups/1/settlements`);
        expect(init).toMatchObject({
            method: "POST",
            body: JSON.stringify({ amountCents: 500 }),
            credentials: "include",
            headers: { "Content-Type": "application/json", Authorization: "Bearer token-1" },
        });
    });

    it("throws an ApiError carrying the server's status and message", async () => {
        fetchMock.mockResolvedValue(Response.json({ error: "Group not found" }, { status: 404 }));

        const error = await apiClient("groups/1").catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 404, message: "Group not found" });
    });

    it("falls back to a generic message when the error body is not JSON", async () => {
        fetchMock.mockResolvedValue(new Response("<html>Bad Gateway</html>", { status: 502 }));

        const error = await apiClient("groups/1").catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 502, message: "Request failed" });
    });
    it("sends no Authorization header before the user has a token", async () => {
        fetchMock.mockResolvedValue(Response.json({}));

        await apiClient("groups/");

        expect(fetchMock.mock.calls[0][1]?.headers).not.toHaveProperty("Authorization");
    });

    it("returns undefined for a 204 instead of parsing an empty body", async () => {
        fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

        await expect(apiClient("auth/logout", { method: "POST" })).resolves.toBeUndefined();
    });
});

describe("apiClient on a 401", () => {
    it("refreshes the access token once, then retries the request with the new one", async () => {
        setAccessToken("expired");
        stubRoutes(
            () => Response.json({ accessToken: "fresh" }),
            (init) => bearerOf(init) === "Bearer fresh" ? Response.json([{ id: 1 }]) : unauthorized(),
        );

        await expect(apiClient("groups/")).resolves.toEqual([{ id: 1 }]);

        expect(refreshCalls()).toHaveLength(1);
        expect(getAccessToken()).toBe("fresh");
    });

    it("throws an AuthError and drops the token when the refresh is rejected too", async () => {
        setAccessToken("expired");
        stubRoutes(unauthorized, unauthorized);

        await expect(apiClient("groups/")).rejects.toBeInstanceOf(AuthError);

        // One refresh attempt: a 401 from the refresh endpoint itself must not trigger another refresh.
        expect(refreshCalls()).toHaveLength(1);
        expect(getAccessToken()).toBeNull();
    });

    it("reports a failed login as the server's error, without trying to refresh", async () => {
        fetchMock.mockResolvedValue(Response.json({ error: "Invalid email or password" }, { status: 401 }));

        const error = await apiClient("auth/login", { method: "POST", body: {} }).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status: 401, message: "Invalid email or password" });
        expect(refreshCalls()).toHaveLength(0);
    });

    it("shares one refresh between requests that fail at the same time", async () => {
        setAccessToken("expired");
        stubRoutes(
            () => Response.json({ accessToken: "fresh" }),
            (init) => bearerOf(init) === "Bearer fresh" ? Response.json({}) : unauthorized(),
        );

        await Promise.all([apiClient("groups/"), apiClient("groups/1")]);

        // The backend rotates the refresh token, so a second concurrent refresh would be rejected.
        expect(refreshCalls()).toHaveLength(1);
    });
});
