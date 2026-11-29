import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { groupsApi } from "../../api/endpoints";
import { Currency } from "../../types";
import { ApiError } from "../../api/errors";
import { TEST_USER_ID } from "../../../tests/env";
import { createTestStore } from "../../../tests/store";
import { Provider } from "react-redux";
import CreateExpense from "./CreateExpense";

vi.mock(import("../../api/endpoints"));

const GROUP_ID = 1;
// Everyone except the current user, who pays: GroupPage passes members this way.
const MEMBERS = [{ id: 2, username: "Bob" }, { id: 3, username: "Charlie" }];

function renderWithContext() {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    });
    render(
        <Provider store={createTestStore()}>
            <QueryClientProvider client={queryClient}>
                <CreateExpense groupId={GROUP_ID} members={MEMBERS} />
            </QueryClientProvider>
        </Provider>
    );
    return { queryClient };
}

function getFields() {
    const shares = within(screen.getByRole("group", { name: /how much does everyone pay/i }));
    return {
        description: screen.getByRole("textbox", { name: /^description/i }),
        amount: screen.getByRole("spinbutton", { name: /^amount/i }),
        currency: screen.getByRole("combobox", { name: /^currency/i }),
        shares: MEMBERS.map(({ username }) =>
            shares.getByRole("spinbutton", { name: new RegExp(`^${username}`, "i") })),
        submit: screen.getByRole("button", { name: /add expense/i }),
    };
}

/** Fills a 30 USD dinner with `share` for each other member, leaving the rest to the payer, then submits. */
async function fillAndSubmit(user: UserEvent, share = "10") {
    const fields = getFields();
    await user.type(fields.description, "Dinner");
    await user.type(fields.amount, "30");
    await user.selectOptions(fields.currency, [Currency.USD]);
    for (const input of fields.shares) {
        await user.type(input, share);
    }
    await user.click(fields.submit);
    return fields;
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe("create expense form", () => {
    it("renders every field, with one share input per member", () => {
        renderWithContext();

        const { description, amount, currency, shares, submit } = getFields();
        expect(description).toBeInTheDocument();
        expect(amount).toBeInTheDocument();
        expect(currency).toBeInTheDocument();
        expect(shares).toHaveLength(MEMBERS.length);
        expect(submit).toHaveAttribute("type", "submit");
    });

    it("sends amounts in whole cents, giving the payer whatever the others don't cover", async () => {
        const user = userEvent.setup();
        renderWithContext();

        await fillAndSubmit(user);

        await waitFor(() => {
            expect(groupsApi.createExpense).toHaveBeenCalledWith(GROUP_ID, {
                expense: {
                    description: "Dinner",
                    amountCents: 3000,
                    currency: Currency.USD,
                },
                shares: [
                    { owerId: 2, amountCents: 1000 },
                    { owerId: 3, amountCents: 1000 },
                    { owerId: TEST_USER_ID, amountCents: 1000 },
                ],
            });
        });
    });

    it("converts decimal amounts to whole cents, keying shares by user id", async () => {
        const user = userEvent.setup();
        renderWithContext();
        const { description, amount, shares, submit } = getFields();

        await user.type(description, "Dinner");
        await user.type(amount, "30.5");
        await user.type(shares[0], "10.25");
        await user.type(shares[1], "10.25");
        await user.click(submit);

        await waitFor(() => {
            expect(groupsApi.createExpense).toHaveBeenCalledWith(GROUP_ID, {
                expense: { description: "Dinner", amountCents: 3050, currency: Currency.USD },
                shares: [
                    { owerId: 2, amountCents: 1025 },
                    { owerId: 3, amountCents: 1025 },
                    { owerId: TEST_USER_ID, amountCents: 1000 },
                ],
            });
        });
    });

    it("treats a member's empty share as owing nothing", async () => {
        const user = userEvent.setup();
        renderWithContext();
        const { description, amount, shares, submit } = getFields();

        await user.type(description, "Dinner");
        await user.type(amount, "30");
        await user.type(shares[1], "10");
        await user.click(submit);

        await waitFor(() => {
            expect(groupsApi.createExpense).toHaveBeenCalledWith(GROUP_ID, {
                expense: { description: "Dinner", amountCents: 3000, currency: Currency.USD },
                shares: [
                    { owerId: 2, amountCents: 0 },
                    { owerId: 3, amountCents: 1000 },
                    { owerId: TEST_USER_ID, amountCents: 2000 },
                ],
            });
        });
    });

    it.each([
        ["an empty description", "description", ""],
        ["an empty amount", "amount", ""],
        ["a zero amount", "amount", "0"],
        ["a negative amount", "amount", "-1"],
        ["an amount that rounds to zero cents", "amount", "0.004"],
        ["a negative share", "share", "-1"],
    ] as const)("rejects %s without sending a request", async (_, field, value) => {
        const user = userEvent.setup();
        renderWithContext();
        const fields = getFields();
        const valid = { description: "Dinner", amount: "30", share: "10" };
        const typed = { ...valid, [field]: value };

        for (const [input, text] of [
            [fields.description, typed.description],
            [fields.amount, typed.amount],
            [fields.shares[0], typed.share],
            [fields.shares[1], valid.share],
        ] as const) {
            if (text) {
                await user.type(input, text);
            }
        }
        await user.click(fields.submit);

        const invalid = { description: fields.description, amount: fields.amount, share: fields.shares[0] }[field];
        await waitFor(() => {
            expect(invalid).toHaveAttribute("aria-invalid", "true");
        });
        expect(invalid).toHaveAccessibleDescription(/.+/);
        expect(groupsApi.createExpense).not.toHaveBeenCalled();
    });

    it("refuses shares that add up to more than the amount, without sending anything", async () => {
        const user = userEvent.setup();
        renderWithContext();

        await fillAndSubmit(user, "20");

        expect(await screen.findByRole("alert")).toHaveTextContent("You can't add a payment where you pay a negative amount");
        expect(groupsApi.createExpense).not.toHaveBeenCalled();
    });

    it("refreshes the group after a successful request", async () => {
        const user = userEvent.setup();
        const { queryClient } = renderWithContext();
        const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

        await fillAndSubmit(user);

        await waitFor(() => {
            expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["group", GROUP_ID] });
        });
    });

    it("clears the form after a successful request", async () => {
        const user = userEvent.setup();
        renderWithContext();

        const { description } = await fillAndSubmit(user);

        await waitFor(() => {
            expect(description).toHaveValue("");
        });
    });

    it("shows the error and keeps every field after a failed request", async () => {
        const user = userEvent.setup();
        const message = "Shares must add up to the expense amount";
        vi.mocked(groupsApi.createExpense).mockRejectedValue(new ApiError(422, message));
        renderWithContext();

        const { description, amount, currency, shares } = await fillAndSubmit(user);

        expect(await screen.findByRole("alert")).toHaveTextContent(message);
        // Checked by role again, not via the old references: those would still hold
        // their values even if the form had been unmounted.
        expect(getFields().description).toBe(description);
        expect(description).toHaveValue("Dinner");
        expect(amount).toHaveValue(30);
        expect(currency).toHaveValue(Currency.USD);
        for (const share of shares) {
            expect(share).toHaveValue(10);
        }
    });
});
