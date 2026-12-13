# INU CampServe - Backend API

Campus Services Request Management System for **Injibara University**.

This repository contains the complete Node.js/Express/MySQL backend for INU CampServe. It implements account and access management, the full ten-state service request lifecycle, review and assignment, technician work tracking, campus notices, in-app notifications, feedback, reports with CSV/PDF export, administration, and authenticated evidence uploads.

> Scope note: this folder is the backend only. The React frontend will consume this REST API later. No frontend code is included here.

---

## 1. Technology stack

| Concern              | Choice                                              |
| -------------------- | --------------------------------------------------- |
| Runtime              | Node.js 20+ (verified on Node 24)                   |
| Web framework        | Express 4                                           |
| Database             | MySQL 8 / MariaDB 10.6+ (verified on XAMPP 10.11)   |
| DB driver            | `mysql2/promise` with a connection pool             |
| Authentication       | JWT access tokens (`jsonwebtoken`)                  |
| Password hashing     | `bcrypt` (cost 12)                                  |
| Input validation     | `express-validator`                                 |
| File uploads         | `multer`, authenticated download only               |
| Security / ops       | `helmet`, `cors`, `express-rate-limit`, `morgan`    |
| Report export        | Built-in CSV writer and `pdfkit` PDF generation     |

No Axios, ORM, fake services or placeholder endpoints are used.

---

## 2. Folder structure

```
server/
├── config/
│   ├── constants.js          Roles, statuses, priorities, audit/notification types
│   ├── database.js           Pool, query helpers, transaction helper
│   └── env.js                Environment loading and validation
├── controllers/
│   ├── adminController.js
│   ├── authController.js
│   ├── catalogReportController.js   Catalogue, dashboards and reports
│   ├── evidenceController.js        Uploads, downloads and feedback
│   ├── notificationController.js
│   ├── noticeController.js
│   ├── requestController.js
│   └── workflowController.js        Assignment, work updates, clarification
├── database/
│   ├── database.sql          Complete schema, constraints, triggers and seed data
│   └── init.js               Idempotent schema/seed runner (`npm run db:init`)
├── middleware/
│   ├── auth.js               JWT authentication and role guards
│   ├── errorHandler.js       Centralised JSON error boundary
│   ├── notFound.js
│   ├── rateLimiter.js
│   ├── upload.js             Multer storage and media-type filtering
│   └── validate.js           express-validator result handling
├── models/                   Parameterised SQL data access (one file per entity)
├── routes/
│   ├── index.js              Mounts /auth, /requests, /catalog, /reports, /admin...
│   ├── authRoutes.js
│   ├── requestRoutes.js
│   ├── notificationRoutes.js
│   ├── noticeRoutes.js
│   ├── reportRoutes.js
│   ├── catalogRoutes.js
│   └── adminRoutes.js
├── services/                 Business rules, permissions and transactions
├── scripts/
│   └── smoke-test.js         End-to-end API test against a running server
├── uploads/
│   └── evidence/             Runtime evidence files (gitignored, never served publicly)
├── utils/                    JWT, password, reference numbers, pagination, files...
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── server.js
```

---

## 3. Roles

| Role name (API)          | Description                                       |
| ------------------------ | ------------------------------------------------- |
| `student`                | Submits and tracks personal service requests      |
| `instructor`             | Academic staff requester                          |
| `administrative_staff`   | Administrative staff requester                    |
| `request_coordinator`    | Reviews, prioritises, clarifies and assigns       |
| `service_technician`     | Updates only work assigned to them                |
| `service_supervisor`     | Monitors teams, escalation and closure            |
| `system_administrator`   | Accounts, roles, catalogue, settings and audit    |
| `university_management`  | Read-only aggregate performance reports           |

Public registration is limited to `student`, `instructor` and `administrative_staff`. All staff accounts are created by the system administrator. The database role is always authoritative; a role in the request body or frontend is never trusted.

---

## 4. Service request lifecycle

Statuses (API values):

```
SUBMITTED -> UNDER_REVIEW -> AWAITING_INFORMATION -> ASSIGNED -> IN_PROGRESS
         -> ESCALATED -> RESOLVED -> CLOSED -> REOPENED -> REJECTED
```

Implemented transitions:

| Actor                 | Action                                                        |
| --------------------- | ------------------------------------------------------------- |
| Requester             | Submit request, answer clarification, submit feedback         |
| Request coordinator   | Review, change priority with reason, request clarification, assign/reassign, escalate, reject, reopen |
| Assigned technician   | Record In Progress / Escalated / Resolved work updates        |
| Service supervisor    | Close resolved work, reopen, reject, oversee escalations      |
| System administrator  | Accounts, catalogue, settings, audit and system health only   |
| University management | Aggregate reports and dashboard only                          |

Every status change is written to append-only `request_status_history`; every administrative and workflow action is written to append-only `audit_logs`. Request creation, priority review, assignment, work updates, clarification and feedback run inside database transactions.

Reference numbers are generated atomically in the form `INU-YYYY-NNNNNN`.

---

## 5. MySQL setup

### 5.1 Create the database

