# NEXORA

MERN application organized as a modular monolith with customer, provider, and admin experiences.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Router v7, Zod
- **Backend**: Node.js, Express 5, TypeScript, MongoDB Atlas & Mongoose, Socket.IO, Zod, JWT
- **Realtime**: Socket.IO for in-app messaging and status notifications

## Environment Setup & Configuration

Detailed configuration documentation, environment variable reference tables, secret generation instructions, and MongoDB Atlas setup can be found in:

📄 **[ENVIRONMENT.md](ENVIRONMENT.md)**

### Quick Start

1. **Configure Environment Files**:

   ```bash
   # Copy example files
   cp client/.env.example client/.env
   cp server/.env.example server/.env
   ```

   Fill in `server/.env` with your MongoDB Atlas URI and cryptographically secure secrets.

2. **Start Backend**:

   ```bash
   cd server
   npm run build
   npm start
   ```

3. **Start Frontend**:
   ```bash
   cd client
   npm run dev
   ```

## Email OTP authentication

The backend exposes the following endpoints under the configured `API_PREFIX`
(the default is `/api/v1`):

- `POST /auth/email/send-otp`
- `POST /auth/email/verify-otp`
- `POST /auth/email/resend-otp`
- `POST /auth/register/customer`
- `POST /auth/register/provider`
- `GET /auth/me`
- `POST /auth/refresh`
- `POST /auth/logout`

Copy `server/.env.example` to `server/.env` and configure the MongoDB, JWT,
cookie, Gmail SMTP, and separate `OTP_HMAC_SECRET` values. Generate every
secret independently; do not reuse a JWT or cookie secret for OTP HMAC.
Production must use HTTPS with `COOKIE_SECURE=true`. If the frontend and API
are deployed cross-site, review the `SameSite` policy and CSRF/origin controls
before deployment.

Production disables Mongoose automatic index creation. Run
`npm run db:create-indexes` from `server` during a controlled deployment to
create the unique, lookup, and TTL indexes before serving authentication traffic.

OTP records contain only keyed HMAC verifiers, expire after five minutes, are
single-use, and are cleaned eventually by MongoDB TTL. MongoDB also stores the
shared IP/email rate-limit buckets, so throttling works across multiple API
instances. Login creates signed HttpOnly access/refresh cookies backed by a
revocable server-side session; the separate readable CSRF cookie is not an
authentication token.

Gmail SMTP is suitable for current low-volume development but is subject to
Google account limits and is not a high-volume transactional delivery SLA.
The mail service is isolated so it can later be replaced with Brevo, Resend, or
another provider without changing OTP verification. For AWS EC2, confirm that
outbound TCP 465 is permitted by the instance security/network policy.

Automated tests mock delivery and never send email. To explicitly validate an
approved developer-controlled inbox, set `SMTP_SMOKE_RECIPIENT` and run
`npm run smtp:smoke` from `server`; this command is never run by the test suite
or server startup.

## Ongoing Service Enquiries, Recurring Schedule & Reviews

- **Independent Workflows**: One-Time Service Requests (60-second sequential provider matching) and Ongoing Service Enquiries (Direct invite or simultaneous Broadcast, multi-proposal comparison, and `OngoingEngagement` lifecycle) operate in separate modules (`ongoingEnquiries` vs `providers`/`customers`) while sharing `ProviderScheduleGuard` concurrency protection.
- **Recurring Schedule & Duration**: `recurringSchedule.service.ts` evaluates `DAILY`, `WEEKLY`, `MONTHLY` (with end-of-month clamping), and `CUSTOM` schedules in `Asia/Kolkata`, checks all future confirmed `BookingModel`s uncapped, evaluates `INDEFINITE` ongoing commitments over a 1,461-day (4-year Gregorian leap cycle) rolling horizon, and snapshots `durationMinutes` from `ServiceCategoryModel.estimatedDuration` (falling back to 60 minutes only when unavailable/unparseable).
- **Indexes & Deployment**: Before deploying to production, verify there are no duplicate `eventKey` notifications or `(bookingId, reviewerId)` reviews, then run `npm run db:create-indexes` from `server` during a controlled rollout to build indexes for `OngoingServiceEnquiry`, `ProviderEnquiryResponse`, `OngoingEngagement`, `ProviderScheduleGuard`, `Review`, `ModerationRule`, `UserWarning`, and partial-unique notification `eventKey` indexes.
