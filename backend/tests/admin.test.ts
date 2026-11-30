import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { bearer } from "./auth.js";
import { cleandb, createUser, createGroup } from "../prisma/factories.js";

const ROUTE = "/api/admin";

beforeEach(async () => {
    await cleandb();
});

afterAll(async () => {
    await cleandb();
    await prisma.$disconnect();
});

describe(`GET ${ROUTE}/users`, () => {
    it("lists every user, soft-deleted ones included, without passwords", async () => {
        const admin = await createUser("admin");
        const gone = await createUser("gone");
        await prisma.user.softDelete({ where: { id: gone.id } });

        const res = await request(app).get(`${ROUTE}/users`).set(await bearer(admin.id, "ADMIN")).expect(200);

        expect(res.body).toHaveLength(2);
        expect(res.body.find((u: { id: number }) => u.id === admin.id)).toMatchObject({ deletedAt: null });
        expect(res.body.find((u: { id: number }) => u.id === gone.id)).toMatchObject({ username: null, deletedAt: expect.any(String) });
        for (const user of res.body) {
            expect(user).not.toHaveProperty("password");
        }
    });

    it("returns 403 for a regular user", async () => {
        const bob = await createUser("bob");

        await request(app).get(`${ROUTE}/users`).set(await bearer(bob.id)).expect(403);
    });
});

describe(`DELETE ${ROUTE}/users/:id`, () => {
    it("soft-deletes the user and revokes their refresh tokens", async () => {
        const admin = await createUser("admin");
        const bob = await createUser("bob");
        await prisma.refreshToken.create({ data: { token: "bob-token", userId: bob.id, expiresAt: new Date(Date.now() + 60_000) } });

        await request(app).delete(`${ROUTE}/users/${bob.id}`).set(await bearer(admin.id, "ADMIN")).expect(204);

        expect(await prisma.user.findUnique({ where: { id: bob.id } })).toBeNull();
        expect(await prisma.refreshToken.count({ where: { userId: bob.id } })).toBe(0);
    });

    it("returns 404 for a user who doesn't exist or is already deleted", async () => {
        const admin = await createUser("admin");
        const gone = await createUser("gone");
        await prisma.user.softDelete({ where: { id: gone.id } });
        const auth = await bearer(admin.id, "ADMIN");

        await request(app).delete(`${ROUTE}/users/${gone.id}`).set(auth).expect(404);
        await request(app).delete(`${ROUTE}/users/${gone.id + 1000}`).set(auth).expect(404);
    });

    it("refuses to let an admin delete their own account", async () => {
        const admin = await createUser("admin");

        await request(app).delete(`${ROUTE}/users/${admin.id}`).set(await bearer(admin.id, "ADMIN")).expect(422);

        expect(await prisma.user.findUnique({ where: { id: admin.id } })).not.toBeNull();
    });
});

describe(`GET ${ROUTE}/groups`, () => {
    it("lists groups with their members, deleted members as null usernames", async () => {
        const admin = await createUser("admin");
        const alice = await createUser("alice");
        const gone = await createUser("gone");
        const group = await createGroup("flat", [alice.id, gone.id]);
        await prisma.user.softDelete({ where: { id: gone.id } });

        const res = await request(app).get(`${ROUTE}/groups`).set(await bearer(admin.id, "ADMIN")).expect(200);

        expect(res.body).toEqual([{
            id: group.id,
            name: "flat",
            inviteCode: expect.any(String),
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            members: expect.arrayContaining([{ id: alice.id, username: "alice" }, { id: gone.id, username: null }])
        }]);
    });
});
