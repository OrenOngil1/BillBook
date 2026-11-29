import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { groupsApi } from "../../api/endpoints";
import { ApiError } from "../../api/errors";
import type { CreatedGroup } from "../../types";
import { TEST_USER_ID } from "../../../tests/env";
import CreateGroupPage from "./CreateGroup";

vi.mock(import("../../api/endpoints"));

const CREATED: CreatedGroup = {
    id: 7,
    name: "Trip",
    createdAt: "2026-01-01T00:00:00.000Z",
    members: [{ id: TEST_USER_ID, username: "Me" }],
};

function renderPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={["/groups/new"]}>
                <Routes>
                    <Route path="/groups/new" element={<CreateGroupPage />} />
                    <Route path="/groups/:id" element={<h1>Group page</h1>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
    return { queryClient };
}

function getFields() {
    return {
        name: screen.getByRole("textbox", { name: /^name/i }),
        submit: screen.getByRole("button", { name: /create group/i }),
    };
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe("create group form", () => {
    it("creates the group and opens its page", async () => {
        const user = userEvent.setup();
        vi.mocked(groupsApi.create).mockResolvedValue(CREATED);
        const { queryClient } = renderPage();
        const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");

        await user.type(getFields().name, "Trip");
        await user.click(getFields().submit);

        expect(await screen.findByRole("heading", { name: "Group page" })).toBeInTheDocument();
        expect(groupsApi.create).toHaveBeenCalledWith({ name: "Trip" });
        // The groups list would otherwise keep showing its cached copy without the new group.
        expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["groups"] });
    });

    it("rejects an empty name without sending a request", async () => {
        const user = userEvent.setup();
        renderPage();
        const { name, submit } = getFields();

        await user.click(submit);

        await waitFor(() => {
            expect(name).toHaveAttribute("aria-invalid", "true");
        });
        expect(name).toHaveAccessibleDescription("A group must have a name");
        expect(groupsApi.create).not.toHaveBeenCalled();
    });

    it("shows the server's error and keeps the name", async () => {
        const user = userEvent.setup();
        vi.mocked(groupsApi.create).mockRejectedValue(new ApiError(500, "Could not create group"));
        renderPage();

        await user.type(getFields().name, "Trip");
        await user.click(getFields().submit);

        expect(await screen.findByRole("alert")).toHaveTextContent("Could not create group");
        expect(getFields().name).toHaveValue("Trip");
    });
});
