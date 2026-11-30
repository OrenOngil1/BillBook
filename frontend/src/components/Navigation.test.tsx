import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router";
import { authApi } from "../api/endpoints";
import { initializeAuth } from "../features/auth/authSlice";
import { createTestStore, TEST_USER } from "../../tests/store";
import Navigation from "./Navigation";

vi.mock(import("../api/endpoints"));

function renderNav(store: ReturnType<typeof createTestStore>) {
    render(
        <Provider store={store}>
            <MemoryRouter>
                <Navigation />
            </MemoryRouter>
        </Provider>
    );
}

const linkNames = () =>
    within(screen.getByRole("navigation")).queryAllByRole("link").map((link) => link.textContent);

beforeEach(() => {
    vi.resetAllMocks();
});

describe("Navigation", () => {
    it("shows neither signed-in nor signed-out links while the session is being checked", () => {
        const store = createTestStore(null);
        store.dispatch({ type: initializeAuth.pending.type });

        renderNav(store);

        expect(linkNames()).toEqual([]);
        expect(screen.queryByRole("button", { name: /sign out/i })).not.toBeInTheDocument();
    });

    it("offers sign up and sign in when signed out", () => {
        renderNav(createTestStore(null));

        expect(linkNames()).toEqual(["Sign up", "Sign in"]);
    });

    it("links to the admin panel for admins only", () => {
        renderNav(createTestStore({ ...TEST_USER, role: "ADMIN" }));
        expect(screen.getByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
    });

    it("hides the admin link from regular users", () => {
        renderNav(createTestStore());
        expect(linkNames()).toEqual(["Home"]);
    });

    it("signs out, then offers sign up and sign in", async () => {
        const user = userEvent.setup();
        vi.mocked(authApi.logout).mockResolvedValue(undefined);
        renderNav(createTestStore());

        await user.click(screen.getByRole("button", { name: /sign out/i }));

        expect(authApi.logout).toHaveBeenCalledOnce();
        expect(await screen.findByRole("link", { name: "Sign in" })).toBeInTheDocument();
    });
});
