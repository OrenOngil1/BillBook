import type { Request, Response } from "express";
import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate } from "../middleware/authenticate.js";
import { inviteParamsSchema } from "@billbook/shared/params";

const router = Router();

router.get("/:code", authenticate, async (req: Request, res: Response) => {
    const { code } = inviteParamsSchema.parse(req.params);

    const group = await prisma.group.findUnique({
        where: { inviteCode: code }
    });

    if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
    }

    res.json({ name: group.name });
});

router.post("/:code", authenticate, async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { code } = inviteParamsSchema.parse(req.params);

    const group = await prisma.group.update({
        where: { inviteCode: code },
        data: {
            members: { connect: { id: userId } }
        }
    });

    return res.json({ id: group.id });
});

export default router;
