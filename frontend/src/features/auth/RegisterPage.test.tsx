import { vi, describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router";
import { authApi } from "../../api/endpoints";
import { ApiError } from "../../api/errors";
import { createTestStore, TEST_USER } from "../../../tests/store";
import RegisterPage from "./RegisterPage";

vi.mock(import("../../api/endpoints"));

const VALID = { email: "me@example.com", username: "Me", password: "correct horse battery" };

function renderPage(state?: { from: { pathname: string } }) {
    render(
        <Provider store={createTestStore(null)}>
            <MemoryRouter initialEntries={[{ pathname: "/register", state }]}>
                <Routes>
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/" element={<h1>Home</h1>} />
                    <Route path="/join/:code" element={<h1>Join</h1>} />
                </Routes>
            </MemoryRouter>
        </Provider>
    );
}

function getFields() {
    return {
        email: screen.getByRole("textbox", { name: /^email/i }),
        username: screen.getByRole("textbox", { name: /^username/i }),
        password: screen.getByLabelText(/^password/i),
        submit: screen.getByRole("button", { name: /sign up/i }),
    };
}

async function fillAndSubmit(user: UserEvent, values: Partial<typeof VALID> = VALID) {
    const fields = getFields();
    for (const name of ["email", "username", "password"] as const) {
        if (values[name]) {
            await user.type(fields[name], values[name]);
        }
    }
    await user.click(fields.submit);
    return fields;
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe("RegisterPage", () => {
    it("masks the password and marks the fields for password managers", () => {
        renderPage();
        const { email, password } = getFields();

        expect(email).toHaveAttribute("type", "email");
        expect(email).toHaveAttribute("autocomplete", "email");
        expect(password).toHaveAttribute("type", "password");
        expect(password).toHaveAttribute("autocomplete", "new-password");
    });

    it("shows each field's error under it, without sending a request", async () => {
        const user = userEvent.setup();
        renderPage();

        const fields = await fillAndSubmit(user, { email: "not-an-email", password: "short" });

        for (const field of [fields.email, fields.username, fields.password]) {
            expect(field).toHaveAttribute("aria-invalid", "true");
            expect(field).toHaveAccessibleDescription(/.+/);
        }
        expect(authApi.register).not.toHaveBeenCalled();
    });

    it("signs up and goes home", async () => {
        const user = userEvent.setup();
        vi.mocked(authApi.register).mockResolvedValue({ user: TEST_USER, accessToken: "token-1" });
        renderPage();

        await fillAndSubmit(user);

        expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
        expect(authApi.register).toHaveBeenCalledWith(VALID);
    });

    it("signs up and goes back to the page that sent the visitor to sign in", async () => {
        const user = userEvent.setup();
        vi.mocked(authApi.register).mockResolvedValue({ user: TEST_USER, accessToken: "token-1" });
        renderPage({ from: { pathname: "/join/abc" } });

        await fillAndSubmit(user);

        expect(await screen.findByRole("heading", { name: "Join" })).toBeInTheDocument();
    });

    it("shows the server's error and stays on the page", async () => {
        const user = userEvent.setup();
        vi.mocked(authApi.register).mockRejectedValue(new ApiError(409, "Email already registered"));
        renderPage();

        await fillAndSubmit(user);

        expect(await screen.findByRole("alert")).toHaveTextContent("Email already registered");
        expect(screen.getByRole("heading", { name: "Sign up" })).toBeInTheDocument();
    });
});
