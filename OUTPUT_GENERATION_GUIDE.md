# Output Generation Implementation Guide

## Overview
This document describes the complete output generation system for submission evaluation in the BOOKS project. The system generates formatted evaluation outputs that match the expected format.

## Expected Output Format

### Single Submission Output
```json
{
  "submission_id": "S103",
  "plagiarism_risk": "22%",
  "feedback_summary": "The explanation lacks depth in section 2.",
  "score": 68,
  "status": "evaluated",
  "student_id": "student_001",
  "student_name": "John Doe",
  "assignment_id": "A001",
  "assignment_title": "Research Paper",
  "created_at": "2025-02-19T10:30:00Z",
  "evaluated_at": "2025-02-19T12:15:00Z"
}
```

### Batch Output Format
```json
{
  "assignment_id": "A001",
  "assignment_title": "Research Paper",
  "total_submissions": 5,
  "evaluated_count": 4,
  "outputs": [...list of individual outputs...],
  "generated_at": "2025-02-19T13:00:00Z"
}
```

## Architecture

### Backend Implementation

#### 1. Output Generation Endpoints

**Endpoint: `/api/output/{submission_id}`**
- **Method:** GET
- **Authentication:** Required (Bearer token)
- **Description:** Generates formatted output for a specific submission
- **Response:** Single submission output object

**Endpoint: `/api/output/batch/{assignment_id}`**
- **Method:** GET
- **Authentication:** Required (Bearer token)
- **Description:** Generates batch output for all submissions of an assignment
- **Response:** Batch output object with array of outputs

#### 2. Evaluation Endpoint

**Endpoint: `/api/submissions/{submission_id}/evaluate`**
- **Method:** POST
- **Authentication:** Required (Instructor only)
- **Description:** Evaluates a submission and generates plagiarism score and AI feedback
- **Response:** EvaluationResponse object

### Frontend Implementation

#### 1. Output Generator Page (`/src/pages/OutputGenerator.js`)
- Single submission output generation
- Batch output generation
- JSON display and download
- Copy to clipboard functionality

#### 2. API Integration (`/src/lib/api.js`)
```javascript
export const getEvaluationOutput = (submissionId) => api.get(`/output/${submissionId}`);
export const getBatchEvaluationOutput = (assignmentId) => api.get(`/output/batch/${assignmentId}`);
```

#### 3. Routes
New route added to `App.js`:
```javascript
<Route path="/output" element={<OutputGenerator />} />
```

## Field Definitions

| Field | Type | Description |
|-------|------|-------------|
| `submission_id` | string | Unique identifier for the submission |
| `plagiarism_risk` | string | Plagiarism percentage (e.g., "22%") |
| `feedback_summary` | string | AI-generated feedback on the submission |
| `score` | integer | Numerical score out of 100 |
| `status` | string | Status of submission ("pending" or "evaluated") |
| `student_id` | string | ID of the student who submitted |
| `student_name` | string | Name of the student |
| `assignment_id` | string | ID of the assignment |
| `assignment_title` | string | Title of the assignment |
| `created_at` | string | ISO timestamp when submission was created |
| `evaluated_at` | string | ISO timestamp when submission was evaluated |

## Test Results

All tests passed successfully:

✓ TEST 1: Output Format Validation
- Verified all required fields are present

✓ TEST 2: Output Field Types Validation
- Confirmed all fields have correct data types

✓ TEST 3: Score Range Validation
- Scores are properly validated (0-100 range)

✓ TEST 4: Plagiarism Risk Format Validation
- Plagiarism percentages follow correct format (0-100%)

✓ TEST 5: Batch Output Generation
- Successfully generated batch outputs for multiple submissions

## Usage Examples

### Getting Single Submission Output
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/output/S103
```

### Getting Batch Output
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/output/batch/A001
```

### Evaluation Trigger (Instructor)
```bash
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:8000/api/submissions/S103/evaluate
```

## Features

### 1. Output Generation
- Automatic formatting of evaluation results
- Consistent JSON structure
- ISO timestamp formatting

### 2. Batch Processing
- Generate outputs for multiple submissions
- Summary statistics (total, evaluated count)
- Aggregated data in single response

### 3. Frontend UI
- Input forms for submission/assignment IDs
- Real-time JSON display
- Export to JSON file
- Copy to clipboard functionality

### 4. Authorization
- Students can only view their own submissions
- Instructors can view all submissions in their assignments
- Role-based access control

## Data Flow

1. **Submission Creation**
   - Student submits assignment
   - Submission stored in MongoDB

2. **Evaluation Trigger**
   - Instructor initiates evaluation
   - Backend calculates plagiarism score
   - AI generates feedback
   - Results stored in submission record

3. **Output Generation**
   - Output endpoint retrieves submission data
   - Formats data according to schema
   - Returns JSON to client

4. **Frontend Display**
   - User selects submission/assignment ID
   - Frontend calls output endpoint
   - Results displayed and can be exported

## Sample Output

The test suite generated sample outputs demonstrating:
- Submissions with plagiarism scores from 0% to 80%
- Scores ranging from 18 to 90
- Proper feedback generation
- Batch processing of 5 submissions

## Integration Points

### Existing Integrations
- FastAPI backend for data retrieval
- MongoDB for data persistence
- JWT authentication
- React frontend for UI display

### New Integrations
- Output generation endpoints in backend
- Frontend API methods for output retrieval
- OutputGenerator component for UI
- JSON export functionality

## File Structure

```
backend/
├── server.py (with new output endpoints)

frontend/
├── src/
│   ├── App.js (updated with /output route)
│   ├── pages/
│   │   └── OutputGenerator.js (new component)
│   └── lib/
│       └── api.js (new output API methods)

tests/
├── test_output_generation.py
├── test_output_suite.py
└── test_outputs/
    └── test_report.json
```

## Maintenance

### To Add New Output Fields
1. Update the backend output endpoint to include new field
2. Update the frontend OutputGenerator component to display it
3. Add tests to validate new field

### To Modify Output Format
1. Update the schema in backend response model
2. Update frontend component to match new format
3. Run test suite to validate changes

## Error Handling

- 404: Submission/Assignment not found
- 403: Unauthorized access (students can't view other submissions)
- 400: Invalid input parameters

## Performance Considerations

- Batch outputs limited to 1000 submissions per request
- Output generation is immediate (no additional processing)
- Results are fetched from existing evaluation data
- No additional database queries beyond initial retrieval

## Future Enhancements

1. CSV export format
2. PDF report generation
3. Scheduled batch processing
4. Email delivery of outputs
5. Webhook notifications
6. Advanced filtering and searching
7. Output history tracking
8. Comparison analytics
