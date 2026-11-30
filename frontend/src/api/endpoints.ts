import type { CreateExpenseInput, CreateGroupInput, CreateSettlementInput } from "@billbook/shared/groups";
import type { RegisterInput, LoginInput } from "@billbook/shared/auth";
import type { AdminGroup, AdminUser, CreatedExpense, CreatedGroup } from "../types";
import type { GroupLedger, GroupSummary, Session, Settlement, Stored, User } from "../types";
import { apiClient } from "./client";

export const groupsApi = {
    getAllMy: () => apiClient<GroupSummary[]>(`groups/me`),

    getById: (id: number) => apiClient<GroupLedger>(`groups/${id}`),

    create: (data: CreateGroupInput) =>
        apiClient<CreatedGroup>(`groups`, { method: "POST", body: data }),

    createExpense: (id: number, data: CreateExpenseInput) =>
        apiClient<CreatedExpense>(`groups/${id}/expenses`, { method: "POST", body: data }),

    createSettlement: (id: number, data: CreateSettlementInput) =>
        apiClient<Stored<Settlement>>(`groups/${id}/settlements`, { method: "POST", body: data })
};

export const authApi = {
    register: (data: RegisterInput) => 
        apiClient<Session>("auth/register", { method: "POST", body: data }),

    login: (data: LoginInput) => 
        apiClient<Session>("auth/login", { method: "POST", body: data }),

    refresh: () => apiClient<{ accessToken: string }>("auth/refresh", { method: "POST" }),

    logout: () => apiClient<void>("auth/logout", { method: "POST" })
};

export const usersApi = {
    getMe: () => apiClient<User>("users/me"),
};

export const invitesApi = {
    getByCode: (code: string) => apiClient<{ name: string }>(`invites/${code}`),

    join: (code: string) => apiClient<{ id: number }>(`invites/${code}`, { method: "POST" })
};

export const adminApi = {
    getAllUsers: () => apiClient<AdminUser[]>("admin/users"),

    deleteUserById: (id: number) => apiClient(`admin/users/${id}`, { method: "DELETE" }),

    getAllGroups: () => apiClient<AdminGroup[]>("admin/groups")
};
