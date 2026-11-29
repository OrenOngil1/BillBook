import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { prisma } from "../src/db.js";
import { app } from "../src/app.js";
import { createAuthedUser, type AuthedUser } from "./auth.js";
import { cleandb, createGroup } from "../prisma/factories.js";

const ROUTE = "/api/invites";

beforeEach(async () => {
    await cleandb();
});

afterAll(async () => {
    await cleandb();
    await prisma.$disconnect();
});

function previewInvite(inviteCode: string, user: AuthedUser) {
    return request(app).get(`${ROUTE}/${inviteCode}`).set(user.auth);
}

function joinGroup(inviteCode: string, user: AuthedUser) {
    return request(app).post(`${ROUTE}/${inviteCode}`).set(user.auth);
}

function getGroup(groupId: number, user: AuthedUser) {
    return request(app).get(`/api/groups/${groupId}`).set(user.auth);
}

describe(`GET ${ROUTE}/:code`, () => {
    it("shows a non-member only the group's name", async () => {
        const alice = await createAuthedUser("alice");
        const bob = await createAuthedUser("bob");
        const group = await createGroup("trip", [alice.id]);

        const res = await previewInvite(group.inviteCode, bob).expect(200);

        expect(res.body).toEqual({ name: "trip" });
    });

    it("doesn't add the user to the group", async () => {
        const alice = await createAuthedUser("alice");
        const bob = await createAuthedUser("bob");
        const group = await createGroup("trip", [alice.id]);

        await previewInvite(group.inviteCode, bob).expect(200);

        await getGroup(group.id, bob).expect(404);
    });
});

describe(`POST ${ROUTE}/:code`, () => {
    it("adds the user to the group, which they can then open", async () => {
        const alice = await createAuthedUser("alice");
        const bob = await createAuthedUser("bob");
        const group = await createGroup("trip", [alice.id]);

        await joinGroup(group.inviteCode, bob).expect(200);

        const fetched = await getGroup(group.id, bob).expect(200);
        expect(fetched.body.group.members.map((m: { id: number }) => m.id).sort()).toEqual([alice.id, bob.id].sort());
    });

    it("keeps a single membership when a member joins again", async () => {
        const alice = await createAuthedUser("alice");
        const group = await createGroup("trip", [alice.id]);

        await joinGroup(group.inviteCode, alice).expect(200);

        const fetched = await getGroup(group.id, alice).expect(200);
        expect(fetched.body.group.members).toHaveLength(1);
    });
});

describe.each(["get", "post"] as const)("%s with a bad code or no token", (method) => {
    it("returns 404 for an unknown code", async () => {
        const bob = await createAuthedUser("bob");

        await request(app)[method](`${ROUTE}/${randomUUID()}`).set(bob.auth).expect(404);
    });

    it("returns 400 for a code that isn't a UUID", async () => {
        const bob = await createAuthedUser("bob");

        await request(app)[method](`${ROUTE}/not-a-uuid`).set(bob.auth).expect(400);
    });

    it("returns 401 without a token", async () => {
        const alice = await createAuthedUser("alice");
        const group = await createGroup("trip", [alice.id]);

        await request(app)[method](`${ROUTE}/${group.inviteCode}`).expect(401);
    });
});