The schema file is idempotent: it creates the database and tables if missing and inserts reference data with `INSERT IGNORE`.

XAMPP (Windows, default):

```powershell
C:\xampp\mysql\bin\mysql.exe -u root -p < database\database.sql
```

Or open `database/database.sql` in phpMyAdmin and run it.

Using the Node runner (recommended, reads `.env`):

```bash
npm install
npm run db:init
```

Standard MySQL:

```bash
mysql -u root -p < database/database.sql
```

### 5.2 Seeded reference data

- 8 roles
- 5 service categories: Electrical Services, Water Supply, Dormitory Services, Internet / Network Services, Laboratory / Classroom Services
- One service team per category
- 10 campus locations
- System settings
- Initial administrator:

| Field         | Value              |
| ------------- | ------------------ |
| University ID | `INU-ADMIN-001`    |
| Email         | `admin@inu.edu.et` |
| Password      | `Admin@12345`      |

**Change the administrator password immediately after the first sign-in** (`PATCH /api/v1/auth/password`).

---

## 6. Environment configuration

Copy `.env.example` to `.env` and adjust:

```bash
copy .env.example .env
```

| Variable                  | Purpose                                                |
| ------------------------- | ------------------------------------------------------ |
| `PORT`                    | API port (default `5050`)                              |
| `DB_HOST`, `DB_PORT`      | MySQL host/port                                        |
| `DB_USER`, `DB_PASSWORD`  | MySQL credentials                                      |
| `DB_NAME`                 | Database name (default `inu_campserve`)                |
| `JWT_SECRET`              | **Required**, at least 32 random characters            |
| `JWT_EXPIRES_IN`          | Access-token lifetime (default `8h`)                   |
| `MAX_LOGIN_ATTEMPTS`      | Failed attempts before temporary lock                  |
| `LOGIN_LOCK_MINUTES`      | Lock duration                                          |
| `DEV_RETURN_RESET_TOKEN`  | Development only: return reset token in the response   |
| `CORS_ORIGINS`            | Comma-separated frontend origins                       |
| `UPLOAD_MAX_SIZE_MB`      | Maximum evidence size (default 5 MB)                   |
| `UPLOAD_ALLOWED_MIME_TYPES` | Allowed evidence media types                         |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`.env` is gitignored. Never commit real credentials. `DEV_RETURN_RESET_TOKEN` must be `false` in production; no external email service is part of the approved baseline.

---

## 7. Install and run

```bash
cd server
npm install
npm run db:init     # first time, or after schema changes
npm start           # production process
npm run dev         # auto-restart with node --watch
```

Health check:

```bash
curl http://localhost:5050/health
```

Base URL: `http://localhost:5050/api/v1`

---

## 8. API overview

All responses use a consistent envelope:

```json
{ "success": true, "message": "OK", "data": {}, "meta": {} }
{ "success": false, "message": "Validation failed.", "code": "VALIDATION_ERROR", "errors": [] }
```

Authenticated requests send `Authorization: Bearer <token>`.

### Auth (`/api/v1/auth`)

| Method | Path                | Access        | Purpose                              |
| ------ | ------------------- | ------------- | ------------------------------------ |
| POST   | `/register`         | Public        | Requester self-registration          |
| POST   | `/login`            | Public        | Sign in with email or university ID  |
| POST   | `/logout`           | Authenticated | Revoke the current token             |
| GET    | `/me`               | Authenticated | Current profile                      |
| PATCH  | `/me`               | Authenticated | Update profile                       |
| PATCH  | `/password`         | Authenticated | Change password (invalidates sessions) |
| POST   | `/forgot-password`  | Public        | Create a reset token                 |
| POST   | `/reset-password`   | Public        | Reset with a valid token             |

### Requests (`/api/v1/requests`)

| Method | Path                                         | Access                          |
| ------ | -------------------------------------------- | ------------------------------- |
| POST   | `/`                                          | Requester roles                 |
| GET    | `/`                                          | All roles except management     |
| GET    | `/:id`                                       | Owner / assigned technician / oversight |
| GET    | `/:id/history`                               | Same visibility rule            |
| PATCH  | `/:id/priority`                              | Request coordinator             |
| PATCH  | `/:id/status`                                | Coordinator / supervisor        |
| POST   | `/:id/assignments`                           | Request coordinator             |
| GET    | `/:id/assignments`                           | Same visibility rule            |
| POST   | `/:id/work-updates`                          | Assigned technician             |
| GET    | `/:id/work-updates`                          | Same visibility rule            |
| POST   | `/:id/clarifications`                        | Request coordinator             |
| POST   | `/:id/clarifications/:clarificationId/responses` | Request owner               |
| GET    | `/:id/messages`                              | Same visibility rule            |
| POST   | `/:id/attachments`                           | Requester / assigned technician / oversight |
| GET    | `/:id/attachments`                           | Same visibility rule            |
| GET    | `/:id/attachments/:attachmentId/download`    | Same visibility rule            |
| DELETE | `/:id/attachments/:attachmentId`             | Uploader / coordinator / supervisor |
| POST   | `/:id/feedback`                              | Request owner after Resolved/Closed |
| GET    | `/:id/feedback`                              | Requester / oversight           |

