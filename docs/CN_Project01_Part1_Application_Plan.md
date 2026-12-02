# CN Project 01 | Part 1 Application Plan

**Application:** Campus IT Helpdesk  
**My responsibility:** Build and test the application.  
**Partner’s responsibility:** Prepare the VM environment and deploy the application. We test the deployed app together.

Students use the helpdesk to report campus IT problems such as Wi-Fi, lab computers, or account access. They can see their own tickets and follow their status. An administrator reviews all tickets and updates their status.

Partner guide: [Campus IT Helpdesk deployment guide](Campus-IT-Helpdesk-Partner-Guide.pdf)

## 1. What we are building

| Component | Technology | Job |
|---|---|---|
| Frontend | React | Show the account pages, ticket form, ticket list, and admin dashboard. |
| Backend | Express on Node.js | Handle API requests, validate input, manage login and roles, and encrypt or decrypt ticket descriptions. |
| Database | PostgreSQL | Store users, password hashes, ticket details, and encrypted descriptions. |
| Web server | Nginx, configured by my partner | Serve the React build, handle HTTPS, forward `/api/` requests to Express, and rate-limit logins. |

The browser calls `/api/v1/...` on the same address that serves React. Nginx forwards the request to Express, and Express communicates with PostgreSQL. The browser never connects directly to the database.

## 2. Screens and user actions

| Screen | What to implement |
|---|---|
| **Register** | Fields for name, email, and password. Show validation errors and send successful registrations to login. New accounts get the `user` role. |
| **Login** | Fields for email and password. On success, open My Tickets for a student or the dashboard for an admin. Show a clear message for invalid credentials or temporary rate limiting. |
| **My Tickets** | List only the current student’s tickets. Show title, category, status, and when each ticket was created. Let the student open, edit, or delete their own ticket. Confirm before deleting. |
| **New/Edit Ticket** | Form with title, category, and issue description. Use categories such as Wi-Fi, Account Access, Lab Computer, and Other. New tickets start as `Open`. The student can update the submitted fields. |
| **Ticket Details** | Show the full authorized ticket, including its description and status. |
| **Admin Dashboard** | List tickets from all students. Let the admin set a ticket status to `Open`, `In Progress`, or `Resolved`. The API enforces admin access. |
| **Change Password** | Ask for the current and new password. Verify the current password before saving the new hash. |
| **Sign Out** | Clear the session cookie and return to the login screen. |

Show a loading indicator while fetching tickets, an empty state before the first ticket, and feedback after saving or deleting. Keep the status control exclusive to admins.

## 3. Database design

| Table | Columns |
|---|---|
| `users` | `id`, `name`, `email` (unique), `password_hash`, `role` (`user` or `admin`), `created_at` |
| `tickets` | `id`, `user_id` (references `users.id`), `title`, `category`, `description_encrypted`, `status` (default `Open`), `created_at`, `updated_at` |

- Create both tables through a migration or setup SQL script that your partner can run on VM2.
- Hash passwords with **bcrypt** before writing them to PostgreSQL. Return only public account fields in API responses.
- Encrypt the **issue description** with **AES-256-GCM** before inserting or updating a ticket. Store ciphertext, a fresh random nonce, and the authentication tag. Decrypt in Express only after confirming the requester may read that ticket.
- Use an ORM or parameterized queries. Check ownership in backend reads, edits, and deletes.
- Create a separate demo admin through a backend setup script. Public registration always creates a regular user.

## 4. API routes

All paths use the `/api/v1` prefix. Use a consistent response structure such as `{"data": ...}` for success and `{"error": {"code": "...", "message": "..."}}` for errors.

| Method and path | Who can use it | Result on success |
|---|---|---|
| `GET /api/v1/health` | Lab client through Nginx | `200` with the API hostname, actual API IP, and `databaseReachable` boolean |
| `POST /api/v1/auth/register` | Anyone | `201` and a regular user account |
| `POST /api/v1/auth/login` | Anyone, subject to Nginx rate limit | `200` and a session cookie |
| `GET /api/v1/auth/me` | Signed-in user | `200` and current user/role |
| `PATCH /api/v1/auth/password` | Signed-in user | `200` after the password is changed |
| `POST /api/v1/auth/logout` | Signed-in user | `200` and the auth cookie cleared |
| `GET /api/v1/tickets` | Signed-in user | `200` and the caller’s own tickets |
| `POST /api/v1/tickets` | Signed-in user | `201` and the new ticket |
| `GET /api/v1/tickets/:id` | Ticket owner | `200` and ticket details |
| `PATCH /api/v1/tickets/:id` | Ticket owner | `200` and updated title, category, or description |
| `DELETE /api/v1/tickets/:id` | Ticket owner | `200` and deletion confirmation |
| `GET /api/v1/admin/tickets` | Admin only | `200` and the full ticket list |
| `PATCH /api/v1/admin/tickets/:id/status` | Admin only | `200` and the updated status |

**Error cases to implement:** `400` for invalid input, `401` for missing/invalid login, `403` for a signed-in user lacking permission, `404` for a missing record, and `500` for unexpected server errors. Nginx returns `429` on the exact login endpoint when the login limit is reached. In Express, validate required fields, identifiers, category choices, and status values before making changes. Never accept a user role or ticket owner from a public form.

## 5. Build steps in order

