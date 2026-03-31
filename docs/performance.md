# Performance

## Purpose

The Performance module manages employee goals (OKRs) and formal performance reviews. It provides a structured way to set targets, track progress throughout the year, and run periodic review cycles with self-evaluation and manager ratings.

## Routes

| Route | Page |
|---|---|
| `/performance` | Goals list (redirects to `/performance/goals`) |
| `/performance/goals` | Goals management — create, track, update progress |
| `/performance/reviews` | Performance reviews — create, view, update status |
| `/performance/calibration` | Calibration view (same page as reviews, filtered) |

## Key Features

### Goals (`/performance/goals`)
- Table of all goals with: Employee, Title, Type, Priority, Progress %, Due Date, Status
- Status badges: `active` (blue), `completed` (grey), `paused` (outline), `cancelled` (red)
- Priority indicators: `low` (blue), `medium` (orange), `high` (red)
- Create/Edit goal dialog: assign to employee, set title, description, type (OKR / KRA / KPI), priority, target value, due date, review period (quarterly / half-yearly / annual)
- Update Progress: quick dialog to slide a progress percentage (0–100%)
- Filter goals by employee or status

### Goal Types
- `okr` — Objectives and Key Results
- `kra` — Key Result Areas
- `kpi` — Key Performance Indicators

### Reviews (`/performance/reviews`)
- Create review cycles with start/end dates and review type
- Link employees to review cycles
- Update review status: `draft`, `in_progress`, `completed`
- Peer feedback collection (linked via `peer_feedback` table)
- AI-assisted feedback suggestions via `POST /api/ai/feedback-suggest`

## API

| Endpoint | Description |
|---|---|
| `GET /api/goals` | List all goals (filtered by company) |
| `POST /api/goals` | Create a new goal |
| `PUT /api/goals/:id` | Update goal details |
| `PATCH /api/goals/:id/progress` | Update goal progress percentage |
| `DELETE /api/goals/:id` | Delete a goal |
| `GET /api/reviews` | List all performance reviews |
| `POST /api/reviews` | Create a review |
| `PATCH /api/reviews/:id` | Update review status or rating |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/performance/goals.tsx` | Goals list and management |
| `client/src/pages/performance/reviews.tsx` | Review cycles and status management |
| `server/storage.ts` — `getGoals()`, `createGoal()`, `updateGoal()` | DB operations for goals |
| `server/storage.ts` — `getReviews()`, `createReview()` | DB operations for reviews |

## Important Notes

- Goals are linked to a single employee (`employeeId`) — cross-team or shared goals are not supported.
- Review calibration uses the same `reviews.tsx` component, filtered by a different URL path parameter.
- AI feedback suggestions (`/api/ai/feedback-suggest`) use the configured OpenRouter AI integration to generate manager feedback drafts.
- There is no automated notification when a review is due — this relies on the email templates module being configured.
- Progress is stored as an integer 0–100; there is no sub-task breakdown within a goal.
- Peer feedback records are stored in the `peer_feedback` table but the UI for submitting them is accessible only through the review flow.
