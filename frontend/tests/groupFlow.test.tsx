import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Currency, type GroupLedger, type GroupSummary, type Settlement, type Stored } from "../src/types";
import AppRouter from "../src/routes/AppRouter";
import { TEST_USER_ID } from "./env";
import { stubBackend } from "./backend";
import { createTestStore } from "./store";
import { Provider } from "react-redux";
import { setAccessToken } from "../src/api/accessToken";

const ALICE = { id: TEST_USER_ID, username: "Alice" };
const BOB = { id: 2, username: "Bob" };
const GROUP = { id: 7, name: "Trip", createdAt: "2026-01-01T00:00:00.000Z" };
// Balances are from the current user's side: negative means Alice owes Bob.
const ALICE_OWES_BOB = { userId: BOB.id, username: BOB.username, currency: Currency.USD, amountCents: -500 };

const SUMMARIES: GroupSummary[] = [{ group: GROUP, balances: [ALICE_OWES_BOB] }];
const LEDGER: GroupLedger = {
    group: {
        ...GROUP,
        inviteCode: "00000000-0000-4000-8000-000000000007",
        members: [ALICE, BOB],
        expenses: [{
            id: 1, createdAt: "2026-01-02T00:00:00.000Z", payerId: BOB.id, description: "Taxi",
            amountCents: 1000, currency: Currency.USD,
            shares: [{ owerId: ALICE.id, amountCents: 500 }, { owerId: BOB.id, amountCents: 500 }],
        }],
        settlements: [],
    },
    balances: [ALICE_OWES_BOB],
};

/** One group whose ledger records settlements, so a reload shows what was posted. */
function stubGroupBackend() {
    const ledger = structuredClone(LEDGER);
    return stubBackend({
        "GET /groups/me": () => Response.json(SUMMARIES),
        [`GET /groups/${GROUP.id}`]: () => Response.json(ledger),
        [`GET /invites/${LEDGER.group.inviteCode}`]: () => Response.json({ name: GROUP.name }),
        [`POST /groups/${GROUP.id}/settlements`]: (init) => {
            const settlement: Stored<Settlement> = {
                id: 1,
                createdAt: "2026-01-03T00:00:00.000Z",
                ...(JSON.parse(init.body as string) as Settlement),
            };
            ledger.group.settlements.push(settlement);
            return Response.json(settlement, { status: 201 });
        },
    });
}

function renderAppAt(path: string) {
    window.history.pushState({}, "", path);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <Provider store={createTestStore()}>
            <QueryClientProvider client={queryClient}>
                <AppRouter />
            </QueryClientProvider>
        </Provider>
    );
}

afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
});

describe("group flow", () => {
    // Shares the copied link with the app's router, so the link and the route can't drift apart.
    it("copies an invite link that opens the group's join page", async () => {
        // userEvent.setup() swaps in a clipboard jsdom lacks, so the copied text can be read back.
        const user = userEvent.setup();
        stubGroupBackend();
        renderAppAt(`/groups/${GROUP.id}`);

        await user.click(await screen.findByRole("button", { name: "Copy link" }));
        const link = new URL(await navigator.clipboard.readText());
        expect(link.origin).toBe(window.location.origin);

        cleanup();
        renderAppAt(link.pathname);

        expect(await screen.findByRole("heading", { name: `Join ${GROUP.name}?` })).toBeInTheDocument();
    });

    it("opens a group's page from the groups list", async () => {
        const user = userEvent.setup();
        stubGroupBackend();
        renderAppAt("/");

        await user.click(await screen.findByRole("link", { name: new RegExp(`^${GROUP.name}`) }));

        expect(await screen.findByRole("heading", { level: 1, name: GROUP.name })).toBeInTheDocument();
    });

    it("records a settlement from the current user and shows it once the group reloads", async () => {
        const user = userEvent.setup();
        const fetchMock = stubGroupBackend();
        setAccessToken("alice-token");
        renderAppAt(`/groups/${GROUP.id}`);

        const settleWith = await screen.findByRole("combobox", { name: /^settle with/i });
        expect(within(settleWith).getAllByRole("option").map((option) => option.textContent))
            .toEqual([BOB.username]);

        await user.selectOptions(settleWith, [BOB.username]);
        await user.type(screen.getByRole("spinbutton", { name: /^for/i }), "5");
        await user.selectOptions(screen.getByRole("combobox", { name: /^in/i }), [Currency.USD]);
        await user.click(screen.getByRole("button", { name: /settle up/i }));

        // Payer name left out on purpose: how the page should name the current user is undecided.
        expect(await screen.findByText(/has settled with Bob for \$5\.00$/)).toBeInTheDocument();

        const [, postInit] = fetchMock.mock.calls.find(([, init]) => init?.method === "POST") ?? [];
        expect(JSON.parse(postInit?.body as string)).toEqual({
            userToId: BOB.id,
            amountCents: 500,
            currency: Currency.USD,
        });
        expect(postInit?.headers).toMatchObject({ Authorization: "Bearer alice-token" });
    });
});
