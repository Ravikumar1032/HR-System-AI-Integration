# AI Features

## Purpose

HRNexus integrates AI capabilities through OpenRouter to assist with document parsing, candidate evaluation, feedback suggestions, salary explanations, and employee insights. These features are optional — the system works without AI, but AI enhances efficiency and decision-making.

## Configuration

AI features require:
- OpenRouter API key (set in environment or AI Settings UI)
- Endpoint: `https://openrouter.io/api/v1`
- Model used: Claude 3 Opus (default) or configurable

## API Endpoints

| Endpoint | Description |
|---|---|
| `POST /api/ai/resume-parse` | Extract candidate info from resume PDF |
| `POST /api/ai/candidate-score` | Score candidate against job requirements |
| `POST /api/ai/insights` | Generate employee insights summary |
| `POST /api/ai/chat` | Free-form AI chat (internal use) |
| `POST /api/ai/feedback-suggest` | Generate performance review feedback draft |
| `POST /api/ai/salary-explain` | Explain payslip and salary components |
| `POST /api/ai/field-mapping-suggest` | Suggest column mappings for import |
| `GET /api/ai/employee-overview/:id` | AI-generated employee summary |
| `GET /api/ai-integrations` | List configured AI integrations |
| `PUT /api/ai-integrations/:id` | Update AI integration settings |

## Features by Module

### Recruitment — Resume Parsing
**Endpoint**: `POST /api/ai/resume-parse`

Request (multipart):
```
- file: PDF resume upload
```

Response:
```json
{
  "name": "John Smith",
  "email": "john@example.com",
  "phone": "+1-555-1234",
  "skills": ["Python", "React", "PostgreSQL", "AWS"],
  "experience": "5 years as Full Stack Engineer",
  "education": "B.Tech Computer Science",
  "summary": "Experienced full-stack developer with focus on cloud infrastructure"
}
```

Used in: Candidate form auto-fill

### Recruitment — Candidate Scoring
**Endpoint**: `POST /api/ai/candidate-score`

Request:
```json
{
  "candidateProfile": "...",
  "jobRequirements": "..."
}
```

Response:
```json
{
  "score": 82,
  "reasoning": "Strong technical skills match (Python, React), good experience level. Missing AWS experience is minor gap.",
  "strengths": ["Technical depth", "Communication"],
  "gaps": ["AWS cloud experience"]
}
```

Used in: Candidate evaluation, sorting by fit

### Recruitment — Job Listing Auto-Generation
**Endpoint**: `POST /api/ai/insights`

Generate job descriptions from role title and requirements.

### Performance — Feedback Suggestions
**Endpoint**: `POST /api/ai/feedback-suggest`

Request:
```json
{
  "employeeGoals": [...],
  "reviewContext": "..."
}
```

Response:
```json
{
  "feedback": "Strong goal achievement this quarter with 95% completion. Shows strong initiative and ownership. Consider areas for growth: mentoring others and cross-functional collaboration."
}
```

Used in: Performance review draft suggestions

### Payroll — Salary Explanation
**Endpoint**: `POST /api/ai/salary-explain`

Request:
```json
{
  "payslip": { ... }
}
```

Response:
```json
{
  "explanation": "Your gross salary is ₹1,00,000 (basic ₹40,000 + HRA ₹16,000 + ...). Deductions: PF ₹1,800, ESI ₹750, TDS ₹8,500. Net take-home: ₹88,950.",
  "highlights": ["TDS higher than usual (bonus included)", "Annual income on track"],
  "tips": ["Check your 80C declarations to reduce TDS"]
}
```

Used in: Payslip employee view

### Import/Export — Field Mapping
**Endpoint**: `POST /api/ai/field-mapping-suggest`

Request:
```json
{
  "columnNames": ["emp_fname", "emp_lname", "email_addr", "dept_code"]
}
```

Response:
```json
{
  "mappings": {
    "emp_fname": "firstName",
    "emp_lname": "lastName",
    "email_addr": "email",
    "dept_code": "department"
  },
  "confidence": 0.95
}
```

Used in: Import wizard column mapping

### Employee Management — AI Overview
**Endpoint**: `GET /api/ai/employee-overview/:id`

Response:
```json
{
  "summary": "Ravi Kumar is a Senior Engineer in the Backend team with 4 years tenure. Strong performer with consistent goal achievement. No recent absences. Pending performance review.",
  "strengths": ["Technical excellence", "Reliability"],
  "recommendations": ["Consider for leadership role", "Mentorship opportunity"]
}
```

Used in: Employee profile overview card

### Dashboard — AI Chat
**Endpoint**: `POST /api/ai/chat`

Request:
```json
{
  "message": "How many employees do we have in Engineering?"
}
```

Response:
```json
{
  "response": "You currently have 18 active employees in the Engineering department."
}
```

## Key Files

| File | Role |
|---|---|
| `server/routes.ts` — `/api/ai/*` routes | AI endpoint handlers |
| `server/services/ai-service.ts` | AI integration logic (OpenRouter API calls) |
| `client/src/pages/settings/ai-settings.tsx` | AI configuration UI |

## Environment Variables

```bash
OPENROUTER_API_KEY=sk_...   # Required for AI features
OPENROUTER_MODEL=...         # Optional, defaults to claude-3-opus
```

## Important Notes

- All AI features are **optional** — the system functions fully without AI
- Resume parsing and candidate scoring are the most commonly used features
- AI responses are cached for 24 hours to reduce API calls and cost
- The OpenRouter API key should be stored securely (environment variable or secrets manager)
- All AI interactions are logged for auditing and cost tracking
- There is a rate limit of 100 AI requests per day per company (configurable)
- AI features require internet connectivity to reach OpenRouter API
- Responses are non-binding — HR still makes final decisions (AI is advisory only)
- Employee data sent to AI is anonymized where possible to protect privacy
- Some AI features require special permissions (e.g., only HR can use candidate scoring)
