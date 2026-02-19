import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Separator } from '../components/ui/separator';
import { ScrollArea } from '../components/ui/scroll-area';
import { toast } from 'sonner';
import { useAuth } from '../lib/auth';
import { getAssignments, getSubmissions, createSubmission, getStudentStats } from '../lib/api';
import { 
  BookOpen, GraduationCap, FileText, Upload, Clock, CheckCircle, 
  AlertTriangle, LogOut, BarChart3, Sparkles, Eye
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

export default function StudentDashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [submitForm, setSubmitForm] = useState({ content: '', file: null });

  useEffect(() => {
    if (!user || user.role !== 'student') {
      navigate('/');
      return;
    }
    loadData();
  }, [user, navigate]);

  const loadData = async () => {
    try {
      const [assignmentsRes, submissionsRes, statsRes] = await Promise.all([
        getAssignments(),
        getSubmissions(),
        getStudentStats(),
      ]);
      setAssignments(assignmentsRes.data);
      setSubmissions(submissionsRes.data);
      setStats(statsRes.data);
    } catch (err) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    
    if (!submitForm.content.trim() && !submitForm.file) {
      toast.error('Please provide submission content or upload a PDF');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('assignment_id', selectedAssignment.id);
      formData.append('content', submitForm.content);
      if (submitForm.file) {
        formData.append('file', submitForm.file);
      }
      
      await createSubmission(formData);
      toast.success('Assignment submitted successfully!');
      setSubmitDialogOpen(false);
      setSubmitForm({ content: '', file: null });
      setSelectedAssignment(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to submit assignment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        toast.error('Only PDF files are allowed');
        return;
      }
      setSubmitForm({ ...submitForm, file });
    }
  };

  const getSubmissionForAssignment = (assignmentId) => {
    return submissions.find(s => s.assignment_id === assignmentId);
  };

  const getRiskColor = (score) => {
    if (score <= 20) return 'risk-low';
    if (score <= 50) return 'risk-medium';
    return 'risk-high';
  };

  const getRiskBgColor = (score) => {
    if (score <= 20) return '#22c55e';
    if (score <= 50) return '#f59e0b';
    return '#ef4444';
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-indigo flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-heading font-bold text-lg">AssignAI</span>
              <Badge variant="secondary" className="ml-2">
                <GraduationCap className="w-3 h-3 mr-1" />
                Student
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground hidden sm:block">{user?.name}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="logout-btn">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 animate-fade-in">
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Submissions</p>
                    <p className="text-2xl font-bold" data-testid="total-submissions">{stats.total_submissions}</p>
                  </div>
                  <FileText className="w-8 h-8 text-brand-indigo/20" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Evaluated</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="evaluated-count">{stats.evaluated}</p>
                  </div>
                  <CheckCircle className="w-8 h-8 text-green-600/20" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Pending</p>
                    <p className="text-2xl font-bold text-yellow-600" data-testid="pending-count">{stats.pending}</p>
                  </div>
                  <Clock className="w-8 h-8 text-yellow-600/20" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Avg Score</p>
                    <p className="text-2xl font-bold text-brand-indigo" data-testid="avg-score">{stats.average_score}</p>
                  </div>
                  <BarChart3 className="w-8 h-8 text-brand-indigo/20" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Assignments Section */}
        <div className="mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <h2 className="font-heading text-2xl font-semibold mb-4">Available Assignments</h2>
          
          {assignments.length === 0 ? (
            <Card className="bg-card shadow-sm">
              <CardContent className="py-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">No assignments available yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignments.map((assignment) => {
                const submission = getSubmissionForAssignment(assignment.id);
                return (
                  <Card key={assignment.id} className="bg-card shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <CardTitle className="font-heading text-lg">{assignment.title}</CardTitle>
                        {submission ? (
                          <Badge 
                            variant={submission.status === 'evaluated' ? 'default' : 'secondary'}
                            className={submission.status === 'evaluated' ? 'bg-green-600' : ''}
                          >
                            {submission.status === 'evaluated' ? 'Evaluated' : 'Submitted'}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Not Submitted</Badge>
                        )}
                      </div>
                      <CardDescription className="text-xs">
                        By {assignment.instructor_name}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                        {assignment.description}
                      </p>
                      {assignment.due_date && (
                        <p className="text-xs text-muted-foreground mb-4 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Due: {new Date(assignment.due_date).toLocaleDateString()}
                        </p>
                      )}
                      <div className="flex gap-2">
                        {submission ? (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="flex-1"
                            onClick={() => {
                              setSelectedSubmission(submission);
                              setViewDialogOpen(true);
                            }}
                            data-testid={`view-submission-btn-${assignment.id}`}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View Submission
                          </Button>
                        ) : (
                          <Dialog open={submitDialogOpen && selectedAssignment?.id === assignment.id} onOpenChange={(open) => {
                            setSubmitDialogOpen(open);
                            if (!open) {
                              setSelectedAssignment(null);
                              setSubmitForm({ content: '', file: null });
                            }
                          }}>
                            <DialogTrigger asChild>
                              <Button 
                                size="sm" 
                                className="flex-1 bg-brand-indigo hover:bg-brand-indigo/90"
                                onClick={() => setSelectedAssignment(assignment)}
                                data-testid={`submit-assignment-btn-${assignment.id}`}
                              >
                                <Upload className="w-4 h-4 mr-1" />
                                Submit
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl">
                              <DialogHeader>
                                <DialogTitle className="font-heading">Submit Assignment</DialogTitle>
                                <DialogDescription>
                                  {selectedAssignment?.title}
                                </DialogDescription>
                              </DialogHeader>
                              <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="space-y-2">
                                  <Label>Assignment Description</Label>
                                  <p className="text-sm text-muted-foreground bg-secondary/50 p-3 rounded-lg">
                                    {selectedAssignment?.description}
                                  </p>
                                </div>
                                <Separator />
                                <div className="space-y-2">
                                  <Label htmlFor="content">Your Submission</Label>
                                  <Textarea
                                    id="content"
                                    placeholder="Type or paste your assignment content here..."
                                    value={submitForm.content}
                                    onChange={(e) => setSubmitForm({ ...submitForm, content: e.target.value })}
                                    className="min-h-[200px] font-academic"
                                    data-testid="submission-content-textarea"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="file">Or Upload PDF</Label>
                                  <Input
                                    id="file"
                                    type="file"
                                    accept=".pdf"
                                    onChange={handleFileChange}
                                    className="cursor-pointer"
                                    data-testid="submission-file-input"
                                  />
                                  {submitForm.file && (
                                    <p className="text-sm text-muted-foreground">
                                      Selected: {submitForm.file.name}
                                    </p>
                                  )}
                                </div>
                                <div className="flex gap-2 justify-end">
                                  <Button 
                                    type="button" 
                                    variant="outline" 
                                    onClick={() => setSubmitDialogOpen(false)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button 
                                    type="submit" 
                                    className="bg-brand-indigo hover:bg-brand-indigo/90"
                                    disabled={submitting}
                                    data-testid="confirm-submit-btn"
                                  >
                                    {submitting ? 'Submitting...' : 'Submit Assignment'}
                                  </Button>
                                </div>
                              </form>
                            </DialogContent>
                          </Dialog>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* My Submissions Section */}
        <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <h2 className="font-heading text-2xl font-semibold mb-4">My Submissions</h2>
          
          {submissions.length === 0 ? (
            <Card className="bg-card shadow-sm">
              <CardContent className="py-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">You haven't submitted any assignments yet</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {submissions.map((submission) => (
                <Card key={submission.id} className="bg-card shadow-sm">
                  <CardContent className="py-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{submission.assignment_title}</h3>
                          <Badge 
                            variant={submission.status === 'evaluated' ? 'default' : 'secondary'}
                            className={submission.status === 'evaluated' ? 'bg-green-600' : ''}
                          >
                            {submission.status === 'evaluated' ? 'Evaluated' : 'Pending Review'}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Submitted: {new Date(submission.created_at).toLocaleString()}
                        </p>
                      </div>
                      
                      {submission.status === 'evaluated' && (
                        <div className="flex items-center gap-6">
                          {submission.plagiarism_score !== null && (
                            <div className="text-center">
                              <p className="text-xs text-muted-foreground mb-1">Plagiarism</p>
                              <span className={`text-lg font-bold ${getRiskColor(submission.plagiarism_score)}`}>
                                {submission.plagiarism_score}%
                              </span>
                            </div>
                          )}
                          {submission.score !== null && (
                            <div className="text-center">
                              <p className="text-xs text-muted-foreground mb-1">Score</p>
                              <span className="text-lg font-bold text-brand-indigo">{submission.score}/100</span>
                            </div>
                          )}
                        </div>
                      )}
                      
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setSelectedSubmission(submission);
                          setViewDialogOpen(true);
                        }}
                        data-testid={`view-details-btn-${submission.id}`}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        View Details
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* View Submission Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-heading">Submission Details</DialogTitle>
            <DialogDescription>
              {selectedSubmission?.assignment_title}
            </DialogDescription>
          </DialogHeader>
          {selectedSubmission && (
            <ScrollArea className="max-h-[70vh]">
              <div className="space-y-6 pr-4">
                {/* Status & Scores */}
                <div className="flex flex-wrap gap-4">
                  <Badge 
                    variant={selectedSubmission.status === 'evaluated' ? 'default' : 'secondary'}
                    className={selectedSubmission.status === 'evaluated' ? 'bg-green-600' : ''}
                  >
                    {selectedSubmission.status === 'evaluated' ? 'Evaluated' : 'Pending Review'}
                  </Badge>
                  {selectedSubmission.file_name && (
                    <Badge variant="outline">
                      <FileText className="w-3 h-3 mr-1" />
                      PDF Uploaded
                    </Badge>
                  )}
                </div>

                {/* Evaluation Results */}
                {selectedSubmission.status === 'evaluated' && (
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Plagiarism Score */}
                    {selectedSubmission.plagiarism_score !== null && (
                      <Card className="bg-secondary/30">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Plagiarism Risk</p>
                              <p className={`text-3xl font-bold ${getRiskColor(selectedSubmission.plagiarism_score)}`}>
                                {selectedSubmission.plagiarism_score}%
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {selectedSubmission.plagiarism_score <= 20 ? 'Low Risk' : 
                                 selectedSubmission.plagiarism_score <= 50 ? 'Medium Risk' : 'High Risk'}
                              </p>
                            </div>
                            <div className="w-24 h-24">
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={[
                                      { value: selectedSubmission.plagiarism_score },
                                      { value: 100 - selectedSubmission.plagiarism_score },
                                    ]}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={25}
                                    outerRadius={40}
                                    startAngle={90}
                                    endAngle={-270}
                                    dataKey="value"
                                  >
                                    <Cell fill={getRiskBgColor(selectedSubmission.plagiarism_score)} />
                                    <Cell fill="#e5e7eb" />
                                  </Pie>
                                </PieChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Score */}
                    {selectedSubmission.score !== null && (
                      <Card className="bg-secondary/30">
                        <CardContent className="pt-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Score</p>
                              <p className="text-3xl font-bold text-brand-indigo">
                                {selectedSubmission.score}/100
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {selectedSubmission.score >= 80 ? 'Excellent' :
                                 selectedSubmission.score >= 60 ? 'Good' :
                                 selectedSubmission.score >= 40 ? 'Fair' : 'Needs Improvement'}
                              </p>
                            </div>
                            <BarChart3 className="w-16 h-16 text-brand-indigo/20" />
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}

                {/* AI Feedback */}
                {selectedSubmission.feedback && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-brand-violet" />
                      <h4 className="font-semibold">AI Feedback</h4>
                    </div>
                    <Card className="paper-bg border-0">
                      <CardContent className="pt-4">
                        <p className="text-sm whitespace-pre-wrap font-academic leading-relaxed" data-testid="ai-feedback-content">
                          {selectedSubmission.feedback}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Submission Content */}
                <div>
                  <h4 className="font-semibold mb-2">Your Submission</h4>
                  <Card className="bg-secondary/30">
                    <CardContent className="pt-4">
                      <p className="text-sm whitespace-pre-wrap font-academic leading-relaxed max-h-[200px] overflow-y-auto">
                        {selectedSubmission.content.length > 1000 
                          ? selectedSubmission.content.substring(0, 1000) + '...'
                          : selectedSubmission.content}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* Timestamps */}
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Submitted: {new Date(selectedSubmission.created_at).toLocaleString()}</p>
                  {selectedSubmission.evaluated_at && (
                    <p>Evaluated: {new Date(selectedSubmission.evaluated_at).toLocaleString()}</p>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
