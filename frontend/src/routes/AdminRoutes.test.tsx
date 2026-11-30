import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router";
import { createTestStore, TEST_USER } from "../../tests/store";
import AdminRoutes from "./AdminRoutes";

function renderAdminAt(store: ReturnType<typeof createTestStore>) {
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={["/admin"]}>
                <Routes>
                    <Route path="/admin" element={<AdminRoutes />}>
                        <Route index element={<h1>Admin panel</h1>} />
                    </Route>
                    <Route path="/" element={<h1>Home</h1>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

describe("AdminRoutes", () => {
    it("lets an admin through", () => {
        renderAdminAt(createTestStore({ ...TEST_USER, role: "ADMIN" }));

        expect(screen.getByRole("heading", { name: "Admin panel" })).toBeInTheDocument();
    });

    it("sends a regular user home", () => {
        renderAdminAt(createTestStore());

        expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument();
    });
});
