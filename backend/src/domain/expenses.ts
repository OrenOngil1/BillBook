import createError from "http-errors";
import type { Expense, Share } from "../generated/prisma/client.js";

export function assertValidSplit(
    expense: Pick<Expense, "amountCents">,
    shares: Pick<Share, "owerId" | "amountCents">[]
) {
    if (shares.length < 1) {
        throw createError(422, "Expenses must be shared by some people");
    }

    const total = shares.reduce((acc: number, share) => share.amountCents + acc, 0);
    if (total !== expense.amountCents) {
        throw createError(422, "Total of shares must be equal to the expene");
    }
}