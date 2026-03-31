# Authentication

## Purpose

The Authentication module handles user login, session management, password changes, and account recovery. It uses JWT tokens for stateless authentication and supports multi-user access control with role-based permissions.

## Routes

| Route | Method | Auth | Description |
|---|---|---|---|
| `/login` | GET | Public | Login form page |
| `/forgot-password` | GET | Public | Password recovery page |

## Key Features

### Login
- Email and password-based authentication
- Returns JWT access token (short-lived) and refresh token (long-lived)
- Redirect on success to `/dashboard`
- Remember me functionality (30-day refresh token lifetime)

### Session Management
- Access tokens expire after 15 minutes
- Refresh tokens allow getting new access tokens without re-entering credentials
- Logout clears tokens on server side
- Token validation on every authenticated request via `authenticate` middleware

### Password Change
- Change password for authenticated user (`POST /api/auth/change-password`)
- Validates old password before allowing change
- Triggers audit log entry

### Password Recovery
- Forgot password flow: enter email → backend sends recovery email with reset token → click link → reset password form
- Reset token is single-use and expires after 1 hour
- New password is validated for complexity

## API

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/auth/login` | POST | Public | Authenticate user, return tokens |
| `/api/auth/refresh` | POST | Public | Use refresh token to get new access token |
| `/api/auth/logout` | POST | Authenticated | Clear session/tokens |
| `/api/auth/me` | GET | Authenticated | Get current user profile |
| `/api/auth/change-password` | POST | Authenticated | Change own password |
| `/api/auth/forgot-password` | POST | Public | Request password reset token |
| `/api/auth/reset-password/:token` | POST | Public | Reset password with token |

### Login Request Body
```json
{
  "email": "admin@hrnexus.com",
  "password": "admin123",
  "rememberMe": true
}
```

### Login Response
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "admin@hrnexus.com",
    "firstName": "Admin",
    "lastName": "User"
  }
}
```

### Change Password Request Body
```json
{
  "oldPassword": "admin123",
  "newPassword": "newSecure123!"
}
```

### Forgot Password Request Body
```json
{
  "email": "admin@hrnexus.com"
}
```

### Reset Password Request Body
```json
{
  "token": "reset-token-from-email",
  "newPassword": "newSecure123!"
}
```

## Key Files

| File | Role |
|---|---|
| `client/src/pages/login.tsx` | Login form UI |
| `client/src/pages/forgot-password.tsx` | Password recovery form |
| `client/src/pages/reset-password.tsx` | Reset password with token |
| `client/src/hooks/use-auth.ts` | Auth context hook (login, logout, user state) |
| `client/src/lib/queryClient.ts` | API client with token management |
| `server/routes.ts` — auth routes (lines 57–176) | All authentication endpoints |
| `server/middleware/auth.ts` | JWT verification middleware |

## Authentication Middleware

Every protected route uses the `authenticate` middleware, which:
1. Checks for `Authorization: Bearer <token>` header
2. Verifies JWT signature and expiry
3. Adds `req.user` with decoded user info
4. Returns 401 if token is invalid or missing

## Important Notes

- Passwords are hashed using bcrypt before storage — never stored in plain text
- Access tokens are short-lived (15 min) for security
- Refresh tokens are stored in httpOnly cookies (cannot be accessed by JavaScript)
- The `rememberMe` flag extends refresh token lifetime to 30 days
- Multi-user sessions are supported — users can be logged in from multiple devices
- Password reset tokens are single-use and expire after 1 hour
- Failed login attempts may be rate-limited (depends on deployment config)
- The `authenticate` middleware is applied to all `/api/*` routes except `/api/auth/login`, `/api/auth/refresh`, `/api/auth/forgot-password`, `/api/auth/reset-password/:token`
- Creating an employee account automatically creates a linked user with a temporary password sent via email
