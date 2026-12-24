# HireSphere

All-in-one job marketplace and career management platform.

## Stack

- Next.js 16 App Router, React 19, TypeScript
- PostgreSQL with Prisma ORM 7 and the node-postgres driver adapter
- Signed HTTP-only session cookies (JOSE), bcrypt password hashing and server-side session revocation
- PostgreSQL-backed rate limiting shared across serverless instances
- Resend transactional email
- Pusher Channels private real-time conversations
- OpenAI job-match explanations with deterministic skills-overlap fallback

## Local setup

1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env`.
3. Set `DATABASE_URL` (pooled app connection), optional `DIRECT_URL` (direct migration connection), and a cryptographically random `AUTH_SECRET` of at least 32 characters.
4. Install dependencies and apply migrations:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Open http://localhost:3000. Register at `/register` and sign in at `/login`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | Pooled PostgreSQL runtime connection |
| `DIRECT_URL` | Recommended | Direct PostgreSQL connection for Prisma migrations |
| `AUTH_SECRET` | Yes | Random 32+ character session signing secret |
| `RESEND_API_KEY` | Optional | Email notifications |
| `EMAIL_FROM` | Optional | Verified sender identity in Resend |
| `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | Optional | Server-side Pusher credentials |
| `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` | Optional | Browser Pusher connection |
| `OPENAI_API_KEY` | Optional | AI job matching |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini` |
| `NEXT_PUBLIC_APP_URL` | Optional | Canonical application URL |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Bootstrap only | First administrator provisioning |

Never commit `.env` or production credentials. Use a distinct strong `AUTH_SECRET` for each environment.

## Implemented API

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/PATCH /api/profile`
- `GET/POST /api/jobs`
- `GET/POST /api/applications`, `PATCH /api/applications/update`
- `GET /api/companies`, `POST /api/companies/verify`, `GET/POST /api/companies/members`
- `GET/POST /api/messages`, `POST /api/realtime/auth`
- `GET/PATCH /api/notifications`
- `POST /api/ai/match`

## Company and POC workflow

Employer registration creates a company with `PENDING` status. A platform administrator must verify it before it can publish jobs. The owner can add existing employer accounts as recruiters or hiring managers. New applications are assigned to the company owner. Owners and hiring managers can review the company's applications; recruiters can access only applications assigned to them. Only owners and hiring managers can assign or reassign POCs.

## Security controls currently implemented

- Password hashing with bcrypt and an explicit 72-byte input ceiling.
- Signed JWT session cookies with issuer/audience validation, HTTP-only, Secure in production, SameSite=Lax, and server-side session-version revocation on logout.
- Server-side role and company-membership authorization.
- Recruiter inbox and conversation access restricted to assigned applications.
- Same-origin and Fetch Metadata checks on mutation routes.
- Shared PostgreSQL rate limits for registration, login, application submission, messages, profile updates, job creation, status changes, AI matching, notifications and Pusher authorization. The rate-limit migration must be applied before serving traffic.
- Security response headers and no-store API responses.
- Application status transition validation and optimistic concurrency protection.
- Public job search excludes jobs from unverified companies.

## Production deployment sequence

1. Provision Neon PostgreSQL. Put its pooled URL in `DATABASE_URL` and its direct URL in `DIRECT_URL`.
2. Configure `AUTH_SECRET`, Resend, Pusher, and optionally OpenAI in Vercel.
3. Run `npx prisma migrate deploy` as a release step before routing traffic to the new deployment.
4. Provision the administrator using `ADMIN_EMAIL`, `ADMIN_PASSWORD` (14+ characters and no more than 72 UTF-8 bytes), optional `ADMIN_NAME`, then `npm run admin:create`. Do not expose these values in client-side variables.
5. Verify the candidate, employer, admin, application, POC, messaging and notification workflows in a staging environment before public launch.

The Next.js build generates the Prisma client but does not apply database migrations. The PostgreSQL runtime pool is capped for serverless use.

## Known production gaps

Email verification and password reset flows are not implemented yet. Email delivery is best-effort notification delivery, not an account-verification system. Before public launch, add verified email ownership, password recovery, an invitation acceptance flow for recruiter membership, abuse monitoring, rate-limit bucket retention/cleanup, audit logging, and automated integration/security tests. External providers must be configured and tested; missing credentials mean those optional integrations are not active.
