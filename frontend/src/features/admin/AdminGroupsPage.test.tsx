import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { adminApi } from "../../api/endpoints";
import { ApiError } from "../../api/errors";
import { DELETED_USER, type AdminGroup } from "../../types";
import AdminGroupsPage from "./AdminGroupsPage";

vi.mock(import("../../api/endpoints"));

const FLAT: AdminGroup = {
    id: 1,
    name: "Flat",
    inviteCode: "6f1c2a0e-3b7d-4e2a-9c1f-0a1b2c3d4e5f",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    members: [{ id: 1, username: "alice" }, { id: 2, username: null }],
};

function renderPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={queryClient}>
            <AdminGroupsPage />
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe("AdminGroupsPage", () => {
    it("shows each group with its invite code and members, deleted members by placeholder", async () => {
        vi.mocked(adminApi.getAllGroups).mockResolvedValue([FLAT]);
        renderPage();

        const row = within(await screen.findByRole("row", { name: /Flat/ }));
        expect(row.getByRole("cell", { name: `alice, ${DELETED_USER}` })).toBeInTheDocument();
        expect(row.getByRole("cell", { name: FLAT.inviteCode })).toBeInTheDocument();
    });

    it("renders just the header for an empty list", async () => {
        vi.mocked(adminApi.getAllGroups).mockResolvedValue([]);
        renderPage();

        await screen.findByRole("table");
        expect(screen.getAllByRole("row")).toHaveLength(1);
    });

    it("shows the error when loading fails", async () => {
        vi.mocked(adminApi.getAllGroups).mockRejectedValue(new ApiError(403, "Forbidden"));
        renderPage();

        expect(await screen.findByText("Forbidden")).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });
});
