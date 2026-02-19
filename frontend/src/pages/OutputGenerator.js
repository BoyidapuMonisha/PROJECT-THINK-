import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { toast } from 'sonner';
import { getEvaluationOutput, getBatchEvaluationOutput } from '../lib/api';
import { Download, Copy, CheckCircle2 } from 'lucide-react';

export default function EvaluationOutput() {
  const [submissionId, setSubmissionId] = useState('');
  const [assignmentId, setAssignmentId] = useState('');
  const [outputData, setOutputData] = useState(null);
  const [batchData, setBatchData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('single'); // 'single' or 'batch'
  const [copiedId, setCopiedId] = useState(null);

  // Fetch single submission output
  const handleFetchSubmissionOutput = async (e) => {
    e.preventDefault();
    if (!submissionId.trim()) {
      toast.error('Please enter a submission ID');
      return;
    }

    setLoading(true);
    try {
      const res = await getEvaluationOutput(submissionId);
      setOutputData(res.data);
      setViewMode('single');
      toast.success('Output generated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to fetch output');
      setOutputData(null);
    } finally {
      setLoading(false);
    }
  };

  // Fetch batch output for assignment
  const handleFetchBatchOutput = async (e) => {
    e.preventDefault();
    if (!assignmentId.trim()) {
      toast.error('Please enter an assignment ID');
      return;
    }

    setLoading(true);
    try {
      const res = await getBatchEvaluationOutput(assignmentId);
      setBatchData(res.data);
      setViewMode('batch');
      toast.success('Batch output generated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to fetch batch output');
      setBatchData(null);
    } finally {
      setLoading(false);
    }
  };

  // Copy to clipboard
  const handleCopyOutput = (data) => {
    const jsonStr = JSON.stringify(data, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopiedId(data.submission_id || data.assignment_id);
    setTimeout(() => setCopiedId(null), 2000);
    toast.success('Output copied to clipboard');
  };

  // Download as JSON
  const handleDownloadOutput = (data, filename) => {
    const jsonStr = JSON.stringify(data, null, 2);
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/json;charset=utf-8,' + encodeURIComponent(jsonStr));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success('Output downloaded successfully');
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Evaluation Output Generator</h1>
        <p className="text-muted-foreground">Generate and manage submission evaluation outputs</p>
      </div>

      {/* Input Forms */}
      <div className="grid md:grid-cols-2 gap-6 mb-8">
        {/* Single Submission Output */}
        <Card>
          <CardHeader>
            <CardTitle>Single Submission Output</CardTitle>
            <CardDescription>Generate output for a specific submission</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFetchSubmissionOutput} className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Submission ID</label>
                <input
                  type="text"
                  placeholder="e.g., S103"
                  value={submissionId}
                  onChange={(e) => setSubmissionId(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md text-sm"
                />
              </div>
              <Button className="w-full" disabled={loading}>
                {loading ? 'Generating...' : 'Generate Output'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Batch Output */}
        <Card>
          <CardHeader>
            <CardTitle>Batch Submissions Output</CardTitle>
            <CardDescription>Generate output for all submissions of an assignment</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFetchBatchOutput} className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Assignment ID</label>
                <input
                  type="text"
                  placeholder="e.g., A001"
                  value={assignmentId}
                  onChange={(e) => setAssignmentId(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md text-sm"
                />
              </div>
              <Button className="w-full" disabled={loading}>
                {loading ? 'Generating...' : 'Generate Batch Output'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Output Display */}
      {viewMode === 'single' && outputData && (
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Submission Output</CardTitle>
                <CardDescription>Submission {outputData.submission_id}</CardDescription>
              </div>
              <Badge className={outputData.status === 'evaluated' ? 'bg-green-600' : 'bg-yellow-600'}>
                {outputData.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Output JSON Display */}
            <div className="bg-slate-50 p-4 rounded-lg overflow-auto max-h-80">
              <pre className="text-sm font-mono whitespace-pre-wrap break-words">
                {JSON.stringify(outputData, null, 2)}
              </pre>
            </div>

            {/* Output Fields */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Submission ID</p>
                <p className="font-semibold">{outputData.submission_id}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Plagiarism Risk</p>
                <p className={`font-semibold ${parseInt(outputData.plagiarism_risk) > 50 ? 'text-red-600' : 'text-green-600'}`}>
                  {outputData.plagiarism_risk}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Score</p>
                <p className="font-semibold text-blue-600">{outputData.score}/100</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge className="capitalize">{outputData.status}</Badge>
              </div>
            </div>

            {/* Feedback */}
            <div>
              <p className="text-sm text-muted-foreground mb-2">Feedback Summary</p>
              <p className="p-3 bg-secondary/30 rounded-lg text-sm">{outputData.feedback_summary}</p>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => handleCopyOutput(outputData)}
                className="flex-1"
              >
                {copiedId === outputData.submission_id ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy JSON
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => handleDownloadOutput(outputData, `output_${outputData.submission_id}.json`)}
                className="flex-1"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batch Output Display */}
      {viewMode === 'batch' && batchData && (
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Batch Output</CardTitle>
                <CardDescription>Assignment {batchData.assignment_id}</CardDescription>
              </div>
              <Badge variant="outline">
                {batchData.evaluated_count}/{batchData.total_submissions} Evaluated
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-muted-foreground">Total Submissions</p>
                <p className="text-2xl font-bold text-blue-600">{batchData.total_submissions}</p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-muted-foreground">Evaluated</p>
                <p className="text-2xl font-bold text-green-600">{batchData.evaluated_count}</p>
              </div>
              <div className="bg-amber-50 p-4 rounded-lg">
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold text-amber-600">{batchData.total_submissions - batchData.evaluated_count}</p>
              </div>
            </div>

            {/* Individual Outputs */}
            <div className="space-y-3">
              <h3 className="font-semibold">Submissions</h3>
              {batchData.outputs.map((output) => (
                <div key={output.submission_id} className="border rounded-lg p-3 hover:bg-secondary/30">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium">{output.submission_id}</div>
                    <div className="flex gap-2">
                      <Badge className={output.status === 'evaluated' ? 'bg-green-600' : 'bg-yellow-600'}>
                        {output.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Score: </span>
                      <span className="font-semibold text-blue-600">{output.score}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Plagiarism: </span>
                      <span className={`font-semibold ${parseInt(output.plagiarism_risk) > 50 ? 'text-red-600' : 'text-green-600'}`}>
                        {output.plagiarism_risk}
                      </span>
                    </div>
                    <div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCopyOutput(output)}
                      >
                        {copiedId === output.submission_id ? '✓ Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Batch Download */}
            <Button
              onClick={() => handleDownloadOutput(batchData, `batch_output_${batchData.assignment_id}.json`)}
              variant="outline"
              className="w-full"
            >
              <Download className="w-4 h-4 mr-2" />
              Download All Outputs
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Example Output */}
      <Card>
        <CardHeader>
          <CardTitle>Example Output Format</CardTitle>
          <CardDescription>Expected format for submission evaluation outputs</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-slate-50 p-4 rounded-lg overflow-auto">
            <pre className="text-sm font-mono text-slate-700">
{`{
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
}`}
            </pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
