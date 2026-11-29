import { Router } from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../db.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';

const router = Router();

router.get("/me", authenticate, async (req: Request, res: Response) => {
    const { id } = req.user!;
    const user = await prisma.user.findUnique({
        where: { id }
    });

    if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
    }
    
    res.json(user);
});

router.get("/", authenticate, authorize("ADMIN"), async (_req: Request, res: Response) => {
    const users = await prisma.user.findMany();
    res.json(users);
});

export default router;