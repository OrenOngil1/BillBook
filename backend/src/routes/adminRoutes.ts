import type { Request, Response } from "express";
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { prisma } from "../db.js";
import { userParamsSchema } from "@billbook/shared/params";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/users", async (_req: Request, res: Response) => {
    const users = await prisma.user.findMany({
        where: { deletedAt: {} },
        omit: { deletedAt: false }
    });
    res.json(users);
});

router.delete("/users/:id", async (req: Request, res: Response) => {
    const { id } = userParamsSchema.parse(req.params);
    
    if (req.user!.id === id) {
        res.status(422).json({ error: "You can't delete your own account" });
        return;
    }

    await prisma.$transaction([
        prisma.user.softDelete({ where: { id } }),
        prisma.refreshToken.deleteMany({ where: { userId: id } })
    ]);

    res.status(204).end();
});

router.get("/groups", async (_req: Request, res: Response) => {
    const groups = await prisma.group.findMany({
        select: {
            id: true,
            name: true,
            inviteCode: true,
            createdAt: true,
            updatedAt: true,
            members: { select: { id: true, username: true } }
        }
    });
    res.json(groups);
});

export default router;