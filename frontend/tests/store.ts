import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../src/features/auth/authSlice";
import type { User } from "../src/types";
import { TEST_USER_ID } from "./env";

export const TEST_USER: User = {
    id: TEST_USER_ID,
    username: "Me",
    email: "me@example.com",
    role: "USER",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
};

/** A fresh store shaped like src/store's, so tests don't share auth state through the app's singleton. */
export function createTestStore(user: User | null = TEST_USER) {
    return configureStore({
        reducer: { auth: authReducer },
        preloadedState: { auth: { user, isAuthenticated: !!user, isLoading: false, error: null } },
    });
}
