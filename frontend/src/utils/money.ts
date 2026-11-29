import type { Currency } from "../types";

/** The user types a decimal amount; forms hold it as whole cents, the unit the API takes. */
export const toCents = (amount: string) => Math.round(Number(amount) * 100);

export const formatCents = (amountCents: number, currency: Currency) => {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
    }).format(Math.abs(amountCents / 100));
}