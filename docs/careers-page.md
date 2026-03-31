# Careers Page

## Purpose

The Careers Page is a public-facing job board embedded in HRNexus. Companies can enable it to accept external job applications without requiring applicants to have a system login. HR admins control its appearance, content, and application form fields through a settings panel.

## Routes

| Route | Auth | Description |
|---|---|---|
| `/careers` | Public | Careers home — company info, open jobs list |
| `/careers/:id` | Public | Individual job detail and application form |
| `/careers/settings` | HR Admin | Configure the careers page |
| `/careers/preview` | HR Admin | Preview the public page before publishing |

## Key Features

### Public Careers Page (`/careers`)
- Displays company logo, banner image, and "About" section
- Lists all open jobs with: Title, Department, Location, Job Type, Openings
- Supports filtering by department or job type
- Each job links to `/careers/:id` for the application form
- Maintenance mode hides all jobs and shows a custom message

### Application Form (`/careers/:id`)
- Applicant fills in: name, email, phone, and configurable custom fields
- Custom fields (configurable per company): Resume upload, Cover Letter, LinkedIn URL, Portfolio URL
- Custom questions: free-text or multiple-choice, defined by HR in settings
- File uploads: resume/cover letter (PDF, DOC, DOCX; max 5MB by default — configurable)
- Submits via `POST /api/recruitment/candidates/apply/:jobSlug` (multipart/form-data)
- No login required for applicants

### Careers Settings (`/careers/settings`)
- **Visibility**: Toggle public careers page on/off; maintenance mode
- **Branding**: Company logo URL, banner image, primary/secondary colors, About text
- **Application form**: Choose which fields to show (resume, cover letter, LinkedIn, portfolio); mark required fields
- **Custom questions**: Add free-text or dropdown questions for applicants
- **Pipeline stages**: Configure hiring stages (default: Applied, Screening, Interview, Offer)
- **Notifications**: Notification email for new applications, enable/disable email alerts
- **Internal jobs**: Toggle visibility of internal-only positions

### Preview (`/careers/preview`)
- Shows exactly how the public careers page will look before enabling it
- Links back to settings to make adjustments

## API

| Endpoint | Auth | Description |
|---|---|---|
| `GET /api/careers/public/:slug` | Public | Company data and page config for careers page |
| `GET /api/careers/public/:slug/jobs` | Public | List open, external jobs for a company slug |
| `POST /api/recruitment/candidates/apply/:jobSlug` | Public | Submit job application (multipart) |
| `GET /api/careers/settings` | Authenticated | Get current careers page settings |
| `PUT /api/careers/settings` | Authenticated | Update careers page settings |
| `GET /api/careers-settings` | Authenticated | Alias for GET settings |
| `PUT /api/careers-settings` | Authenticated | Alias for PUT settings |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/careers.tsx` | Public careers page and application form |
| `client/src/pages/careers-settings.tsx` | Admin configuration panel |
| `client/src/pages/careers-preview.tsx` | Preview mode for admins |
| `shared/schema.ts` — `careerPageSettings` | DB table for settings |
| `server/routes.ts` — careers public routes | Unauthenticated public endpoints |

## Important Notes

- The company is identified by a URL slug (derived from company name or set manually).
- Applications submitted from the public page automatically create a candidate record in the Recruitment module, linked to the applied job.
- `pipelineStages` in settings is an array of strings stored as JSONB in the DB. The Recruitment module reads this to display stage options.
- If `isPublicCareersEnabled` is `false`, the `/careers` route returns a 404 or maintenance page.
- `hideAllJobs` is separate from `isPublicCareersEnabled` — it keeps the page visible but hides all listings (useful for posting a "We're hiring soon" page).
- Resume files are uploaded to the server via multer; no cloud storage integration is included by default.
