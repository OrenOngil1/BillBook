import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { bearer } from "./auth.js";
import { cleandb, createUser } from "../prisma/factories.js";

const ROUTE = "/api/users";

beforeEach(async () => {
    await cleandb();
});

afterAll(async () => {
    await cleandb();
    await prisma.$disconnect();
});

describe(`GET ${ROUTE}/me`, () => {
    it("returns the token's user, without the password", async () => {
        const alice = await createUser("alice");
        await createUser("bob");

        const res = await request(app).get(`${ROUTE}/me`).set(await bearer(alice.id)).expect(200);

        expect(res.body).toMatchObject({ id: alice.id, username: "alice", email: "alice@example.com", role: "USER" });
        expect(res.body).not.toHaveProperty("password");
    });

    it("returns 404 once the user is soft-deleted, though their token is still valid", async () => {
        const alice = await createUser("alice");
        const auth = await bearer(alice.id);
        await prisma.user.softDelete({ where: { id: alice.id } });

        await request(app).get(`${ROUTE}/me`).set(auth).expect(404);
    });

    it("returns 401 without a token", async () => {
        await request(app).get(`${ROUTE}/me`).expect(401);
    });
});

describe(`GET ${ROUTE}/`, () => {
    it("lists active users for an admin, without passwords", async () => {
        const admin = await createUser("admin");
        const bob = await createUser("bob");
        const gone = await createUser("gone");
        await prisma.user.softDelete({ where: { id: gone.id } });

        const res = await request(app).get(`${ROUTE}/`).set(await bearer(admin.id, "ADMIN")).expect(200);

        expect(res.body.map((u: { id: number }) => u.id).sort()).toEqual([admin.id, bob.id].sort());
        for (const user of res.body) {
            expect(user).not.toHaveProperty("password");
        }
    });

    it("returns 403 for a regular user", async () => {
        const bob = await createUser("bob");

        await request(app).get(`${ROUTE}/`).set(await bearer(bob.id)).expect(403);
    });
});
