# PG Rental Website (React + Node + MongoDB)

## Quick Start

1. Install dependencies:
   ```bash
   npm run install-all
   ```
2. Create `server/.env` using `server/.env.example` (include `JWT_SECRET`).
3. Start both frontend and backend:
   ```bash
   npm run dev
   ```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Features
- Modern React frontend with filters and cards
- Express REST API
- MongoDB database using Mongoose
- Contact CTA and featured PG listings
- Mobile-based auth with OTP reset (Twilio Verify ready)

## API Endpoints
- `GET /api/pgs` - all PGs
- `GET /api/pgs/featured` - featured PGs
- `GET /api/pgs/:id` - single PG
- `POST /api/pgs/seed` - seed sample data
- `POST /api/auth/register` - create user account
- `POST /api/auth/login` - login user and get JWT token
- `POST /api/auth/register/request-otp` - send OTP for registration verification
- `POST /api/auth/forgot-password/request-otp` - send OTP for password reset
- `POST /api/auth/forgot-password/reset` - verify OTP and reset password
- `GET /api/auth/me` - get logged in user (Bearer token required)
- `POST /api/bookings` - create booking (Bearer token required)
- `GET /api/bookings/my` - logged in user bookings (Bearer token required)

## Real OTP Setup (Twilio)
Add these in `server/.env`:

```env
REGISTER_OTP_REQUIRED=true
TWILIO_FALLBACK_ON_ERROR=true
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_VERIFY_SERVICE_SID=your_verify_service_sid
OTP_COUNTRY_CODE=+91
```

- If Twilio vars are set, OTP SMS is sent to real mobile numbers.
- If Twilio vars are missing, app uses local debug OTP fallback in development.
