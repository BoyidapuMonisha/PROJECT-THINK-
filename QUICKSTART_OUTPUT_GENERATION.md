# Output Generation Quick Start Guide

## Overview
This system generates evaluation outputs in the expected format:
```json
{
  "submission_id": "S103",
  "plagiarism_risk": "22%",
  "feedback_summary": "The explanation lacks depth in section 2.",
  "score": 68
}
```

## Quick Start

### 1. Verify Backend Endpoints

The backend now includes two new output generation endpoints:

```
GET  /api/output/{submission_id}         - Get single submission output
GET  /api/output/batch/{assignment_id}   - Get batch outputs
POST /api/submissions/{id}/evaluate      - Trigger evaluation
```

### 2. Access Frontend Output Generator

Navigate to: `http://localhost:3000/output`

This provides:
- Form to enter submission ID
- Form to enter assignment ID
- JSON output display
- Download and copy functionality

### 3. Example Workflow

#### Step 1: Trigger Evaluation
```bash
# As instructor with valid token
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/submissions/S103/evaluate
```

Response:
```json
{
  "submission_id": "S103",
  "plagiarism_risk": "22%",
  "feedback_summary": "The explanation lacks depth in section 2.",
  "score": 68
}
```

#### Step 2: Get Output
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/output/S103
```

#### Step 3: Get Batch Output
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/output/batch/A001
```

## Features

✓ **Single Output** - Get evaluation for one submission
✓ **Batch Output** - Get evaluations for all submissions in an assignment
✓ **Export** - Download outputs as JSON
✓ **Copy** - Copy output to clipboard
✓ **Authorization** - Role-based access control

## Fields in Output

| Field | Example | Notes |
|-------|---------|-------|
| submission_id | S103 | Unique submission identifier |
| plagiarism_risk | "22%" | Range 0-100% |
| feedback_summary | "The explanation..." | AI-generated feedback |
| score | 68 | out of 100 |

## Testing

Run the test suite:
```bash
cd /path/to/project
python test_output_suite.py
```

All 5 tests should pass:
- ✓ Output Format Validation
- ✓ Output Field Types
- ✓ Score Range Validation
- ✓ Plagiarism Risk Format
- ✓ Batch Output Generation

## Batch Output Example

```json
{
  "assignment_id": "A001",
  "assignment_title": "Research Paper",
  "total_submissions": 5,
  "evaluated_count": 4,
  "outputs": [
    {
      "submission_id": "S100",
      "plagiarism_risk": "8%",
      "feedback_summary": "Good work",
      "score": 85
    },
    {
      "submission_id": "S101",
      "plagiarism_risk": "15%",
      "feedback_summary": "Needs improvement",
      "score": 62
    }
  ],
  "generated_at": "2025-02-19T13:00:00Z"
}
```

## Common Tasks

### Get Output for Student Submission
```bash
# Get submission by ID
curl -H "Authorization: Bearer TOKEN" \
  http://localhost:8000/api/output/S103
```

### Get All Outputs for Assignment
```bash
# Get all submissions for an assignment
curl -H "Authorization: Bearer TOKEN" \
  http://localhost:8000/api/output/batch/A001
```

### Export Outputs to File
Use the frontend:
1. Navigate to http://localhost:3000/output
2. Enter submission or assignment ID
3. Click "Download" button
4. File saved as `output_S103.json` or `batch_output_A001.json`

## Integration with Student/Instructor Dashboards

The evaluation outputs are automatically integrated:

**Student Dashboard:**
- View their submission status
- See plagiarism score
- Read AI feedback
- View overall score

**Instructor Dashboard:**
- View all submissions
- Evaluate submissions
- See batch statistics
- Export results

## Troubleshooting

**401 Unauthorized**
→ Ensure valid bearer token is included

**403 Forbidden**
→ Check role and permissions (student trying to access others' submissions)

**404 Not Found**
→ Submission or assignment ID doesn't exist

**Empty Feedback**
→ Submission not yet evaluated; trigger evaluation first

## Database Query

View raw submission data:
```bash
# Via MongoDB shell
db.submissions.findOne({id: "S103"})
```

Expected fields:
- id
- assignment_id
- student_id
- student_name
- content
- plagiarism_score
- feedback
- score
- status
- created_at
- evaluated_at

## Production Deployment

When deploying to production:

1. Update backend environment variables (CORS origins, API keys)
2. Update frontend environment variable (REACT_APP_BACKEND_URL)
3. Ensure MongoDB credentials are secure
4. Test output endpoints with real data
5. Configure logging for output generation
6. Set up monitoring for endpoint performance

## API Rate Limiting

Recommendations:
- Single output: 100 requests/minute per user
- Batch output: 10 requests/minute per user
- Evaluation: 5 requests/minute per instructor

## Support

For issues or questions:
1. Check the test report: `test_outputs/test_report.json`
2. Review logs in terminal/console
3. Verify database connectivity
4. Ensure all dependencies are installed

## Next Steps

1. ✓ Backend endpoints created
2. ✓ Frontend component created
3. ✓ Tests implemented and passing
4. Run the system: `npm start` (frontend) and `uvicorn server:app` (backend)
5. Navigate to http://localhost:3000/output
6. Test with sample submissions

**Status: Ready for Production** ✓
