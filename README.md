# ResumePilot

Full-stack resume management, job description analysis, ATS keyword matching, cover letter drafting, browser-assisted application prefill, and technical mock interview web application built with Angular 20, Spring Boot 3.5 (Java 21), MySQL 8, Liquibase, Apache POI, PDFBox, and the Google Gemini API.

For an end-user walkthrough, see [USER_GUIDE.md](USER_GUIDE.md).

## Architecture Overview

ResumePilot stores each candidate's career profile as a versioned **Master Resume** and generates job-specific resumes and cover letters without mutating historical snapshots.

### Core Design Choices

- **Factual Integrity Checks**: `AiResponseValidator` cross-checks tailored resume payloads against the stored Master Resume snapshot to preserve verified company names, job titles, employment dates, degrees, and certifications while stripping contact PII (`GeminiAIProvider.sanitizeMasterForAi`) prior to external LLM requests.
- **Immutable Master Versioning**: Changes to a referenced Master Resume automatically create a new snapshot in `master_resume_versions`, keeping previously exported applications and ATS reports reproducible.
- **Swappable AI Provider**: Business services depend on `AIProvider`, routed by `AiProviderRouter` from the `AI_PROVIDER` setting:
  - `gemini`: Google Gemini REST client with configurable model selection, timeouts, fallback models, retry handling, and token/latency logging (`ai_generation_logs`).
  - `mock`: Deterministic offline provider (`MockAIProvider`) for local development and automated test suites.
- **Editor & Document Export**: Split-pane Angular Material editor with undo/redo, debounced autosave, section reordering, custom template creation, live preview, and Word DOCX (Apache POI) / PDF (PDFBox) export named `[Candidate_Name]_[Company].pdf`.
- **Browser Extension Co-Pilot (`chrome-extension/`)**: Assisted autofill extension for Greenhouse, Lever, Ashby, Workday, and SmartRecruiters portals. Prepares tailored resumes, cover letters, and screening Q&A while leaving final form review and submission to the user.
- **Technical Mock Tests**: Configurable timed practice exams (10, 20, 30, or 50 questions) mixing multiple-choice and coding prompts across chosen roles, difficulty levels, and technical skills, with per-skill scoring and improvement feedback.

## Project Structure

```
resumeBuilder/
|-- backend/                          # Spring Boot 3.5 (Java 21) REST API
|   |-- src/main/java/com/resumepilot/
|   |   |-- ai/                       # AIProvider, GeminiAIProvider, MockAIProvider, response validation
|   |   |-- ats/                      # Job requirement parsing and skill gap matching
|   |   |-- auth/                     # JWT auth, BCrypt, refresh token rotation, password reset
|   |   |-- autoapply/                # URL inspection, screening Q&A packet, extension export
|   |   |-- common/                   # Shared API wrappers, file storage, language catalog, sanitizers
|   |   |-- configuration/            # Security, CORS, properties, rate limiting, OpenAPI
|   |   |-- coverletter/              # Cover letter generation, versioning, localization, export
|   |   |-- dashboard/                # Workspace metrics and summary endpoints
|   |   |-- document/                 # DOCX/PDF extraction and rendering (POI / PDFBox)
|   |   |-- exception/                # Global REST exception mapping
|   |   |-- jobdescription/           # Job CRUD, TXT/PDF/DOCX upload, filtering
|   |   |-- masterresume/             # Master resume parsing, skills, profile photo, versioning
|   |   |-- mocktest/                 # Timed MCQ/coding test generation, evaluation, reports
|   |   |-- resume/                   # Tailored resume generation, editing, evaluation
|   |   |-- security/                 # JJWT token validation and tenant access helpers
|   |   |-- template/                 # Resume templates and user-created custom themes
|   |   `-- user/                     # Account profile, defaults, password updates, cleanup
|   |-- src/main/resources/db/changelog/  # Liquibase migrations (001 through 017)
|   |-- Dockerfile
|   `-- Dockerfile.deploy
|-- frontend/                         # Angular 20 SPA + Angular Material
|   |-- src/app/
|   |   |-- ats-analysis/             # ATS match score and missing keyword views
|   |   |-- authentication/           # Login, registration, password reset screens
|   |   |-- auto-apply/               # Co-pilot packet preparation and extension sync
|   |   |-- core/                     # HTTP services, models, auth interceptor, route guards
|   |   |-- cover-letters/            # Cover letter list and interactive editor
|   |   |-- dashboard/                # Application summary metrics
|   |   |-- job-descriptions/         # Saved jobs library and upload form
|   |   |-- master-resume/            # Resume parser, photo upload, skills, version selector
|   |   |-- mock-test/                # Timed test runner, coding editor, score report
|   |   |-- resume-editor/            # Split-pane resume editor and export controls
|   |   |-- resume-generation/        # Guided tailored resume workflow
|   |   |-- resume-history/           # Saved generated resumes and translation export
|   |   |-- settings/                 # User preferences, password management, account delete
|   |   |-- shared/                   # Navigation shell, live template renderer, dialogs
|   |   `-- templates/                # Template gallery and custom theme builder
|   |-- nginx.conf                    # SPA fallback and /api reverse proxy
|   `-- proxy.conf.json               # Local Angular dev proxy to localhost:8080
|-- chrome-extension/                 # Unpacked Chrome extension (Manifest V3)
|-- samples/                          # Sample resumes (PDF, DOCX, TXT) and job descriptions
|-- docker-compose.yml                # MySQL 8 + Spring Boot + Nginx stack
`-- .env.example                      # Environment variable template
```

## Tech Stack

- **Frontend**: Angular 20.1, TypeScript 5.8, Angular Material, SCSS, Reactive Forms, Signals, RxJS
- **Backend**: Java 21, Spring Boot 3.5.7, Spring Security, JJWT 0.12.7, Spring Data JPA (`ddl-auto: validate`), Bean Validation, SpringDoc OpenAPI 2.8.13
- **Database**: MySQL 8.0, Liquibase (migrations `001` through `017`), H2 (MySQL compatibility mode) for integration tests
- **AI Integration**: Google Gemini REST API (`GEMINI_MODEL` configurable) with an offline `mock` provider
- **Documents**: Apache POI 5.3.0 (DOCX), Apache PDFBox 3.0.8 (PDF)
- **Containers**: Docker, Docker Compose, Nginx

## Prerequisites

- **Docker Compose**: Docker 24+ and Docker Compose v2
- **Local Development**: JDK 21, Node.js 20+ / npm 10+, MySQL 8.0, and Chrome (for headless Karma tests)

## Configuration

Copy `.env.example` to `.env` in the repository root and set your secrets:

```bash
cp .env.example .env
```

Important variables:

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `MYSQL_DATABASE` / `MYSQL_USER` / `MYSQL_PASSWORD` | `resumepilot` / `resumepilot_user` | Schema and credentials used by MySQL and Spring Boot |
| `JWT_SECRET` | placeholder | Must be at least 32 characters for HS256 signing |
| `AI_PROVIDER` | `mock` | `mock` for offline runs or `gemini` for live Google Gemini requests |
| `GEMINI_API_KEY` | empty | Google AI Studio API key when `AI_PROVIDER=gemini` |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Target Gemini model ID (never exposed to the frontend) |
| `GEMINI_TIMEOUT_SECONDS` | `60` | HTTP request timeout for AI generation calls |
| `FRONTEND_PORT` | `4202` | Host port mapped to the frontend Nginx container |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200,...` | Allowed browser origins for Spring Security |

