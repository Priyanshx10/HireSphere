# HireSphere

All-in-one job marketplace and career management platform.

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- PostgreSQL + Prisma ORM
- Signed HTTP-only session cookies (JOSE) and bcrypt password hashing
- Resend transactional email
- Pusher Channels private real-time conversations
- OpenAI job-match explanations with deterministic skills-overlap fallback

## Local setup

1. Install Node.js 20+.
2. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `AUTH_SECRET`.
3. Install dependencies, generate Prisma Client, and apply the migration:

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
| `DATABASE_URL` | Yes | PostgreSQL connection |
| `AUTH_SECRET` | Yes | 32+ character session signing secret |
| `RESEND_API_KEY` | Optional | Email notifications |
| `EMAIL_FROM` | Optional | Verified sender identity in Resend |
| `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | Optional | Server-side Pusher credentials |
| `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` | Optional | Browser Pusher connection |
| `OPENAI_API_KEY` | Optional | AI job matching |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini` |
| `NEXT_PUBLIC_APP_URL` | Optional | Canonical application URL |

Never commit `.env` or production credentials.

## Implemented API

- `POST /api/auth/register` — candidate or employer registration; employer creates a pending company
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/PATCH /api/profile` — profile and skills
- `GET/POST /api/jobs` — public published jobs and verified-employer job creation
- `GET/POST /api/applications` — candidate submissions and role-scoped application inbox
- `PATCH /api/applications/update` — status changes and verified-company POC assignment
- `POST /api/companies/verify` — admin verification/rejection
- `GET /api/companies`, `GET/POST /api/companies/members` — company workspace and POC membership
- `GET/POST /api/messages` — persisted application conversations
- `POST /api/realtime/auth` — private Pusher channel authorization
- `GET/PATCH /api/notifications` — user notification inbox
- `POST /api/ai/match` — job match scoring

## Company and POC workflow

Employer sign-up creates a company with `PENDING` status. A platform administrator must approve it before that company can publish jobs. The owner can then add existing HireSphere users as recruiters or hiring managers. New applications are assigned to the company owner as the initial POC; authorized company members can reassign them.

## Production notes

- Run `npx prisma migrate deploy` against the production PostgreSQL database before serving traffic.
- The Next.js build generates Prisma Client but does not run migrations. Run migrations as a separate release step.
- Configure Pusher credentials to enable live message delivery. Messages are persisted in PostgreSQL without Pusher too.
- Configure Resend and a verified sender domain to deliver email notifications. In-app notifications are persisted regardless.
- Configure OpenAI to enable AI-generated match explanations. Without it, the API returns a skills-overlap score.
- Admin accounts must be provisioned securely by an operator. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (14+ characters), and optional `ADMIN_NAME`, then run `npm run admin:create`. Public registration cannot select the ADMIN role.

## Security and remaining hardening

The API uses server-side role checks, HTTP-only signed cookies, password hashing, input validation, and company-membership checks. Before opening public registration at scale, add rate limiting, email verification, password reset, abuse monitoring, audit retention policies, and automated integration/security tests. Do not treat demo dashboard data as production records.
