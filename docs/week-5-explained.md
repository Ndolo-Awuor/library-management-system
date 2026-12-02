# Week 5: How the library transactions work

This guide explains the Week 5 implementation in the order a request travels through the app. The project README contains setup instructions and the complete endpoint list.

## 1. From a reading list to a borrow request

A reading list means “I am interested in this book.” A borrow request is a separate, saved request asking the library to issue the book.

1. A signed-in patron opens the reading list and selects **Request to borrow**.
2. React sends `POST /borrow-requests` with the book ID and the patron's JWT.
3. `JwtAuthGuard` verifies the token. The server obtains the user ID from the verified session, not from a client-supplied user ID.
4. The controller checks the request DTO and calls the service.
5. The service looks up the book and stores a `BorrowRequest` with status `REQUESTED`, including a snapshot of its title and author.

A database index prevents the same user from having more than one active request for the same book. The reading list is not automatically cleared when a request is made. Patrons can inspect their own requests on **My requests**.

## 2. Request status, inventory, and due dates

An **enum** limits a field to a named set of values. Our borrow statuses include `REQUESTED`, `APPROVED`, `REJECTED`, `BORROWED`, `OVERDUE`, `RETURNED`, and `CANCELLED`.

The usual path is:

```text
REQUESTED → APPROVED → BORROWED → RETURNED
```

A librarian may instead reject a request, cancel an eligible request, or mark a borrowed item overdue. The service checks the current state before allowing an update. For example, it refuses to return a request that has never been issued. Returned and rejected requests cannot be reopened through these transitions.

When a librarian marks a request `BORROWED`, the server reduces available copies only if at least one exists. It records a due date 14 days after issue. On return, it restores one copy and calculates any fine from the server's return time and the stored due date.

A **database transaction** groups related changes together: a request update and its inventory change either both succeed or both roll back. A row lock keeps simultaneous updates to the same request from issuing or returning it twice. The book's title and author are copied into the request so later catalog edits do not rewrite that history. The book foreign key uses restricted deletion to preserve linked records.

## 3. Fine calculation

`calculateFine(dueDate, returnDate, ratePerDay)` is a **pure function**: the same inputs produce the same output, and it does not read a database or modify external state.

The default rate is KES 10 per started 24-hour period late:

| Due and return | Fine |
| --- | --- |
| Returned before or at the due time | KES 0 |
| One started late period | KES 10 |
| Three complete 24-hour periods late | KES 30 |

The server calculates and saves this value. It does not trust an amount sent by the browser. The calculation rounds each partial 24-hour period up, as in the course notes. It is elapsed time, not a count of calendar-day boundaries. Overdue status is currently set by a librarian; no scheduled job changes it automatically.

## 4. Study spaces and overlap checks

A `Space` is a room or desk; a `Booking` is a reservation by a user for one space, date, start time, and end time. The booking form loads the actual spaces from the API.

Two confirmed bookings for the same space and date conflict when:

```text
existing start < new end AND existing end > new start
```

For example, 10:30–11:30 conflicts with 10:00–11:00. A booking from 11:00–12:00 is allowed immediately after 10:00–11:00, because their endpoints touch but do not overlap. Invalid dates and end times that are not later than start times are rejected.

The server locks the selected space row while it checks for a conflict and saves the reservation. This matters because two people could otherwise both check an empty slot at the same time and both save it. The database transaction ensures the second request checks again after the first completes. Dates and times are stored as library wall-clock values without a timezone conversion; a multi-timezone service would need an explicit timezone design.

## 5. Librarian dashboard and authorization

The frontend shows a librarian dashboard with borrow requests and bookings. A librarian can change allowed request statuses and cancel confirmed bookings.

The frontend is not the security boundary: the backend also protects every admin route with `JwtAuthGuard`, `RolesGuard`, and the `LIBRARIAN` role. The backend gets the current role from the database when verifying the token. The integration tests check that a patron receives HTTP 403 for admin routes.

## 6. Paystack test payments

For a returned request with a positive unpaid fine, a patron can start a Paystack **test-mode** checkout. The API uses the account email and stored fine, converts KES to minor units, and creates a payment reference. The browser receives a Paystack checkout address, never the secret key.

When the patron returns, the server asks Paystack to verify the transaction. It checks that the transaction is successful and in the test domain and that its reference, amount, and currency match the recorded fine. Only then does a database transaction mark the fine paid. A user cannot verify a payment belonging to someone else's request. Repeated verification of an already-paid fine is safe.

The server accepts only keys beginning with `sk_test_`. Set a private test key and callback URL in `api/.env` as described in the README. **No real Paystack sandbox checkout has been completed without credentials**; automated tests simulate provider responses. The implementation is for learning, not production: it has no webhook, refund reconciliation, or automated recovery if checkout initialization succeeds at the provider but its response is lost.

## 7. What was checked

- The frontend and backend compile.
- Jest tests check on-time, late, partial-day, custom-rate, and invalid fine inputs.
- Opt-in database integration tests exercise the real HTTP routes, a patron's admin rejection, status transitions, stock changes, duplicate requests, concurrent and partial booking conflicts, and simulated Paystack verification.
- Browser checks covered signing in, creating a request from the reading list, a successful booking, a conflicting booking, the librarian dashboard, and a guest list being merged into an account and remaining after refresh.

The database tests create uniquely named temporary records in the configured development database and clean up those records. See the README before running them. A passing mocked Paystack test does not replace a real test-mode checkout.