## Running with Docker Compose

`docker-compose.yml` uses `backend/Dockerfile.deploy`, which packages the compiled JAR from `backend/target/`. Build the backend JAR first, then start the stack:

```bash
cd backend && ./mvnw clean package && cd ..
docker compose up --build -d
```

Check container health:

```bash
docker compose ps
docker compose logs -f backend
```

Endpoints in Docker:
- Web UI (Nginx + `/api` reverse proxy): `http://localhost:4202`
- Backend API / Swagger UI: `http://localhost:8082/swagger-ui.html` (or adjust `SERVER_PORT` in `.env`)

Stop containers:

```bash
docker compose down      # preserve database and upload volumes
docker compose down -v   # remove volumes
```

## Running Locally (Without Docker)

1. Start MySQL 8 and create the schema/user:
   ```sql
   CREATE DATABASE IF NOT EXISTS resumepilot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER IF NOT EXISTS 'resumepilot_user'@'localhost' IDENTIFIED BY 'change_me_strong_db_password';
   GRANT ALL PRIVILEGES ON resumepilot.* TO 'resumepilot_user'@'localhost';
   FLUSH PRIVILEGES;
   ```
2. Start the backend (`http://localhost:8080`):
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
3. Start the frontend (`http://localhost:4200`, proxying `/api/**` to `8080`):
   ```bash
   cd frontend
   npm install
   npm start
   ```

## Sample Files & API Docs

Ready-to-test sample resumes and job descriptions live under `samples/`:
- `samples/sample-master-resume.pdf`, `.docx`, `.txt`
- `samples/sample-jd-fullstack-java-angular.txt`
- `samples/sample-jd-backend-platform.txt`

Interactive OpenAPI documentation when running the backend:
- Swagger UI: `/swagger-ui.html`
- OpenAPI JSON: `/v3/api-docs`

Main REST route groups under `/api/v1`:
- `/auth/**`: signup, login, refresh, logout, password reset
- `/users/me/**`: profile updates, editor defaults, password change, account deletion
- `/master-resume/**`: file upload parsing, structured resume saves, photo upload, snapshots
- `/jobs/**`: job description CRUD and PDF/DOCX/TXT ingestion
- `/ai/**`: job analysis, resume skill gap matching, provider status
- `/resumes/**` & `/resumes/{id}/export/(pdf|docx)`: generation, section updates, localization, export
- `/cover-letters/**`: generation, versioning, translation, PDF/DOCX export
- `/auto-apply/**`: URL inspection, application packet generation, Chrome extension ZIP download
- `/mock-tests/**`: test generation, answer checks, code review, submission, improvement report
- `/templates/**` & `/dashboard/**`: built-in/custom templates and summary counters

## Running Tests

Backend integration and unit tests (JUnit 5, MockMvc, H2 in MySQL mode):

```bash
cd backend
./mvnw clean test
```

Frontend unit tests (Jasmine / Karma in ChromeHeadless) and production bundle check:

```bash
cd frontend
npx ng test --watch=false --browsers=ChromeHeadless
npx ng build --configuration production
```

## Troubleshooting

- **`JWT_SECRET` startup error**: Ensure `JWT_SECRET` is at least 32 characters.
- **`GEMINI_API_KEY_MISSING` or 401/403 from Gemini**: Set `AI_PROVIDER=gemini` and a valid `GEMINI_API_KEY` in `.env`, then restart the backend (`docker compose up -d backend`), or set `AI_PROVIDER=mock` for offline use.
- **413 Request Entity Too Large**: Upload limit is configured at 10 MB in Spring Boot (`MAX_UPLOAD_SIZE_MB`) and 15 MB in `frontend/nginx.conf`.
- **Liquibase checksum/schema errors**: Keep Hibernate on `ddl-auto: validate` and let Liquibase initialize a clean database rather than mixing manual schema edits.
