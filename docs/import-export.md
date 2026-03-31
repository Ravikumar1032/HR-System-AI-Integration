# Import & Export

## Purpose

The Import & Export module allows HR admins to bulk-import employee data from CSV or Excel files and to export existing employee data. It includes a guided field-mapping wizard, row-level validation, and AI-assisted column mapping suggestions.

## Route

| Route | Page |
|---|---|
| `/import-export` | Main import wizard |
| `/import-export/new` | Start a new import job |
| `/import-export/templates` | Download blank import templates |

## Key Features

### Import Wizard (5-step flow)

**Step 1 — Upload File**
- Accept CSV or Excel (`.csv`, `.xlsx`)
- Parse file client-side to extract headers and row preview
- Shows row count and column count

**Step 2 — Map Columns**
- Lists the detected spreadsheet headers on the left
- User maps each to a system target field on the right
- Required fields: First Name, Last Name, Work Email
- Optional fields: Department, Designation, Joining Date, Employment Type, Status, Phone, etc.
- AI Suggest button calls `POST /api/ai/field-mapping-suggest` — AI reads the column names and suggests mappings automatically

**Step 3 — Validate Data**
- Backend validates mapped rows: required fields present, email format, date format, valid enum values
- Returns: valid row count, error list (row number, field, message)
- Errors are shown in a table with row references so the user can fix the source file

**Step 4 — Preview & Confirm**
- Shows a preview of the first N rows with all mapped values
- User confirms before import begins

**Step 5 — Import**
- Calls `POST /api/import-export/upload` with the file (multipart)
- Then `POST /api/import-export/jobs` to start the job
- Shows real-time progress (rows processed / total)
- On completion shows success count and error count

### Export

- `GET /api/employees/export` — downloads a CSV of all employees in the system
- Column format matches the import template so re-import is seamless

### Import Templates

- `GET /api/import-export/templates` — lists available import templates (e.g. "Employee Import Template")
- Templates are blank CSV files with the correct column headers pre-filled
- Users can download a template, fill it in, and re-upload

## API

| Endpoint | Description |
|---|---|
| `GET /api/import-export/templates` | List available import templates |
| `POST /api/import-export/templates` | Create a custom template definition |
| `GET /api/import-export/jobs` | List past import jobs with status |
| `POST /api/import-export/upload` | Upload a CSV/Excel file (multipart); returns parsed data |
| `POST /api/import-export/jobs` | Start processing an import job |
| `GET /api/employees/export` | Export all employees as CSV |
| `POST /api/ai/field-mapping-suggest` | AI column mapping suggestions |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/import-export.tsx` | 5-step import wizard |
| `client/src/pages/documents.tsx` | Document/template listing |
| `server/routes.ts` — `POST /api/import-export/upload` | Multer file upload handler |
| `server/routes.ts` — `POST /api/import-export/jobs` | Import job processor |
| `shared/schema.ts` — `importTemplates`, `importJobs`, `importRowErrors` | DB tables for import tracking |

## Important Notes

- File parsing happens server-side after upload. The client shows a preview by parsing the file in-browser using a lightweight CSV parser before submitting.
- Import creates employees using the same `createEmployee()` storage method as the manual form — this includes auto-generating employee IDs and creating linked user accounts.
- Row-level errors are stored in `import_row_errors` table and can be reviewed after an import completes.
- AI field mapping requires the OpenRouter API key to be configured in AI Settings.
- The maximum file size and allowed types are controlled by the multer middleware configuration in `server/routes.ts`.
- Duplicate detection (same email) causes that row to be treated as an update, not a new insert.