1. **Create the shared repository.** Set up `frontend/` and `backend/`. Add a README, ignore actual `.env` files, keys, and `node_modules`, and commit a safe `.env.example` containing placeholder values for the database connection, JWT signing secret, and encryption key. Both partners commit their respective work.
2. **Make the first working API.** Set up PostgreSQL locally and connect Express. Implement the health endpoint with a small PostgreSQL query such as `SELECT 1`. Return the API host’s name, IP, and whether the query works. Send your partner this endpoint early so they can test the VM connection while you build the other features.
3. **Build accounts and session handling.** Implement register, login, `auth/me`, change password, and logout. Sign a short-lived JWT in Express and verify it on protected routes. Set `Secure`, `HttpOnly`, and `SameSite` on the session cookie. Use HTTPS for the cookie demo and keep the JWT out of localStorage. Add backend middleware for login and admin-role checks.
4. **Implement tickets.** Create and read a ticket first. Check that the database holds an encrypted description and that the authorized API response shows the original text. Then add editing and deleting. Test the ownership rules with a second student account.
5. **Implement the admin role.** Create the admin through the setup script. Add the all-ticket listing and status-update route. Confirm that a regular student cannot use either admin endpoint.
6. **Connect React.** Build the screens and have them call the API through relative `/api/v1/...` paths. Configure a dev proxy if needed. Use `auth/me` to restore the signed-in user after a refresh. Build the frontend for deployment with `npm run build` from `frontend/`.
7. **Run the local acceptance tests.** Use demo student and admin accounts. Verify errors, ownership, password changes, and database storage.
8. **Deploy and retest with your partner.** Give your partner the app and instructions. With the app behind Nginx HTTPS, check cookie flags, role denials, health, and the `429` login limit. Collect screenshots and logs for the report.

**First milestone:** `GET /api/v1/health` returns `databaseReachable: true`.  
**First end-to-end demo:** Register → log in → create ticket → check ciphertext in PostgreSQL → open the ticket and read the description.

## 6. Acceptance tests and report evidence

| Test | Expected result | Evidence to save |
|---|---|---|
| Call health through Nginx | `200`, API hostname and IP, DB reachable | `curl -v` output and corresponding logs |
| Register a student and create a ticket | Both return `201`. Ticket starts `Open`. | Example API responses and ticket shown in React |
| Submit a missing title or invalid category | `400` and a clear validation error | API response |
| Open a protected route while signed out | `401` | `curl -v` output and API log |
| Open an admin route as a student | `403` | Response and API log |
| Open an admin route as an admin | `200`, with status update persisted | Response or dashboard screenshot |
| Try accessing a second student’s ticket | Request denied. Ticket stays private. | Response using the other test account |
| Read a nonexistent ticket | `404` | API response |
| Edit and delete an owned ticket | Edit is saved and deleted ticket is removed | Before/after API response or UI evidence |
| Change a student password | New password works for login and the old password fails | Test notes and statuses without passwords |
| Trigger a controlled backend error during testing | `500` with a generic public error | API log and response, then restore the working setup |
| Inspect PostgreSQL and the authorized API response | Password hash and ciphertext in DB. Readable description through authorized API. | DB query result alongside the test ticket response |
| Inspect the login cookie and a test JWT | `Secure`, `HttpOnly`, `SameSite`. Signed JWT header and claims readable when decoded. | Browser DevTools and `curl -v`, plus locally decoded test claims. Redact reusable tokens. |
| Repeat login requests on the HTTPS deployment | `429` from Nginx | `curl -v` and matching Nginx log entry |
| Compare a role denial with a firewall block | `401`/`403` includes an HTTP response. A blocked direct connection fails before receiving HTTP. | Capture with your partner after UFW is configured |

Use synthetic data and show the relevant hostname in the terminal prompt for the report screenshots.

## 7. Handoff and work division

| Who | Deliverable |
|---|---|
| **Me — Part 1** | React and Express source, PostgreSQL setup, demo admin setup, `.env.example`, build/start instructions, and app test evidence. |
| **Partner — Parts 2–4** | VM network and IPs, application deployment on the VMs, Nginx and HTTPS, login rate limiting, UFW, and networking evidence. |
| **Both — Part 5** | I prepare the Dockerfiles and Compose file. My partner prepares the Docker VM. We run and verify the same app together. |
| **Both — Part 6 and submission** | Each partner introduces three faults for the other to diagnose. We combine the evidence and prepare the final PDF and ZIP. |

Give your partner these integration details: **Express port `8000`**, **PostgreSQL port `5432`**, **`GET /api/v1/health`**, and **`POST /api/v1/auth/login`**. Include the frontend build output location, the database setup command, and the environment variable names in the README. Share demo credentials privately for lab testing.

## Part 1 completion checklist

- [ ] A student can register, log in, change their password, and sign out.
- [ ] A student can submit a ticket with three fields and create, read, edit, or delete their own tickets.
- [ ] An admin can view all tickets and update their status. Students are blocked from admin endpoints.
- [ ] PostgreSQL stores password hashes and authenticated ciphertext for descriptions.
- [ ] Express validates input, checks roles and ownership, verifies JWTs, and exposes the health route.
- [ ] React builds successfully and uses relative API URLs.
- [ ] My partner can set up the database, start the backend, and deploy the frontend using the README.
- [ ] With my partner’s deployed Nginx, we have HTTPS cookie, rate-limit, and application-versus-firewall evidence.
