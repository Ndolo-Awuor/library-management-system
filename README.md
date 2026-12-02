# Library Management System — Week 5

A library catalog with a React frontend and a NestJS and PostgreSQL backend, built as a full-stack course project.

The Week 5 assignment adds borrow requests, persisted space bookings, librarian administration, and backend fine calculation. Optional features include librarian frontend pages and Paystack test-mode fine payments.

For a beginner-friendly explanation of the code and concepts, see [Week 5: How the library transactions work](docs/week-5-explained.md).

## Contents

- [Week 5 deliverables](#week-5-deliverables)
- [Week 4 deliverables](#week-4-deliverables)
- [Week 3 deliverables](#week-3-deliverables)
- [Week 2 backend features](#week-2-backend-features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Database models](#database-models)
- [Schema decisions](#schema-decisions)
- [Getting started](#getting-started)
- [Sample data](#sample-data)
- [Available endpoints](#available-endpoints)
- [Build and tests](#build-and-tests)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Current scope](#current-scope)
- [Author and license](#author-and-license)

## Week 5 deliverables

- **Borrowing:** Signed-in patrons can request a book from their reading list and view their requests. Librarians approve or reject requests, issue books, and record returns.
- **Inventory and fines:** Issuing a book decreases available copies; returning it restores one. The server calculates the fine using the due date, with a default rate of KES 10 per started 24-hour period late.
- **Space bookings:** The protected form saves bookings. The server checks for overlapping confirmed bookings and locks the space during the check and insert, preventing concurrent double booking.
- **Librarian dashboard:** Librarians can list and update requests, view bookings, and cancel confirmed bookings.
- **Paystack test mode:** A patron can start a test checkout for an unpaid fine. The server verifies the reference, test domain, amount, and currency with Paystack before marking it paid. Test credentials are required; this does not accept live keys.

Request statuses follow REQUESTED → APPROVED → BORROWED → RETURNED, with REJECTED, CANCELLED, and OVERDUE as appropriate alternatives. A book's title and author are saved on the request as a historical snapshot. Book and user deletion are restricted while a request references them.

## Week 4 deliverables

- **Reading list:** Add and remove books, clear the list, and see its count in the navigation bar. A guest's list is stored in browser localStorage.
- **Authentication:** Register and log in through the API. The browser stores the JWT and checks the session on reload.
- **Protected booking page:** Visitors are redirected to login before accessing the space-booking form. Week 5 connects the form to saved reservations.
- **Optional account merge:** After sign-in, guest books are merged into the account's database-backed reading list. Signed-in changes are saved through authenticated API requests. The guest list is retained if the merge cannot be confirmed.

JWTs stored in localStorage can be exposed by cross-site scripting; a production deployment would need a more comprehensive security design.

## Week 3 deliverables

- **Responsive catalog:** A grid of book cards fetched from the library API.
- **Book details:** A detail page at `/books/:id` with the book's description, genre, ISBN, and availability.
- **Search and filtering:** Search by title or author with a 400 ms debounce, and filter by genre.
- **Request states:** Loading, error, and empty messages for the catalog; the detail page also handles missing books.
- **Optional features:** Sort matching books by title or author, and show skeleton cards while the catalog loads.

## Week 2 backend features

- **Catalog CRUD:** Create, list, retrieve, update, and delete books and genres. Catalog changes require a librarian account.
- **Catalog queries:** Filter books by genre, search by title or author, and use page-based pagination.
- **Input validation:** DTOs validate book and genre requests; the global validation pipe rejects unexpected fields.
- **Authentication:** Registration and login issue JWTs; passwords are hashed with bcrypt before storage.
- **Authorization:** JWT and role guards protect librarian-only routes. Public registration creates patron accounts.
- **Optional features:** An authenticated `GET /users/profile` endpoint and a login limit of five requests per minute per client.
- **Postman collection:** Requests are included in [docs/postman_collection.json](docs/postman_collection.json).

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, React Router, Axios, CSS |
| Backend | NestJS 11, TypeScript, Node.js, Express adapter |
| Database | PostgreSQL, Prisma 7, `@prisma/adapter-pg`, `pg` |
| Authentication and validation | Passport JWT, NestJS JWT, bcrypt, class-validator, class-transformer |
| Development tooling | Nest CLI, Jest, Supertest, ESLint, Prettier, Postman |

Dependency ranges and scripts are defined in [api/package.json](api/package.json) and [client/package.json](client/package.json); each folder has its own package lock file.

## Architecture

```text
React frontend (client/)
  └── Axios HTTP request → NestJS controller → service → PrismaService → PostgreSQL
        ├── Books and genres: catalog queries and changes
        ├── Auth: registration, login, JWT and role guards
        ├── Users: authenticated profile
        ├── Reading list: account-specific saved books and guest-list merge
        └── Borrow requests, bookings, admin and test payments

Prisma seed script → upsert genres, books and study spaces
```

DTOs validate incoming values, while JWT and role guards check access before protected handlers run. The Prisma client is generated into `api/generated/prisma/`.

## Database models

The schema is defined in [schema.prisma](api/prisma/schema.prisma).

| Model | Main fields and constraints |
| --- | --- |
| `User` | Integer `id`, unique `email`, hashed `password`, and `role` defaulting to `PATRON` |
| `Genre` | Integer `id`, unique `name`, unique `slug`, and related books |
| `Book` | Integer `id`, title, author, unique ISBN, description, optional cover image, copy counts, required genre, and creation timestamp |
| `ReadingListEntry` | A user and book pair, with an added timestamp and a composite primary key that prevents duplicates |
| `BorrowRequest` | User, book snapshot, status, dates and server-calculated fine |
| `Space` / `Booking` | Study space and user reservation with date, times and status |
| `FinePayment` | One test payment reference per fine with amount and verification status |

`totalCopies` and `availableCopies` default to 1 in the schema. The book create service sets `availableCopies` to the submitted `totalCopies`. Reading-list entries and borrow requests link users to books.

## Schema decisions

### Why does Book reference Genre through a foreign key?

Many books share a genre. Storing a required `genreId` reference keeps each genre's name in one row and ensures that each book references an existing genre.

### Why does User use an enum for its role?

The `Role` enum limits values to `PATRON` and `LIBRARIAN`. The generated TypeScript types and PostgreSQL enum constrain the allowed values, while the Week 2 guards enforce role-based access to protected routes.

## Getting started

### Prerequisites

- Node.js 24 and npm for the documented development workflow.
- A running PostgreSQL database, local or hosted, and credentials for the intended development database.
- Bash/Git Bash for the commands below.

### 1. Install dependencies

From the repository root:

```bash
cd api
npm ci
```

### 2. Configure the database connection

For a fresh setup only, copy the example without overwriting an existing `.env`:

```bash
cp .env.example .env
```

Set `DATABASE_URL` in the private `api/.env` file to your PostgreSQL connection string. Use your provider's required SSL settings and URL-encode special characters in credentials where needed. Add `JWT_SECRET` with a private random value of at least 32 characters. For example, generate a value with:

```bash
node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))'
```

Place the generated value after `JWT_SECRET=` in `.env`. Keep the value private and do not commit `.env`. The JWT signing and verification configuration reads this same secret.

### 3. Generate the client and apply the migration

From `api`, after checking that `DATABASE_URL` points to the intended development database:

```bash
npx prisma generate --config prisma7.config.ts
npx prisma migrate deploy --config prisma7.config.ts
```

The explicit configuration path selects [prisma7.config.ts](api/prisma7.config.ts).

### 4. Add sample data

```bash
npx prisma db seed --config prisma7.config.ts
```

See [Sample data](#sample-data) for what this inserts.

### 5. Start the application

```bash
npm run start:dev
```

The default address is `http://localhost:3000`; the server uses `PORT` when supplied. PostgreSQL must be reachable during application startup. For backend-specific notes, see the [API README](api/README.md).

### 6. Start the React frontend

Keep the API terminal running. In a second Git Bash terminal, from the repository root:

```bash
cd client
npm ci
```

The assignment's `client/.env` defines `VITE_API_URL=http://localhost:3000`. Adjust it if your API uses another address, and restart Vite after changing it. Vite exposes `VITE_` variables to the browser, so do not put passwords, JWT secrets, or database credentials in this file. The backend's `api/.env` must remain private.

```bash
npm run dev
```

Open the local address printed by Vite, commonly `http://localhost:5173`. See the [client README](client/README.md) for frontend details.

### Optional: configure Paystack test mode

To exercise the sandbox checkout, add `PAYSTACK_SECRET_KEY` with a private Paystack **test** secret key beginning `sk_test_` to `api/.env`. Set `PAYSTACK_CALLBACK_URL=http://localhost:5173/payment/callback` for the local frontend, then restart the API. Do not put the secret in `client/.env`, commit it, or share it. The backend rejects live keys.

In My requests, a patron with a returned book and an unpaid fine can start a Paystack test checkout. After redirect, the API verifies the test transaction before marking the fine paid. A Paystack account with test-mode access and a supported test currency are required. The automated payment test uses a simulated Paystack response; a real sandbox checkout still requires valid test credentials.

## Sample data

The [seed script](api/prisma/seed.ts) upserts four genres, 15 sample books, and two study spaces. New books receive three total and available copies. Existing matching records are left unchanged; the placeholder ISBNs are demo identifiers, not verified publication ISBNs. The seed does not create users.

Public registration creates a `PATRON`. For local development, [create-librarian.ts](api/scripts/create-librarian.ts) can create a separate librarian account using the environment variables `LIBRARIAN_EMAIL` and `LIBRARIAN_PASSWORD`. It refuses to change an existing account. Use a development database and private credentials:

```bash
export LIBRARIAN_EMAIL='your-librarian@example.test'
read -r -s -p 'Practice password: ' LIBRARIAN_PASSWORD
echo
export LIBRARIAN_PASSWORD
npx tsx scripts/create-librarian.ts
unset LIBRARIAN_EMAIL LIBRARIAN_PASSWORD
```

The password must be at least 12 characters and no more than 72 UTF-8 bytes. Never commit real credentials.

## Available endpoints

| Method | Route | Access and purpose |
| --- | --- | --- |
| GET | `/` | Public starter greeting |
| GET | `/books`, `/books/:id` | Public catalog list and individual book |
| POST, PATCH, DELETE | `/books`, `/books/:id` | Librarian-only book changes |
| GET | `/genres`, `/genres/:id` | Public genre list and individual genre |
| POST, PATCH, DELETE | `/genres`, `/genres/:id` | Librarian-only genre changes |
| POST | `/auth/register`, `/auth/login` | Register a patron or log in and receive a token |
| GET | `/auth/me`, `/users/profile` | Current authenticated user's safe identity |
| GET | `/reading-list` | Retrieve the signed-in user's reading list |
| POST | `/reading-list/merge` | Merge book IDs into the signed-in user's list |
| DELETE | `/reading-list/:bookId`, `/reading-list` | Remove one book or clear the signed-in user's list |
| POST | `/borrow-requests` | Submit a book request as a signed-in patron |
| GET | `/borrow-requests/mine` | List the signed-in user's requests |
| PATCH | `/borrow-requests/:id` | Librarian status update |
| GET | `/spaces` | List study spaces |
| POST | `/bookings` | Create a signed-in user's booking if the time is free |
| GET | `/bookings/mine` | List the signed-in user's bookings |
| GET | `/admin/borrow-requests`, `/admin/bookings` | Librarian lists |
| PATCH | `/admin/borrow-requests/:id`, `/admin/bookings/:id/cancel` | Librarian status update or booking cancellation |
| POST | `/payments/borrow-requests/:id/initialize`, `/payments/verify/:reference` | Owner-only Paystack test checkout and server verification |

The catalog list accepts `genreId`, `search`, `page`, and `limit`, for example:

```bash
curl 'http://localhost:3000/books?search=hobbit&page=1&limit=2'
```

Send the token as `Authorization: Bearer <token>` for protected routes. The login route allows five requests per 60 seconds per tracked client using the default in-memory limiter. Import the [Postman collection](docs/postman_collection.json) for examples; set credentials and tokens privately rather than saving them into the shared collection.

## Build and tests

Frontend commands from `client`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the frontend for production |
| `npm run lint` | Run the client linter |

The frontend build completed successfully. Browser checks covered the catalog, sign-in, adding a book, submitting a borrow request, saving a booking and rejecting a conflicting booking. There are no frontend automated tests in the current client configuration.

Backend commands from `api`:

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile the NestJS application |
| `npm test -- --runInBand` | Run unit tests sequentially |
| `npm run test:e2e -- --runInBand` | Run the root endpoint test; requires a reachable database |
| `RUN_DB_E2E=1 npm run test:e2e -- --runInBand` | Also run the isolated Week 5 database integration tests |
| `npx prisma validate --config prisma7.config.ts` | Validate the schema without applying migrations |

The opt-in Week 5 integration tests create uniquely named records in the configured database and clean up those records afterward. Use a development or test database, never a production database. The tests cover authorization, status changes and stock, fines, simultaneous booking conflicts, and simulated Paystack verification. The Postman collection covers the Week 2 endpoints.

## Project structure

```text
.
├── README.md
├── docs/
│   └── postman_collection.json
├── client/
│   ├── .env                   # Public VITE_API_URL; never put secrets here
│   ├── README.md
│   ├── package.json
│   └── src/
│       ├── main.jsx           # BrowserRouter and React entry point
│       ├── App.jsx            # Routes and application providers
│       ├── api.js             # Axios base URL
│       ├── components/        # Catalog cards, navigation and route protection
│       ├── context/           # Authentication and reading-list state
│       ├── pages/             # Catalog, authentication, list and booking pages
│       ├── services/          # Reading-list API requests
│       └── index.css          # Responsive styles and skeletons
└── api/
    ├── README.md
    ├── .env.example
    ├── prisma7.config.ts
    ├── prisma/                 # Schema, migration and seed
    ├── scripts/                # Local librarian creation
    ├── src/
    │   ├── app.module.ts       # Feature modules
    │   ├── main.ts             # Startup, validation and CORS
    │   ├── auth/               # Login, registration, JWT and role guards
    │   ├── books/              # Book routes, queries and DTOs
    │   ├── genres/             # Genre routes, service and DTOs
    │   ├── reading-list/       # Authenticated list and merge endpoints
    │   ├── borrow-requests/    # Request lifecycle and fine calculator
    │   ├── bookings/           # Spaces and conflict-safe bookings
    │   ├── admin/              # Librarian-only management routes
    │   ├── payments/           # Paystack test initialization and verification
    │   ├── users/              # Authenticated profile
    │   ├── common/             # Shared error handling
    │   └── prisma/             # Prisma module and service
    └── test/                   # Root and optional database integration tests
```

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `DATABASE_URL is required` | Configure the private `api/.env` and run commands from `api`. |
| JWT secret error at startup | Set a private `JWT_SECRET` of at least 32 characters in `api/.env`. |
| Prisma client import cannot be resolved | Run `npx prisma generate --config prisma7.config.ts` from `api`. |
| Database connection or startup fails | Check the database, credentials, network access, and provider SSL settings. |
| `401 Unauthorized` | Log in again and send a valid, unexpired bearer token. Tokens expire after one hour. |
| `403 Forbidden` | Check that the signed-in account has the librarian role for the requested catalog change. |
| `429 Too Many Requests` on login | Wait for the login rate-limit period to pass before retrying. |
| Port 3000 is occupied | Stop the other process or run `PORT=3001 npm run start:dev` in Git Bash. |
| Frontend cannot load books or genres | Check that the API is running and `client/.env` points to its address; restart Vite after changing the file. |

## Current scope

Bookings use library wall-clock dates and times and do not apply timezone conversion. Overdue status is changed by a librarian; it is not automatically scheduled. A real Paystack sandbox run requires test credentials and an eligible test account; payment verification is otherwise tested with mocked provider responses. This is a course project, not a production payment system. Book inventory counts cannot be modified through the generic book update DTO. The client loads all matching result pages before sorting them in the browser, which suits the course catalog but is less suitable for a large catalog or data changing during the requests. The backend's in-memory rate limit is intended for this learning setup and does not coordinate across multiple server instances.

## Author and license

Project owner: [@Ndolo-Awuor](https://github.com/Ndolo-Awuor).

No repository-level license file is included. The API package declares `UNLICENSED`; the NestJS framework's own license does not automatically license this assignment.
