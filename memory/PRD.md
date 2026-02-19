# AssignAI - Intelligent Assignment Evaluation Platform

## Original Problem Statement
Build a full-stack web platform where students submit assignments and instructors receive automated evaluation, feedback, and plagiarism risk analysis.

## User Personas
1. **Students** - Submit assignments (text/PDF), view submission status, receive AI feedback and scores
2. **Instructors** - Create assignments, view submissions, trigger AI evaluation, review plagiarism scores

## Core Requirements
- JWT-based authentication (student/instructor roles)
- Assignment management (CRUD)
- Submission handling (text + PDF upload)
- AI-powered feedback generation (OpenAI GPT-5.2)
- Plagiarism detection (TF-IDF cosine similarity)
- Score and feedback display

## Tech Stack
- **Frontend**: React 19, TailwindCSS, shadcn/ui, Recharts
- **Backend**: FastAPI, Motor (MongoDB async)
- **AI**: emergentintegrations library with OpenAI GPT-5.2
- **Database**: MongoDB

## Implementation Date: February 18, 2026

## What's Been Implemented
- [x] User registration/login with JWT
- [x] Student dashboard with stats, submissions view
- [x] Instructor dashboard with assignment creation, submission review
- [x] Text submission support
- [x] PDF upload with text extraction
- [x] TF-IDF plagiarism detection
- [x] GPT-5.2 AI feedback generation
- [x] Score calculation
- [x] Plagiarism risk visualization (donut chart)
- [x] Role-based access control

## API Endpoints
- POST /api/auth/register, /api/auth/login, GET /api/auth/me
- GET/POST /api/assignments, GET /api/assignments/{id}
- GET/POST /api/submissions, GET /api/submissions/{id}
- POST /api/submissions/{id}/evaluate
- GET /api/stats/student, /api/stats/instructor

## Remaining Features (P1/P2)
- [ ] P1: Assignment editing and deletion
- [ ] P1: Re-evaluation capability
- [ ] P2: Email notifications on evaluation completion
- [ ] P2: Bulk evaluation for instructors
- [ ] P2: Analytics dashboard with charts
- [ ] P2: Export reports as PDF

## Next Tasks
1. Add assignment due date enforcement
2. Implement file download for submitted PDFs
3. Add email notifications
