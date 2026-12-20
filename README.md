# Kombucha Store

A full-stack web application designed for a local kombucha producer supplying cafés and businesses.

Customers browse available flavours and submit order inquiries. The business owner receives an email with the order details and can reply directly to the customer.

The customer-facing interface is in Slovenian.

## Tech Stack

- **Frontend:** Next.js, React, Tailwind CSS
- **Backend:** Next.js API Routes, TypeScript, Zod
- **Infrastructure:** Upstash Redis, Resend
- **Testing:** Jest
- **Code Quality:** ESLint, TypeScript

## Features

- Responsive homepage and dynamic order pages.
- Client-side and server-side request validation.
- Email notifications with customer Reply-To support.
- Order confirmation and submission state management.
- Distributed rate limiting using Redis.
- Idempotent email delivery and duplicate submission protection.
- Honeypot spam protection and request size restrictions.
- HTTP security headers and safe error logging.

## Architecture

```text
Next.js Frontend
       |
       v
POST /api/orders
       |
       v
Per-Client Rate Limiting (Redis)
       |
       v
Request Parsing & Validation
       |
       v
Global Rate Limiting (Redis)
       |
       v
Email Service (Resend)
       |
       v
Business Owner
```

The application uses a modular architecture with separate validation, security and service layers. Redis stores rate-limiting state, while order inquiries are delivered directly via email without requiring persistent order storage.

## Testing

- 171 automated tests across 9 test suites.
- 99.33% statement coverage.
- 100% branch and line coverage.
- Live integration testing with Upstash Redis and Resend.
- No known production dependency vulnerabilities at the last audit.

Moderate development dependency vulnerabilities remain under investigation.

## Getting Started

```bash
git clone https://github.com/NikolaLjepava/kombucha-store.git
cd kombucha-store
npm ci
```

Configure `.env.local` using `.env.example` with Resend and Upstash credentials.

```bash
npm run dev
npm test
npm run build
```

## Project Status

Core functionality, security implementation and integration testing completed.

Production configuration and deployment are in progress.
