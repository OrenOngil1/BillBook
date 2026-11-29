import z from "zod";

// URL params arrive as strings, hence the coercion. Ids are Postgres INTs: positive, and no larger than INT's max,
// which a URL can still carry but no row can have (Prisma would reject the query with a 500).
const id = z.coerce.number().int().positive().max(2_147_483_647);

export const groupParamsSchema = z.object({ id });

export const inviteParamsSchema = z.object({ code: z.uuid({ version: "v4" }) });
