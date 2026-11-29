import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { User } from "../../types";
import type { LoginInput, RegisterInput } from "@billbook/shared/auth";
import { authApi, usersApi } from "../../api/endpoints";
import { setAccessToken } from "../../api/accessToken";
import { attemptRefresh } from "../../api/refresh";

interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
}

const initialState: AuthState = {
    user: null,
    isAuthenticated: false,
    isLoading: true,
    error: null
};

export const register = createAsyncThunk(
    "auth/register",
    async (data: RegisterInput, { rejectWithValue }) => {
        try {
            const session = await authApi.register(data);
            setAccessToken(session.accessToken);
            return session.user;
        } catch (err) {
            return rejectWithValue(
                err instanceof Error ? err.message : "Registration failed"
            );
        }
    }
);

export const login = createAsyncThunk(
    "auth/login",
    async (data: LoginInput ,{ rejectWithValue }) => {
        try {
            const session = await authApi.login(data);
            setAccessToken(session.accessToken);
            return session.user;
        } catch(err) {
            return rejectWithValue(
                err instanceof Error ? err.message : "Login failed"
            );
        }
    }
);

export const logout = createAsyncThunk(
    "auth/logout",
    async () => {
        await authApi.logout();
        setAccessToken(null);
    }
);

export const initializeAuth = createAsyncThunk(
    "auth/initialize",
    async (_, { rejectWithValue }) => {
        try {
            if(!await attemptRefresh()) {
                return rejectWithValue("No valid session");
            }
            return await usersApi.getMe();
        } catch (err) {
            return rejectWithValue(
                err instanceof Error ? err.message : "No valid session"
            );
        }
    }
);

export const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        clearError: (state) => { state.error = null; }
    },
    extraReducers: (builder) => {
        builder
            .addCase(logout.pending, (state) => {
                state.isLoading = true;
            })
            .addCase(logout.fulfilled, (state) => {
                state.user = null;
                state.isLoading = false;
                state.isAuthenticated = false;
                state.error = null;
            })
            .addMatcher(
                isAnyOf(register.fulfilled, login.fulfilled, initializeAuth.fulfilled),
                (state, action) => {
                    state.isLoading = false;
                    state.isAuthenticated = true;
                    state.user = action.payload;
                    state.error = null;
                }
            )
            .addMatcher(
                isAnyOf(register.pending, login.pending, initializeAuth.pending),
                (state) => {
                    state.user = null;
                    state.isLoading = true;
                    state.isAuthenticated = false;
                    state.error = null;
                }
            )
            .addMatcher(
                isAnyOf(register.rejected, login.rejected, initializeAuth.rejected),
                (state, action) => {
                    state.user = null;
                    state.isLoading = false;
                    state.isAuthenticated = false;
                    state.error = action.payload as string;
                }
            )
    }
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;