import { prisma } from "../db.js";
import { logger } from "../logger.js";

// One-off backfill between the expand and contract migrations for Group.inviteCode.
// Safe to rerun: it only touches groups still missing a code, one short transaction per batch.
// Local: npx tsx src/scripts/backfillInviteCodes.ts
// Prod:  docker compose run --rm backend node dist/scripts/backfillInviteCodes.js
const BATCH_SIZE = 1_000;

async function backfillInviteCodes() {
    const startedAt = Date.now();
    let total = 0;
    logger.info({ batchSize: BATCH_SIZE }, "Backfilling group invite codes");

    // Updated rows stop matching IS NULL, so each pass picks up the next batch without a cursor.
    while (true) {
        const updated = await prisma.$executeRaw`
            UPDATE "Group" SET "inviteCode" = gen_random_uuid()
            WHERE id IN (
                SELECT id FROM "Group" WHERE "inviteCode" IS NULL ORDER BY id LIMIT ${BATCH_SIZE}
            )`;
        if (updated === 0) {
            break;
        }
        total += updated;
        logger.info({ updated, total }, "Backfilled batch");
    }

    logger.info({ total, durationMs: Date.now() - startedAt }, "Backfill complete: every group has an invite code");
}

backfillInviteCodes()
    .catch((err) => {
        logger.error(err, "Backfill failed; rerun to resume");
        // exitCode rather than process.exit(), so the logger flushes before the process ends.
        process.exitCode = 1;
    })
    .finally(async () => await prisma.$disconnect())
    .catch((err) => {
        logger.error(err, "Database disconnection failed");
        process.exitCode = 1;
    });
