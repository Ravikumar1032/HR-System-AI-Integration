# Recruitment

## Purpose

The Recruitment module manages the full hiring pipeline — from creating job postings to tracking candidates through stages to generating offer letters. It integrates with the public Careers Page so that external applicants can apply directly, and uses AI to assist with resume parsing and candidate scoring.

## Routes

| Route | Page |
|---|---|
| `/recruitment` | Jobs list (open positions) |
| `/recruitment/jobs/new` | Create new job posting |
| `/recruitment/jobs/:id` | Job detail and candidate pipeline |
| `/recruitment/candidates` | All candidates across all jobs |
| `/recruitment/candidates/:id` | Individual candidate profile |
| `/recruitment/interviews` | Interview schedule |
| `/recruitment/offers` | Offer letter management |

## Key Features

### Jobs (`/recruitment`)
- List all job postings with: Title, Department, Location, Type, Status, Openings count
- Status: `draft`, `open`, `closed`, `on_hold`
- Visibility: `external` (public on careers page) or `internal`
- Create/Edit dialog: title, description, requirements, location, department, job type, openings count

### Candidate Pipeline (`/recruitment/candidates`)
- All candidates table: Name, Job Applied, Stage, Score, Application Date, Actions
- Filter by job, stage, status
- Click candidate → slide-out sheet with full profile: resume link, AI score, contact info, notes, stage history
- Move candidate through stages (drag-drop or dropdown): Applied → Screening → Interview → Offer → Hired / Rejected
- Stage history is logged in `candidate_stage_history` table
- Configurable pipeline stages per company (set in Careers Settings)

### AI Resume Parsing
- Upload resume PDF → `POST /api/ai/resume-parse` (multipart)
- AI extracts: name, email, phone, skills, experience, education
- Pre-fills candidate creation form

### AI Candidate Scoring
- `POST /api/ai/candidate-score` — scores a candidate against the job requirements
- Returns a 0–100 score with brief reasoning

### Interviews (`/recruitment/interviews`)
- Schedule interviews: link to a candidate, assign interviewers, set date/time and format (virtual / in-person)
- List all upcoming interviews with status

### Offers (`/recruitment/offers`)
- Create and track offer letters: CTC offered, joining date, offer status (`draft`, `sent`, `accepted`, `rejected`)
- Link offer to candidate and job

## API

| Endpoint | Description |
|---|---|
| `GET /api/jobs` | List all jobs |
| `POST /api/jobs` | Create a job |
| `PUT /api/jobs/:id` | Update job |
| `GET /api/candidates` | List candidates (filter by `jobId`, `stage`, `status`) |
| `POST /api/candidates` | Add candidate manually |
| `PATCH /api/candidates/:id/stage` | Move candidate to a different stage |
| `GET /api/interviews` | List interviews |
| `POST /api/interviews` | Schedule an interview |
| `GET /api/recruitment/offers` | List offers |
| `POST /api/recruitment/offers` | Create an offer |
| `PUT /api/recruitment/offers/:id` | Update offer status |
| `GET /api/recruitment/pending-count` | Pending recruitment actions (sidebar badge) |
| `GET /api/careers/public/:slug` | Public careers page data (unauthenticated) |
| `GET /api/careers/public/:slug/jobs` | Public job listings for a company slug |
| `POST /api/recruitment/candidates/apply/:jobSlug` | Public job application (multipart with resume) |
| `POST /api/ai/resume-parse` | AI resume extraction (multipart) |
| `POST /api/ai/candidate-score` | AI candidate scoring |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/recruitment/jobs.tsx` | Job postings management |
| `client/src/pages/recruitment/candidates.tsx` | Candidate pipeline and profiles |
| `client/src/pages/recruitment/interviews.tsx` | Interview scheduling |
| `client/src/pages/careers.tsx` | Public-facing careers page |
| `client/src/pages/careers-settings.tsx` | Careers page configuration |
| `client/src/pages/careers-preview.tsx` | Preview the public careers page |
| `server/storage.ts` — `getJobs()`, `getCandidates()`, `createCandidate()` | DB layer |

## Integration with Careers Page

- When `isPublicCareersEnabled = true` in careers settings, the careers page is accessible at `/careers` (no login required).
- Job applications submitted via the public page go to `POST /api/recruitment/candidates/apply/:jobSlug` with a multipart form (includes resume file upload).
- The careers page supports a company slug lookup so multiple companies can have separate career pages.
- Pipeline stages (e.g. Applied, Screening, Interview, Offer) are configurable per company in Careers Settings.

## Important Notes

- AI features require an OpenRouter API key configured in AI Settings (`/ai-settings`).
- Resume files are stored as uploads on the server (multer middleware); actual file storage path is relative to the project.
- The `pending-count` endpoint powers the sidebar badge for the Recruitment section.
- Offer status transitions: `draft` → `sent` → `accepted` or `rejected`.
- Candidates are linked to a specific job; one person applying to multiple jobs creates multiple candidate records.
