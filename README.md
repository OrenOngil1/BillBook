# BillBook

Split shared expenses within a group and see who owes whom, in each currency.

BillBook tracks groups of people, the expenses they share, and the settlements
they pay each other. For each group it shows your balance with every other
member: who owes you, and whom you owe.

The repository is a monorepo of three npm workspaces: `backend/` (the API),
`frontend/` (the app), and `shared/` (the request schemas and enums both use).
Dependencies install once, from the root, into a single lockfile.

## Table of Contents

- [Background](#background)
- [Install](#install)
- [Usage](#usage)
- [Known limitations](#known-limitations)
- [API](#api)
- [Contributing](#contributing)
- [License](#license)

## Background

BillBook is a personal learning project. I'm using it to go deeper into the
React and Node stack. 
The domain is simple on purpose, so the interesting work is
in getting the details right.

The domain rules:

- **Money is exact.** Amounts are stored as integer cents, never floats.
- **Currencies don't mix.** Balances are kept per currency and never converted.
- **Splits must add up.** Every expense is divided into shares that sum exactly to
  its total. The payer doesn't need a share of their own, so they can pay for
  others alone, and shares of zero aren't stored.
  Overpaying a settlement is allowed; the balance simply flips.
- **Removing a user doesn't break history.** Users are soft-deleted: their personal
  details are erased, but past expenses still add up.

The engineering around them:

- **Authentication.** Short-lived JWT access tokens, and refresh tokens that are
  replaced on every use. The refresh token lives in an httpOnly cookie, and the
  database stores only its SHA-256 hash. Passwords are hashed with argon2id.
- **Validation.** Request bodies are checked against zod schemas before they
  reach a handler. The app's forms check the same schemas, from `shared/`, so
  the two can't disagree on what's valid. The environment is checked at startup.
- **Defensive defaults.** Security headers, rate limiting, and an error handler
  that maps validation and database errors to HTTP statuses without leaking
  internal details.
- **Observability.** Structured JSON logs, each tagged with the request it came
  from, and health and readiness endpoints.
- **Tests at two levels.** On the backend, unit tests with a mocked database
  client, and integration tests against a real PostgreSQL database. On the
  frontend, component tests, and flows that run the real API client against a
  faked `fetch`. CI runs them on every push and pull request to `main`.

The stack is Express 5, Prisma 7 and PostgreSQL 18 on the backend, and React 19,
React Router, TanStack Query and Redux Toolkit on the frontend, all in
TypeScript. Logging is pino, validation is zod, forms use react-hook-form, and
tokens are signed with jose.

## Install

### Dependencies

- [Node.js](https://nodejs.org/) 26 (the version CI uses)
- [Docker](https://www.docker.com/), to run PostgreSQL

### Steps

Start a PostgreSQL container for development. Its data lives in the
`postgres-data` volume, so it survives restarts:

```bash
docker run -d --name billbook-db \
  -e POSTGRES_USER=user -e POSTGRES_PASSWORD=password -e POSTGRES_DB=db \
  -v postgres-data:/var/lib/postgresql \
  -p 5432:5432 postgres:18
```

Later, `docker start billbook-db` brings it back up.

Install the dependencies of all three workspaces, from the repository root:

```bash
npm install
```

Set up the backend. The example config already points at this database:

```bash
cd backend
cp .env.example .env
```

`.env` contains a placeholder `JWT_ACCESS_SECRET`. Replace it with a random
string of at least 32 characters; the server refuses to start with a shorter
one. This prints a suitable value:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Then create the tables and fill them with sample data:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

Create `frontend/.env`:

```
VITE_API_URL=http://localhost:3000/api
```

## Usage

Run the backend and the frontend in two terminals:

```bash
cd backend && npm run dev     # API on http://localhost:3000
cd frontend && npm run dev    # app on http://localhost:5173
```

Open <http://localhost:5173> and sign up, or sign in as one of the sample users
from the seed script: `alice`, `bob`, `carol` or `dave`, each at
`<name>@example.com` with the password `password123`. Alice is an admin, so she
also gets an **Admin** link to the admin panel at `/admin`, where she can see
every user and group and delete users.

To add people to a group, open it and use **Copy link**. Anyone who's signed in
and opens that invite link can join.

### Using the API directly

Register a user, keeping the refresh cookie in `cookies.txt`:

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","username":"me","password":"at-least-8-chars"}'
```

The response holds an `accessToken`. Send it with each group request:

```bash
curl http://localhost:3000/api/groups/me -H "Authorization: Bearer <accessToken>"
```

Access tokens expire after 15 minutes. To get a new one, refresh with the cookie:

```bash
curl -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/auth/refresh
```

### Tests

The backend's integration tests use their own database, `testdb`, on the
development PostgreSQL container. It's created and migrated automatically; you
only need the config file:

```bash
cp backend/.env.test.example backend/.env.test
```

Its `JWT_ACCESS_SECRET` also needs at least 32 characters. Then, with the
database running:

```bash
cd backend && npm test     # unit + integration tests
cd frontend && npm test
```

### Production build

`docker compose up --build` builds and runs the whole stack, with its own
PostgreSQL. It isn't the development database: it's a separate database, in its
own volume. It also uses ports 5432 and 3000, so stop the development backend
and the development database (`docker stop billbook-db`) first.

The app is served on <http://localhost> and the API on <http://localhost:3000>.
This build starts with an **empty database**, and the seed script refuses to run
in production.

The `JWT_ACCESS_SECRET` in `docker-compose.yml` is a placeholder for running the
build locally. A real deployment sets its own secret through the environment.

## Known limitations

- **Signing out doesn't end the access token.** Signing out deletes the refresh token,
  but an access token that was already issued keeps working until it expires, up
  to 15 minutes later.
- **Admins can only be made in the database.** Nothing in the API or the app
  assigns the `ADMIN` role; the seed script makes Alice one.
- **Users can't manage their own accounts.** Nobody can edit their details, and
  only an admin can delete a user.
- **Invite links can't be revoked.** A group's invite code never changes, so anyone
  who has the link can join. Members also can't leave a group.
- **Rate limits live in memory.** Counts are kept per server process and reset when
  it restarts.

## API

All routes live under `/api`. Amounts are integer cents, and `currency` is one of
`USD`, `EUR` or `ILS`.

### Auth

| Method | Route | Body | Returns |
| ------ | ----- | ---- | ------- |
| `POST` | `/auth/register` | `{ email, username, password }` | `201` with `{ user, accessToken }`, and sets the refresh cookie |
| `POST` | `/auth/login` | `{ email, password }` | `200` with `{ user, accessToken }`, sets the refresh cookie, and ends your other sessions |
| `POST` | `/auth/refresh` | | `200` with `{ accessToken }`, and replaces the refresh cookie |
| `POST` | `/auth/logout` | | `204`, and clears the refresh cookie |

Passwords need at least 8 characters. Access tokens last 15 minutes and refresh
tokens 7 days. The refresh cookie is httpOnly, `SameSite=Strict`, and only sent
to `/api/auth`. Each refresh token works once: refreshing replaces it with a new
one.

### Groups

Every group route needs an `Authorization: Bearer <accessToken>` header.

| Method | Route | Body | Returns |
| ------ | ----- | ---- | ------- |
| `GET` | `/groups/me` | | Your groups, each with your balances |
| `GET` | `/groups/:id` | | The group with its invite code, its members, the expenses and settlements involving you, and your balances |
| `POST` | `/groups` | `{ name }` | `201` with the new group. You're its only member; others join through its invite code |
| `POST` | `/groups/:id/expenses` | `{ expense: { description, amountCents, currency }, shares: [{ owerId, amountCents }] }` | The new expense, paid by you |
| `POST` | `/groups/:id/settlements` | `{ userToId, amountCents, currency }` | The new settlement, paid by you |

Admins can open any group by id; to list every group, see [Admin](#admin).
A share's `amountCents` can be `0`; shares of zero aren't stored.

### Invites

Both routes need an `Authorization: Bearer <accessToken>` header. `:code` is a
group's invite code, a UUID.

| Method | Route | Body | Returns |
| ------ | ----- | ---- | ------- |
| `GET` | `/invites/:code` | | `{ name }` of the group the code belongs to |
| `POST` | `/invites/:code` | | `{ id }` of the group, after adding you to it. Joining a group you're already in changes nothing |

### Users

Needs an `Authorization: Bearer <accessToken>` header.

| Method | Route | Body | Returns |
| ------ | ----- | ---- | ------- |
| `GET` | `/users/me` | | You, without your password |

### Admin

Every admin route needs an `Authorization: Bearer <accessToken>` header from a
user with the `ADMIN` role; anyone else gets `403`.

| Method | Route | Body | Returns |
| ------ | ----- | ---- | ------- |
| `GET` | `/admin/users` | | Every user, deleted ones included, with `deletedAt`. Never includes passwords |
| `DELETE` | `/admin/users/:id` | | `204`. Soft-deletes the user and ends all their sessions. You can't delete yourself |
| `GET` | `/admin/groups` | | Every group with its invite code and members. Deleted members have a `null` username |

### Health

These live at the root, not under `/api`.

| Method | Route | Returns |
| ------ | ----- | ------- |
| `GET` | `/healthz` | `200` while the server is running |
| `GET` | `/readyz` | `200` when the database is reachable, `503` when it isn't |

### Errors

Errors come back as `{ "error": "..." }`, except for rate-limit responses:

- `400`: the body isn't valid JSON, or fails validation. Validation errors list
  every problem: `{ "error": [{ "path", "message" }] }`.
- `401`: the access token is missing, invalid or expired; the email or password
  is wrong; or the refresh cookie is missing or no longer valid. An expired
  access token has its own message, so a client knows to refresh.
- `403`: you're not allowed to use the route, e.g. a regular user calling an
  admin route.
- `404`: the group doesn't exist, you aren't a member of it, an invite code
  doesn't match any group, a user doesn't exist or is already deleted, or your
  own user has been deleted.
- `409`: the record already exists, e.g. an email that's already registered.
- `422`: the request breaks a rule, e.g. shares that don't add up to the total,
  a user who isn't in the group, or an admin deleting their own account.
- `429`: too many requests. Each IP gets 100 API requests and 5 failed auth
  requests per 15 minutes.

## Contributing

This is a personal learning project, so I'm not accepting pull requests or
issues.

## License

[MIT](LICENSE) © Oren Ongil
