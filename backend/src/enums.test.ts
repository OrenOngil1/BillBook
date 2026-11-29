import { expect, it } from "vitest";
import { Currency, Role } from "@billbook/shared/enums";
import { Currency as DbCurrency, Role as DbRole } from "./generated/prisma/enums.js";

it.each([
    ["Currency", Currency, DbCurrency],
    ["Role", Role, DbRole],
])("keeps the shared %s in sync with the Prisma enum", (_, shared, db) => {
    expect(Object.values(shared).sort()).toEqual(Object.values(db).sort());
});
