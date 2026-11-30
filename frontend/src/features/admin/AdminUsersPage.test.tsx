import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { adminApi } from "../../api/endpoints";
import { ApiError } from "../../api/errors";
import { DELETED_USER, type AdminUser } from "../../types";
import AdminUsersPage from "./AdminUsersPage";

vi.mock(import("../../api/endpoints"));

const user = (id: number, username: string | null, deletedAt: string | null = null): AdminUser => ({
    id,
    username,
    email: username && `${username}@example.com`,
    role: "USER",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt,
});

const ALICE = user(1, "alice");
const GONE = user(2, null, "2026-02-01T00:00:00.000Z");

function renderPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={queryClient}>
            <AdminUsersPage />
        </QueryClientProvider>
    );
}

const rowOf = (name: RegExp) => within(screen.getByRole("row", { name }));

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(adminApi.getAllUsers).mockResolvedValue([ALICE, GONE]);
});

describe("AdminUsersPage", () => {
    it("lists every user, showing soft-deleted ones as deleted with delete disabled", async () => {
        renderPage();

        await screen.findByRole("table");
        expect(screen.getAllByRole("row")).toHaveLength(3); // header + 2 users
        expect(rowOf(/alice/).getByRole("button", { name: "Delete" })).toBeEnabled();
        expect(rowOf(new RegExp(DELETED_USER)).getByRole("button", { name: "Delete" })).toBeDisabled();
    });

    it("deletes a user after confirmation and refetches the list", async () => {
        vi.spyOn(window, "confirm").mockReturnValue(true);
        vi.mocked(adminApi.deleteUserById).mockResolvedValue(undefined);
        renderPage();

        await screen.findByRole("table");
        await userEvent.click(rowOf(/alice/).getByRole("button", { name: "Delete" }));

        expect(adminApi.deleteUserById).toHaveBeenCalledWith(ALICE.id);
        await waitFor(() => expect(adminApi.getAllUsers).toHaveBeenCalledTimes(2));
    });

    it("does nothing when the confirmation is cancelled", async () => {
        vi.spyOn(window, "confirm").mockReturnValue(false);
        renderPage();

        await screen.findByRole("table");
        await userEvent.click(rowOf(/alice/).getByRole("button", { name: "Delete" }));

        expect(adminApi.deleteUserById).not.toHaveBeenCalled();
    });

    it("shows the error when deleting fails", async () => {
        vi.spyOn(window, "confirm").mockReturnValue(true);
        vi.mocked(adminApi.deleteUserById).mockRejectedValue(new ApiError(422, "You can't delete your own account"));
        renderPage();

        await screen.findByRole("table");
        await userEvent.click(rowOf(/alice/).getByRole("button", { name: "Delete" }));

        expect(await screen.findByRole("alert")).toHaveTextContent("You can't delete your own account");
    });

    it("shows the error when loading fails", async () => {
        vi.mocked(adminApi.getAllUsers).mockRejectedValue(new ApiError(403, "Forbidden"));
        renderPage();

        expect(await screen.findByText("Forbidden")).toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });
});