Request submission accepts `multipart/form-data` with an optional `attachment` field, or plain JSON.

### Catalogue (`/api/v1/catalog`)

`GET /categories`, `GET /locations`, `GET /teams?categoryId=`, and `GET /technicians` (coordinator/supervisor/admin only).

### Notifications and notices

- `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
- `GET /notices`, `GET /notices/:id`
- `POST /notices`, `PATCH /notices/:id`, `DELETE /notices/:id` (system administrator / service supervisor)

### Reports (`/api/v1/reports`)

Coordinator, supervisor, system administrator and university management only:

- `GET /overview?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /categories`
- `GET /teams`
- `GET /trends?groupBy=day|week|month`
- `GET /export?format=csv|pdf`

University management never receives request-level personal records, only aggregates.

### Administration (`/api/v1/admin`)

System administrator only:

- `GET /roles`
- `GET /users`, `POST /users`, `GET /users/:id`, `PATCH /users/:id`
- `PATCH /users/:id/status`, `PATCH /users/:id/role`, `PATCH /users/:id/password`
- `GET/POST /categories`, `PATCH /categories/:id`, `PATCH /categories/:id/status`
- `GET/POST /teams`, `PATCH /teams/:id`, `PATCH /teams/:id/status`
- `GET/POST /locations`, `PATCH /locations/:id`, `PATCH /locations/:id/status`
- `GET /settings`, `PATCH /settings/:key`
- `GET /audit-logs?action=&entityType=&actorId=&dateFrom=&dateTo=`
- `GET /system-health`

### Dashboards

`GET /api/v1/dashboard` returns a role-aware summary and recent work, scoped on the server.

---

## 9. Security and data-protection measures

- Bcrypt password hashing (cost 12); password policy 8–72 characters with letters and numbers.
- JWT access tokens with issuer, audience, `jti`, `token_version` and revocation table.
- Role and account status re-read from the database on every request.
- Rate limiting on authentication, registration, recovery and the global API.
- Helmet security headers; explicit CORS origins.
- Parameterised SQL throughout; no string-concatenated user input.
- Centralised error handling that never leaks SQL, stack traces or secrets in production.
- Server-side ownership and role checks for every request-scoped read and write.
- Append-only database triggers on `request_status_history` and `audit_logs`.
- Evidence files are stored outside the public web root and downloaded only through an authenticated, access-checked endpoint. Uploads are limited to images, PDF, DOC and DOCX at 5 MB.
- Soft deactivation for accounts, categories, teams, locations and notices preserves historical records.

---

## 10. Testing

Start the API, then run:

```bash
npm run test:api
```

The smoke test covers:

- health, seeded admin login, wrong-password rejection
- staff account creation, student self-registration, duplicate handling and staff-role escalation attempt
- catalogue loading, request submission, unique reference format
- evidence upload, authenticated download and unsupported-type rejection
- RBAC denials (student admin access, forged status change, technician cross-request access, management request browsing)
- coordinator review, priority reason, assignment
- technician In Progress and Resolved updates
- supervisor closure
- feedback and duplicate-feedback protection
- notification unread count, single read, read-all
- campus notice publishing and student visibility
- CSV and PDF report export
- audit trail and system health
- self-deactivation protection and session invalidation on deactivation
- password reset, old-password rejection, logout and revoked-token rejection

The script creates timestamped test accounts. Use it against a development database only.

---

## 11. Error codes

Common `code` values include:

`VALIDATION_ERROR`, `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, `ACCOUNT_INACTIVE`,
`SESSION_EXPIRED`, `SESSION_INVALIDATED`, `SESSION_REVOKED`, `FORBIDDEN`,
`ROLE_NOT_PERMITTED`, `REQUEST_ACCESS_DENIED`, `OWNER_ONLY`, `COORDINATOR_ONLY`,
`TECHNICIAN_ONLY`, `INVALID_STATUS_TRANSITION`, `INVALID_WORK_TRANSITION`,
`REQUEST_NOT_ASSIGNABLE`, `CLARIFICATION_NOT_ALLOWED`, `FEEDBACK_NOT_AVAILABLE`,
`FEEDBACK_EXISTS`, `UNSUPPORTED_FILE_TYPE`, `DUPLICATE_RECORD`, `INVALID_REFERENCE`,
`DATABASE_UNAVAILABLE`, `RATE_LIMITED`, `ROUTE_NOT_FOUND`, `INTERNAL_ERROR`.

---

## 12. Operational notes

- The API starts only after a successful database connection test.
- `npm run db:init` is safe to re-run; it does not overwrite user data.
- Uploaded evidence files are stored in `uploads/evidence` and are gitignored.
- The server performs graceful shutdown on `SIGINT`/`SIGTERM`.
- For production, set `NODE_ENV=production`, a strong `JWT_SECRET`, real CORS origins, `DEV_RETURN_RESET_TOKEN=false`, and place the API behind HTTPS.
- No external email/SMS provider is included because none is part of the approved SRS baseline. The forgot-password endpoint creates a hashed, expiring token; a real deployment can plug an email provider into `authService.requestPasswordReset` without changing the public contract.
