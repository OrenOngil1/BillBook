import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GroupLedger } from "../src/types";
import { setAccessToken } from "../src/api/accessToken";
import App from "../src/App";
import { TEST_API_URL as API_URL } from "./env";
import { TEST_USER } from "./store";

// App uses the app's singleton store, so this file holds a single test: state would leak between tests.

const PASSWORD = "correct horse battery";
const LEDGER: GroupLedger = {
    group: {
        id: 7, name: "Trip", createdAt: "2026-01-01T00:00:00.000Z",
        members: [TEST_USER], expenses: [], settlements: [],
    },
    balances: [],
};

/** Fakes the backend at the fetch boundary: no session to restore, one account that can sign in. */
function stubBackend() {
    function respond(route: string, init?: RequestInit): Response {
        const authorized = (init?.headers as Record<string, string>).Authorization === "Bearer token-1";
        switch (route) {
            case `POST ${API_URL}/auth/refresh`:
                return Response.json({ error: "Missing or invalid token" }, { status: 401 });
            case `POST ${API_URL}/auth/login`:
                return (JSON.parse(init?.body as string) as { password: string }).password === PASSWORD
                    ? Response.json({ user: TEST_USER, accessToken: "token-1" })
                    : Response.json({ error: "Invalid email or password" }, { status: 401 });
            case `GET ${API_URL}/groups/${LEDGER.group.id}`:
                return authorized ? Response.json(LEDGER) : Response.json({ error: "Missing or invalid token" }, { status: 401 });
            default:
                throw new Error(`Unexpected request: ${route}`);
        }
    }

    vi.stubGlobal("fetch", vi.fn<typeof fetch>((input, init) =>
        Promise.resolve().then(() => respond(`${init?.method ?? "GET"} ${input as string}`, init))));
}

afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
});

describe("sign in flow", () => {
    it("sends a signed-out visitor to sign in, then back to the page they asked for", async () => {
        const user = userEvent.setup();
        stubBackend();
        window.history.pushState({}, "", `/groups/${LEDGER.group.id}`);

        render(<App />);

        expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
        expect(window.location.pathname).toBe("/login");

        await user.type(screen.getByRole("textbox", { name: /^email/i }), TEST_USER.email!);
        await user.type(screen.getByLabelText(/^password/i), "wrong password");
        await user.click(screen.getByRole("button", { name: "Sign in" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");

        await user.clear(screen.getByLabelText(/^password/i));
        await user.type(screen.getByLabelText(/^password/i), PASSWORD);
        await user.click(screen.getByRole("button", { name: "Sign in" }));

        expect(await screen.findByRole("heading", { level: 1, name: LEDGER.group.name })).toBeInTheDocument();
        expect(window.location.pathname).toBe(`/groups/${LEDGER.group.id}`);
        expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    });
});
