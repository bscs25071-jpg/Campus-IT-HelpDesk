# Campus IT Helpdesk

For the three-container deployment on your third Ubuntu VM, follow the [VM3 Docker guide](docs/VM3-Docker.md).

Students report IT problems and follow their tickets. An administrator reviews the campus queue and changes each ticket’s status.

## Run on your laptop

Use Node.js 20.17 or newer. Open a PowerShell terminal in this folder. Run the three installs once, then start the helpdesk.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
npm.cmd --prefix local ci
npm.cmd --prefix local start
```

Open **http://localhost:5173** and choose **Create an account**. Use localhost for the Secure cookie during development. Press Ctrl+C in the terminal to stop. To start again, run just the last command. Your tickets and generated secrets live in the ignored `local/.local/` folder. The launcher runs PostgreSQL on loopback port 55432. Express listens on 8000. Vite forwards browser requests under `/api` to Express.

### Try the student workflow

1. Register and sign in. Choose **New ticket**.
2. Enter “Wi-Fi disconnects in Lab 2”, choose **Wi-Fi**, and add a description. Submit it and open it from **My tickets**.
3. Edit the description. Sign in as a second student using another browser profile and check that the ticket stays private.
4. Try **Change password**. Sign out and sign back in with the new password. Delete a test ticket when you finish.

### Try the admin workflow

While the laptop app runs, open another PowerShell terminal in the project root. Use a fresh email for the administrator. The password prompt hides your input. Use at least eight characters.

```powershell
$env:ADMIN_EMAIL = Read-Host 'New admin email'
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'New admin password' -AsSecureString)).Password
node --env-file=local/.local/.env backend/setup.js admin
Remove-Item Env:ADMIN_PASSWORD
```

Sign in with that account. Open a student request in **Ticket queue**, change its status and check the same ticket in the student account.

## Follow one request through the code

| File | What to look for |
| --- | --- |
| frontend/src/Tickets.jsx | Ticket forms collect the title, category and description. |
| frontend/src/App.jsx | The save function sends the fields to the API and returns to the list. |
| frontend/src/api.js | A small fetch helper calls relative URLs and displays server errors. |
| backend/server.js | Express mounts the routes under /api/v1 and logs the request method, path and status. |
| backend/accounts.js | Registration hashes passwords. Login verifies a password and starts a session. |
| backend/tickets.js | The API checks the role or owner before returning records. SQL parameters carry form values. |
| backend/security.js | The API signs 15-minute JWTs and encrypts descriptions using AES-256-GCM. |
| backend/schema.sql | PostgreSQL stores users and tickets. Each ticket belongs to one user. |

## VM handoff

On VM2, create a PostgreSQL login and a database owned by that login. For example, run `sudo -u postgres createuser --pwprompt helpdesk` followed by `sudo -u postgres createdb -O helpdesk helpdesk`. Keep PostgreSQL on loopback port 5432. From the backend folder run:

```sh
npm ci --omit=dev
cp .env.example .env
```

Set DATABASE_URL to the database connection URL (URL-encode special characters in the password). Set HOST to VM2’s private IP and PORT to 8000. Generate independent values for JWT_SECRET and ENCRYPTION_KEY by running `openssl rand -hex 32` twice. Keep the encryption key with the database backup so existing descriptions stay readable. Run `npm run setup`, then `npm start`. Create the admin using the same ADMIN_EMAIL and ADMIN_PASSWORD environment variables and `npm run admin` from the backend directory.

In the frontend folder run `npm ci` and `npm run build`. Give VM1 the contents of `frontend/dist/`. Nginx serves these files over HTTPS and proxies the original `/api/` path to VM2 port 8000. Apply the lab’s Nginx login rate limit to the exact path `/api/v1/auth/login` and configure its rejected-request status as 429.

The first deployment check is `GET /api/v1/health` through VM1. Expect the API hostname, the local address receiving the connection on VM2, and `databaseReachable: true`.

## Evidence for the lab

Use synthetic accounts. In a test database, compare the owned ticket’s API response with `SELECT id, title, description_encrypted FROM tickets;` and check `SELECT id, password_hash FROM users;`. The three stored description parts are the nonce, authentication tag and ciphertext. In browser DevTools inspect the login response for Secure, HttpOnly and SameSite. JWT claims can be decoded because signing protects integrity and leaves the payload readable. Redact active cookies and passwords from evidence.

Capture the deployment-dependent HTTPS, Nginx 429, firewall and hostname evidence with your partner. Use the manual’s hostname convention for terminal screenshots.

Design uses locally bundled Poppins and Montserrat Black with deep green adapted from [Michigan State’s published palette](https://brand.msu.edu/visual/color-palette).
