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
