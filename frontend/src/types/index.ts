import type { CreateExpenseInput, CreateGroupInput, CreateSettlementInput } from "@billbook/shared/groups";
import { Currency, type Role } from "@billbook/shared/enums";

export { Currency };
export const CURRENCIES = Object.values(Currency);

// What the client sends comes from the shared schemas; these add what the server fills in.
export type Expense = CreateExpenseInput["expense"] & { payerId: number };
export type Share = CreateExpenseInput["shares"][number];
export type Settlement = CreateSettlementInput & { userFromId: number };

// JSON has no dates: timestamps arrive as ISO strings.
export type Stored<T> = T & { id: number; createdAt: string };

// email and username are null once a user is soft-deleted.
export type User = Stored<{ username: string | null; email: string | null; role: Role; updatedAt: string }>;

export type Member = Pick<User, "id" | "username">;

export type Group = Stored<Pick<CreateGroupInput, "name">>;

export type GroupDetails = Group & {
    inviteCode: string;
    members: Member[];
    expenses: (Stored<Expense> & { shares: Share[] })[];
    settlements: Stored<Settlement>[];
};

export type CreatedGroup = Group & { members: Member[] };

// Admin endpoints also return soft-deleted users, so deletedAt is exposed.
export type AdminUser = User & { deletedAt: string | null };

export type AdminGroup = Group & { inviteCode: string; updatedAt: string; members: Member[] };

export type CreatedExpense = Stored<Expense> & { shares: Stored<Share>[] };

// Soft-deleted users keep their rows but lose their username (null in the API).
export const DELETED_USER = "Deleted User";

export type Balance = {
    userId: number;
    username: string | null;
    currency: Currency;
    amountCents: number;
};

// Narrows away soft-deleted users, e.g. to hide their balances or keep them out of pickers.
export type ActiveUser<T extends { username: string | null }> = T & { username: string };
export const isActiveUser = <T extends { username: string | null }>(item: T): item is ActiveUser<T> =>
    item.username !== null;

export type GroupSummary = {
    group: Group,
    balances: Balance[]
};

export type GroupLedger = {
    group: GroupDetails,
    balances: Balance[]
};

export type Session = {
    user: User;
    accessToken: string;
}