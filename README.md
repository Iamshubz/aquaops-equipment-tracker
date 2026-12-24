# AquaOps

AquaOps is a small app for keeping track of shared marine equipment. Say you're taking a camera out for an inspection: you mark it **In Use** right in the list, and everyone else with the dashboard open sees that straight away, no refresh needed.

Every item has a name, type, status and an auto-generated code like `CAM-002`. You can search by name, code or type and filter by status. The counts at the top are always for the whole inventory, not just what you've filtered down to.

## Running it with Docker

You need Docker Desktop, or Docker Engine with Compose v2. Run everything from the repo root.

First, create a `.env` file if you don't have one:

```sh
cp .env.example .env
```

Set a PostgreSQL password and a `JWT_SECRET` (at least 32 characters). If you want demo data, fill in both sets of `DEMO_USER_*` credentials and turn on these two flags:

```dotenv
SEED_DEMO_DATA=true
ALLOW_DEMO_SEED=true
```

This gives you an admin, an operator and ten sample items. Don't turn it on anywhere that isn't a demo.

Then start it up:

```sh
docker compose up --build -d
docker compose ps -a
```

The backend waits for Postgres, runs any pending migrations, and seeds the data if you asked for it. When everything shows healthy, open [localhost:5173](http://localhost:5173). There's also a [health check](http://localhost:3000/health) for the API.

Already running Postgres on your machine? Add `POSTGRES_PORT=5433` to the root `.env` before starting. Inside Docker, the backend still talks to `postgres:5432`.

`docker compose down` stops the app but keeps your data. `docker compose up -d` brings it back.

## Accounts and permissions

Log in with the **Admin** demo account (the credentials from your `.env`) if you want to try everything, including delete. Anyone who signs up at `/register` becomes an **Operator**.

| Action | Operator (`USER`) | Admin (`ADMIN`) |
| --- | --- | --- |
| View, search and filter equipment | Yes | Yes |
| Add, edit and change status | Yes | Yes |
| Delete equipment | No | Yes |
| Manage accounts at `/users` | No | Yes |

Admins can change other people's roles or remove their accounts, but they can't demote or delete themselves.

## See the live updates for yourself

1. Log in as Admin in a normal window and as Operator in a private one. Wait until both say **Live**.
2. As Admin, add a camera called **Deck Camera** with status **Available**. It should show up for the operator.
3. As Operator, switch it to **In Use**. The admin's row and counts should update on their own.
4. Take the operator's browser offline (keep the admin online), then set the camera to **Maintenance** as Admin. Reconnect the operator and the missed change should appear.
5. With both windows open, run `docker compose restart backend`. The indicator should find its way back to **Live**.
6. Delete the camera as Admin. It disappears from both.

## Running without Docker

You'll need Node.js 22, npm 10 and PostgreSQL 15 or newer (the Docker setup uses 17).

Create a dev database and a separate test database, and copy the backend env template. You only need to do this once.

```sh
createdb aquaops
createdb aquaops_test
cp backend/.env.example backend/.env
```

In `backend/.env`, point `DATABASE_URL` to `aquaops` and `TEST_DATABASE_URL` to `aquaops_test`, then set `JWT_SECRET` and the demo credentials. Don't commit either env file.

Start the API:

```sh
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

And in a second terminal, the frontend:

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` and `/socket.io/` to the backend on port 3000 (Nginx does the same in Docker), so leave `VITE_API_BASE_URL` and `VITE_SOCKET_URL` blank.

## How live updates work

Edits go from the React app to the Express API over plain HTTP. Prisma saves the change and an event record in one PostgreSQL transaction, and Socket.IO only broadcasts after that commits. If the write fails, the UI puts the old status back and nobody else hears about it.

When a client reconnects, it sends its token and the ID of the last event it handled. The server replays everything newer, and the client skips duplicates by ID. Deleting an item doesn't delete its event history, so a tab that missed the deletion can still catch up.

There's also the case where two people have the same item open for editing. If the request includes `expectedUpdatedAt` and the record has changed since, the API responds with `409 EQUIPMENT_CONFLICT`. Reopen the item, check the latest values and save again.

## API

Health, login and registration are public. Everything else needs an `Authorization: Bearer <token>` header, and admin routes return `403` to operators.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/health` | Checks the database connection |
| POST | `/api/auth/register` | Creates an operator account |
| POST | `/api/auth/login` | Logs in with email and password |
| GET | `/api/auth/me` | Returns the current user and role |
| POST | `/api/auth/logout` | Revokes the session and disconnects its sockets |
| GET | `/api/equipment` | Lists equipment with inventory counts |
| POST | `/api/equipment` | Creates an item and its code |
| GET | `/api/equipment/:id` | Gets one item by UUID |
| PATCH | `/api/equipment/:id` | Edits name, type or status |
| PATCH | `/api/equipment/:id/status` | Changes just the status |
| DELETE | `/api/equipment/:id` | Deletes an item (Admin) |
| GET | `/api/users` | Lists accounts (Admin) |
| PATCH | `/api/users/:id/role` | Changes a role (Admin) |
| DELETE | `/api/users/:id` | Removes an account (Admin) |
| GET | `/api/events` | Gets events after a cursor |

`GET /api/equipment` takes `q`, `type`, `status`, `sortBy`, `sortDir`, `page` and `limit`. For example, `?q=camera&status=AVAILABLE` finds cameras that are free. The other statuses are `IN_USE` and `MAINTENANCE`.

Inventory changes are sent as `equipment:created`, `equipment:updated`, `equipment:statusChanged` and `equipment:deleted`. After a replay, the server sends `equipment:sync_complete`, or `equipment:sync_error` if it failed.

## Tests

Run these from the repo root. Backend tests clean up after themselves, but give them their own database with a name ending in `_test`. The commands below check that before running migrations.

```sh
cd backend
(
  export DATABASE_URL="$(node --env-file=.env -p 'process.env.TEST_DATABASE_URL || ""')"
  node -e 'if (!new URL(process.env.DATABASE_URL).pathname.endsWith("_test")) process.exit(1)' || exit 1
  npm run db:deploy && npm test
)
```

Frontend tests don't need Postgres:

```sh
cd frontend
npm test
```

Both folders also have `npm run typecheck`, `npm run lint` and `npm run build`.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Port already in use | `WEB_PORT`, `API_PORT` and `POSTGRES_PORT` in the root `.env`. Also stop any local dev server on that port. |
| Backend stays unhealthy | Run `docker compose logs --tail=50 backend` and look at the migration and seed output before restarting. |
| No Delete button | Check your role in the profile menu. Only admins can delete. |
| Dashboard stays offline | Check API health, log in again if your session expired, and make sure the proxy forwards `/socket.io/`. |

## Known limitations

- It only runs as a single backend instance. Running more would mean coordinating Socket.IO broadcasts between them.
- The event log is never cleaned up, so it keeps growing.
- The session token is stored in `localStorage`.