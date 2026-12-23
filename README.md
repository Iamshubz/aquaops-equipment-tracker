# AquaOps

AquaOps tracks marine equipment across a shared inventory. When an operator takes a camera out for inspection, they can mark it **In Use** directly in the equipment list. Everyone else with the dashboard open sees the change without refreshing.

Each item has a name, a type, a status and a generated code such as `CAM-002`. You can search by name, code or type, then filter by status. The counts at the top always cover the full inventory, even when you're looking at a filtered list.

## Run with Docker

You'll need Docker Desktop or Docker Engine with Compose v2. Run the commands from the repository root.

If you don't already have a root `.env` file, copy the template.

```sh
cp .env.example .env
```

Set the PostgreSQL password and a `JWT_SECRET` of at least 32 characters. For a local demo, fill in the two sets of `DEMO_USER_*` credentials and set both flags in the root `.env` file.

```dotenv
SEED_DEMO_DATA=true
ALLOW_DEMO_SEED=true
```

The seed script creates an admin, an operator and ten sample items. Leave demo seeding disabled outside a demo environment.

```sh
docker compose up --build -d
docker compose ps -a
```

The backend waits for PostgreSQL, applies pending migrations and runs the seed script if enabled. Once the services are healthy, open [AquaOps](http://localhost:5173). You can also check [API health](http://localhost:3000/health).

If PostgreSQL is already running on your computer, set `POSTGRES_PORT=5433` in the root `.env` before starting Compose. The backend still connects to `postgres:5432` inside Docker.

To stop the app and keep the database volume, run `docker compose down`. Start it again with `docker compose up -d`.

## Accounts and permissions

Use the **Admin** demo account to try the full workflow, including deletion. Sign in with the credentials you set in the environment file. Anyone who registers at `/register` starts as an **Operator**.

| Action | Operator (`USER`) | Admin (`ADMIN`) |
| --- | --- | --- |
| View, search and filter equipment | Yes | Yes |
| Add equipment, edit details and change status | Yes | Yes |
| Delete equipment | No | Yes |
| Manage accounts at `/users` | No | Yes |

Admins can change another user's role or remove their account. They can't demote or delete themselves.

## Try a live update

1. Sign in as Admin in a regular browser window and as Operator in a private window. Wait for **Live** in both.
2. As Admin, add a camera named **Deck Camera** and set it to **Available**. Check that it appears in the operator's window.
3. As Operator, change the camera to **In Use**. The admin's row and inventory counts should update without a refresh.
4. Disconnect the operator’s browser from the network while keeping the admin online. Change the camera to **Maintenance** as Admin. Reconnect the operator and check that the missed change appears.
5. To test reconnection, leave both windows open and run `docker compose restart backend`. Watch the connection indicator return to **Live**.
6. Delete the camera as Admin. It should disappear from both windows.

## Run locally without Docker

Use Node.js 22, npm 10 and PostgreSQL 15 or later. The Docker setup uses PostgreSQL 17.

Create the development database and a separate test database if they don't already exist. Copy the backend template only on first setup.

```sh
createdb aquaops
createdb aquaops_test
cp backend/.env.example backend/.env
```

In `backend/.env`, point `DATABASE_URL` at `aquaops` and `TEST_DATABASE_URL` at `aquaops_test`. Set `JWT_SECRET` and the demo credentials. Keep both environment files out of Git.

Start the API in one terminal.

```sh
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open a second terminal at the repository root and start the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite forwards `/api` and `/socket.io/` to the backend on port 3000. Nginx handles the same paths in Docker. Leave `VITE_API_BASE_URL` and `VITE_SOCKET_URL` blank when using either proxy.

## How updates reach other tabs

The React client sends edits to the Express API over HTTP. Prisma saves the equipment change and its event in a single PostgreSQL transaction. Socket.IO broadcasts the event after the transaction commits. If the write fails, the UI restores the previous status and other tabs receive no event.

When a client reconnects, it sends its token and the last event ID it processed. The server replays newer events. The client uses event IDs to ignore duplicates. Deleting an item leaves its event history intact, so a tab that missed the deletion can catch up.

Two people can also open the same edit form. If the client sends `expectedUpdatedAt` and the saved record has changed since then, the API returns `409 EQUIPMENT_CONFLICT`. Reopen the item to review the latest values before saving again.

## API reference

The health check, login and registration are public. Other routes require an `Authorization: Bearer <token>` header. Admin-only routes return `403` for operators.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Check database connectivity |
| POST | `/api/auth/register` | Create an operator account |
| POST | `/api/auth/login` | Sign in with email and password |
| GET | `/api/auth/me` | Get the current user and role |
| POST | `/api/auth/logout` | Revoke the session and disconnect its sockets |
| GET | `/api/equipment` | List equipment and inventory counts |
| POST | `/api/equipment` | Create an item and generate its code |
| GET | `/api/equipment/:id` | Fetch an item by UUID |
| PATCH | `/api/equipment/:id` | Edit the name, type or status |
| PATCH | `/api/equipment/:id/status` | Change only the status |
| DELETE | `/api/equipment/:id` | Delete an item (Admin) |
| GET | `/api/users` | List accounts (Admin) |
| PATCH | `/api/users/:id/role` | Change a role (Admin) |
| DELETE | `/api/users/:id` | Remove an account (Admin) |
| GET | `/api/events` | Fetch events after a cursor |

The inventory endpoint accepts `q`, `type`, `status`, `sortBy`, `sortDir`, `page` and `limit`. For example, `GET /api/equipment?q=camera&status=AVAILABLE` finds cameras ready to use. The other status values are `IN_USE` and `MAINTENANCE`.

Socket.IO uses `equipment:created`, `equipment:updated`, `equipment:statusChanged` and `equipment:deleted` for inventory changes. The server reports replay completion or failure through `equipment:sync_complete` and `equipment:sync_error`.

## Tests

Run each block from the repository root. The backend tests clean up their own data. Use a dedicated database whose name ends in `_test`.

The migration step reads `TEST_DATABASE_URL` from the backend environment and checks the database name before running migrations.

```sh
cd backend
(
  export DATABASE_URL="$(node --env-file=.env -p 'process.env.TEST_DATABASE_URL || ""')"
  node -e 'if (!new URL(process.env.DATABASE_URL).pathname.endsWith("_test")) process.exit(1)' || exit 1
  npm run db:deploy && npm test
)
```

The frontend tests run without PostgreSQL.

```sh
cd frontend
npm test
```

Both directories also support `npm run typecheck`, `npm run lint` and `npm run build`.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A port is already in use | Check `WEB_PORT`, `API_PORT` and `POSTGRES_PORT` in the root `.env`. Stop any local dev server using the same port. |
| The backend stays unhealthy | Run `docker compose logs --tail=50 backend`. Check the migration and seed output before restarting. |
| The Delete action is missing | Check your role in the profile menu. Only admins can delete equipment. |
| The dashboard stays offline | Check API health, sign in again if the session expired and verify the proxy forwards `/socket.io/`. |

## Current limits

AquaOps runs one backend instance. Running several instances would require coordinating Socket.IO broadcasts across them. The event log has no automatic cleanup yet, so it grows with each change. The browser stores the session token in `localStorage`.
