# Kombucha Store

A lightweight full-stack web application for ordering locally produced kombucha, designed primarily for cafés and other hospitality businesses.

The application allows customers to explore available kombucha flavours and submit order inquiries directly to the business owner via email.

The customer-facing interface is entirely in Slovenian.

## Features

- Responsive homepage with four kombucha flavours.
- Dynamic order pages for individual flavours.
- Customer order inquiry forms.
- Client-side and server-side validation.
- Shared order quantity limits.
- Email notifications using Resend.
- Direct email replies to customers through the Reply-To header.
- Order confirmation screen.
- Submission state management and request cancellation.
- Protection against repeated submissions while a request is in progress.
- Automated backend testing with Jest.

## Business Rules

- Minimum order quantity: 1 litre.
- Maximum order quantity: 50 litres.
- Order quantities must be whole numbers.
- Customer name and email address are required.
- Company name and additional notes are optional.
- Customers can only select available kombucha flavours.
- Orders are manually confirmed by the business owner.
- No online payments or customer accounts are required.

## Technology Stack

| Technology   | Purpose                          |
| ------------ | -------------------------------- |
| Next.js      | Full-stack application framework |
| React        | User interface                   |
| TypeScript   | Type safety                      |
| Tailwind CSS | Styling and responsive design    |
| Zod          | Request validation               |
| Resend       | Email delivery                   |
| Jest         | Automated testing                |
| ESLint       | Static code analysis             |

## Architecture

The application uses the Next.js App Router with server and client components.

The order submission flow is:

```text
Customer
    |
    v
Order Form
    |
    v
POST /api/orders
    |
    v
Zod Validation
    |
    v
Email Service
    |
    v
Resend
    |
    v
Business Owner
```

The application does not currently require a database. Order inquiries are delivered directly to the business owner via email.

## Project Structure

```text
kombucha-store/
├── app/
│   ├── api/
│   │   └── orders/
│   │       └── route.ts
│   ├── order/
│   │   └── [flavorId]/
│   │       └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── not-found.tsx
│   └── page.tsx
├── components/
├── constants/
│   └── order.constants.ts
├── data/
│   └── flavors.ts
├── services/
│   └── email.service.ts
├── types/
├── validators/
│   └── order.validator.ts
├── tests/
│   ├── api/
│   │   └── orders.route.test.ts
│   ├── services/
│   │   └── email.service.test.ts
│   └── validators/
│       └── order.validator.test.ts
├── .env.example
├── jest.config.mjs
├── next.config.ts
├── package.json
└── tsconfig.json
```

## Getting Started

### Prerequisites

- Node.js compatible with the installed Next.js version.
- npm.
- A Resend account for email delivery.

### Installation

Clone the repository:

```bash
git clone https://github.com/NikolaLjepava/kombucha-store.git
cd kombucha-store
```

Install dependencies:

```bash
npm ci
```

### Environment Variables

Create a `.env.local` file in the project root using `.env.example` as a reference.

```env
RESEND_API_KEY=your_resend_api_key
ORDER_EMAIL_FROM=onboarding@resend.dev
ORDER_EMAIL_TO=your_email@example.com
```

| Variable           | Description                   |
| ------------------ | ----------------------------- |
| `RESEND_API_KEY`   | Resend API authentication key |
| `ORDER_EMAIL_FROM` | Sender email address          |
| `ORDER_EMAIL_TO`   | Recipient of order inquiries  |

When using the Resend testing domain, email delivery is restricted to permitted test recipients. Production email delivery requires appropriate sender domain verification.

Never commit `.env.local` or actual API credentials to version control.

### Development

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### Production Build

```bash
npm run build
npm start
```

## API

### POST /api/orders

Validates an order inquiry and sends an email notification to the configured business owner.

Example request:

```json
{
  "flavorId": "ginger",
  "customerName": "Janez Novak",
  "companyName": "Kavarna Ljubljana",
  "email": "janez@example.com",
  "quantity": 20,
  "notes": "Dostava v petek."
}
```

Successful response:

```json
{
  "success": true,
  "message": "V kratkem vas bomo kontaktirali glede potrditve naročila."
}
```

### HTTP Status Codes

| Status | Description                                  |
| ------ | -------------------------------------------- |
| 200    | Order inquiry accepted by the email provider |
| 400    | Invalid request body or validation failure   |
| 500    | Internal error or email delivery failure     |

## Testing

The application uses Jest with the Next.js Jest integration.

External email delivery is mocked during automated testing. Tests do not require valid Resend credentials or send real emails.

### Test Suites

| Suite           | Tests |
| --------------- | ----: |
| Order validator |    28 |
| Email service   |    18 |
| Order API route |    23 |
| Total           |    69 |

### Backend Coverage

| Metric     | Coverage |
| ---------- | -------: |
| Statements |     100% |
| Branches   |     100% |
| Functions  |     100% |
| Lines      |     100% |

Coverage applies to the order validator, email service and order API route. Frontend components are not currently included in automated coverage.

### Available Commands

```bash
npm test
npm run test:watch
npm run test:coverage
npm run typecheck
npx eslint .
```

The generated HTML coverage report is available at:

```text
coverage/lcov-report/index.html
```

## Roadmap

- [x] Project foundation
- [x] Responsive homepage
- [x] Dynamic order pages
- [x] Order form implementation
- [x] Backend API and validation
- [x] Email integration
- [x] Order confirmation and navigation improvements
- [x] Automated backend testing
- [ ] Rate limiting
- [ ] Spam and bot protection
- [ ] Request size restrictions
- [ ] Server-side duplicate submission protection
- [ ] Privacy notice
- [ ] Production email configuration
- [ ] Production deployment

## Project Status

Active development. The core ordering workflow is functional, with production security and deployment improvements in progress.
