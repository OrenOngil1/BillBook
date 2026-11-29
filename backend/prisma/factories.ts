import { prisma } from "../src/db.js";
import type { Currency, Role } from "../src/generated/prisma/enums.js";
import { hashPassword } from "../src/utils/hashing.js";

export type ShareInput = { owerId: number; amountCents: number };

export async function cleandb() {
    // TRUNCATE rather than deleteMany so ids restart at 1, keeping seeded and test ids predictable.
    // CASCADE empties every table that references these two: expenses, shares, settlements, memberships.
    await prisma.$executeRaw`TRUNCATE TABLE "User", "Group" RESTART IDENTITY CASCADE`;
}

// Without a password the user can't sign in; tests skip it because argon2 is deliberately slow.
export async function createUser(username: string, { password, role }: { password?: string; role?: Role } = {}) {
    return prisma.user.create({
        data: {
            username,
            email: `${username}@example.com`,
            password: password && await hashPassword(password),
            role,
        },
    });
}

export function createGroup(name: string, memberIds: number[]) {
    return prisma.group.create({
        data: { name, members: { connect: memberIds.map((id) => ({ id })) } },
    });
}

// The total is derived from the shares, so a created expense always satisfies "shares add up".
export function createExpense(
    groupId: number,
    payerId: number,
    description: string,
    currency: Currency,
    shares: ShareInput[]
) {
    return prisma.expense.create({
        data: {
            groupId,
            payerId,
            description,
            currency,
            amountCents: shares.reduce((total, share) => total + share.amountCents, 0),
            shares: { create: shares },
        },
    });
}
