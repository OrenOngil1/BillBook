// Mirror the Prisma enums; backend/src/enums.test.ts fails if they drift.
export const Currency = {
    USD: "USD",
    EUR: "EUR",
    ILS: "ILS"
} as const;
export type Currency = (typeof Currency)[keyof typeof Currency];

export const Role = {
    USER: "USER",
    ADMIN: "ADMIN"
} as const;
export type Role = (typeof Role)[keyof typeof Role];
