import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Separator } from '../components/ui/separator';
import { ScrollArea } from '../components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { toast } from 'sonner';
import { useAuth } from '../lib/auth';
import { getAssignments, getSubmissions, createAssignment, evaluateSubmission, getInstructorStats } from '../lib/api';
import { 
  BookOpen, FileText, Plus, Clock, CheckCircle, 
  AlertTriangle, LogOut, BarChart3, Sparkles, Eye, Loader2, Users
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

export default function InstructorDashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [evaluating, setEvaluating] = useState({});
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [selectedAssignmentFilter, setSelectedAssignmentFilter] = useState('all');
  const [createForm, setCreateForm] = useState({ title: '', description: '', due_date: '' });

  useEffect(() => {
    if (!user || user.role !== 'instructor') {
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
        getInstructorStats(),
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

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    if (!createForm.title.trim() || !createForm.description.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    setCreating(true);
    try {
      await createAssignment({
        title: createForm.title,
        description: createForm.description,
        due_date: createForm.due_date || null,
      });
      toast.success('Assignment created successfully!');
      setCreateDialogOpen(false);
      setCreateForm({ title: '', description: '', due_date: '' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create assignment');
    } finally {
      setCreating(false);
    }
  };

  const handleEvaluate = async (submissionId) => {
    setEvaluating({ ...evaluating, [submissionId]: true });
    try {
      const res = await evaluateSubmission(submissionId);
      toast.success(`Evaluation complete! Score: ${res.data.score}`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to evaluate submission');
    } finally {
      setEvaluating({ ...evaluating, [submissionId]: false });
    }
  };

  const getRiskColor = (score) => {
    if (score <= 20) return 'text-green-600';
    if (score <= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getRiskBgColor = (score) => {
    if (score <= 20) return '#22c55e';
    if (score <= 50) return '#f59e0b';
    return '#ef4444';
  };

  const filteredSubmissions = selectedAssignmentFilter === 'all' 
    ? submissions 
    : submissions.filter(s => s.assignment_id === selectedAssignmentFilter);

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
                <BookOpen className="w-3 h-3 mr-1" />
                Instructor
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
                    <p className="text-sm text-muted-foreground">Assignments</p>
                    <p className="text-2xl font-bold" data-testid="total-assignments">{stats.total_assignments}</p>
                  </div>
                  <FileText className="w-8 h-8 text-brand-indigo/20" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Submissions</p>
                    <p className="text-2xl font-bold" data-testid="total-submissions">{stats.total_submissions}</p>
                  </div>
                  <Users className="w-8 h-8 text-brand-indigo/20" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card shadow-sm">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Pending</p>
                    <p className="text-2xl font-bold text-yellow-600" data-testid="pending-reviews">{stats.pending_reviews}</p>
                  </div>
                  <Clock className="w-8 h-8 text-yellow-600/20" />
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
          </div>
        )}

        {/* Assignments Section */}
        <div className="mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-2xl font-semibold">My Assignments</h2>
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-brand-indigo hover:bg-brand-indigo/90" data-testid="create-assignment-btn">
                  <Plus className="w-4 h-4 mr-2" />
                  New Assignment
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle className="font-heading">Create New Assignment</DialogTitle>
                  <DialogDescription>
                    Create a new assignment for your students
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateAssignment} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      placeholder="Assignment title"
                      value={createForm.title}
                      onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                      required
                      data-testid="assignment-title-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description *</Label>
                    <Textarea
                      id="description"
                      placeholder="Describe the assignment requirements, expectations, and evaluation criteria..."
                      value={createForm.description}
                      onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                      className="min-h-[150px]"
                      required
                      data-testid="assignment-description-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="due_date">Due Date (Optional)</Label>
                    <Input
                      id="due_date"
                      type="date"
                      value={createForm.due_date}
                      onChange={(e) => setCreateForm({ ...createForm, due_date: e.target.value })}
                      data-testid="assignment-due-date-input"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      className="bg-brand-indigo hover:bg-brand-indigo/90"
                      disabled={creating}
                      data-testid="confirm-create-btn"
                    >
                      {creating ? 'Creating...' : 'Create Assignment'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {assignments.filter(a => a.instructor_id === user?.id).length === 0 ? (
            <Card className="bg-card shadow-sm">
              <CardContent className="py-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">You haven't created any assignments yet</p>
                <Button 
                  className="mt-4 bg-brand-indigo hover:bg-brand-indigo/90"
                  onClick={() => setCreateDialogOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Assignment
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assignments.filter(a => a.instructor_id === user?.id).map((assignment) => {
                const assignmentSubmissions = submissions.filter(s => s.assignment_id === assignment.id);
                const pendingCount = assignmentSubmissions.filter(s => s.status === 'submitted').length;
                const evaluatedCount = assignmentSubmissions.filter(s => s.status === 'evaluated').length;
                
                return (
                  <Card key={assignment.id} className="bg-card shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <CardTitle className="font-heading text-lg">{assignment.title}</CardTitle>
                      <CardDescription className="text-xs">
                        Created: {new Date(assignment.created_at).toLocaleDateString()}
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
                      <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          <span>{assignmentSubmissions.length} submissions</span>
                        </div>
                        {pendingCount > 0 && (
                          <Badge variant="secondary" className="bg-yellow-100 text-yellow-700">
                            {pendingCount} pending
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Submissions Section */}
        <div className="animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <h2 className="font-heading text-2xl font-semibold">Student Submissions</h2>
            <div className="flex items-center gap-2">
              <Label className="text-sm text-muted-foreground">Filter by:</Label>
              <select
                className="text-sm border rounded-md px-3 py-1.5 bg-background"
                value={selectedAssignmentFilter}
                onChange={(e) => setSelectedAssignmentFilter(e.target.value)}
                data-testid="assignment-filter-select"
              >
                <option value="all">All Assignments</option>
                {assignments.filter(a => a.instructor_id === user?.id).map((a) => (
                  <option key={a.id} value={a.id}>{a.title}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredSubmissions.length === 0 ? (
            <Card className="bg-card shadow-sm">
              <CardContent className="py-12 text-center">
                <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">No submissions yet</p>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card shadow-sm overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Assignment</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">Plagiarism</TableHead>
                    <TableHead className="text-center">Score</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubmissions.map((submission) => (
                    <TableRow key={submission.id}>
                      <TableCell className="font-medium">{submission.student_name}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{submission.assignment_title}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(submission.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={submission.status === 'evaluated' ? 'default' : 'secondary'}
                          className={submission.status === 'evaluated' ? 'bg-green-600' : 'bg-yellow-100 text-yellow-700'}
                        >
                          {submission.status === 'evaluated' ? 'Evaluated' : 'Pending'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {submission.plagiarism_score !== null ? (
                          <span className={`font-semibold ${getRiskColor(submission.plagiarism_score)}`}>
                            {submission.plagiarism_score}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {submission.score !== null ? (
                          <span className="font-semibold">{submission.score}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedSubmission(submission);
                              setViewDialogOpen(true);
                            }}
                            data-testid={`view-submission-btn-${submission.id}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {submission.status !== 'evaluated' && (
                            <Button
                              size="sm"
                              className="bg-brand-indigo hover:bg-brand-indigo/90"
                              onClick={() => handleEvaluate(submission.id)}
                              disabled={evaluating[submission.id]}
                              data-testid={`evaluate-btn-${submission.id}`}
                            >
                              {evaluating[submission.id] ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <Sparkles className="w-4 h-4 mr-1" />
                                  Evaluate
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </main>

      {/* View Submission Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-heading">Submission Details</DialogTitle>
            <DialogDescription>
              {selectedSubmission?.student_name} - {selectedSubmission?.assignment_title}
            </DialogDescription>
          </DialogHeader>
          {selectedSubmission && (
            <ScrollArea className="max-h-[70vh]">
              <div className="space-y-6 pr-4">
                {/* Status & File */}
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
                        <p className="text-sm whitespace-pre-wrap font-academic leading-relaxed">
                          {selectedSubmission.feedback}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Submission Content */}
                <div>
                  <h4 className="font-semibold mb-2">Submission Content</h4>
                  <Card className="bg-secondary/30">
                    <CardContent className="pt-4">
                      <p className="text-sm whitespace-pre-wrap font-academic leading-relaxed max-h-[300px] overflow-y-auto">
                        {selectedSubmission.content}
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

                {/* Evaluate Button */}
                {selectedSubmission.status !== 'evaluated' && (
                  <Button
                    className="w-full bg-brand-indigo hover:bg-brand-indigo/90"
                    onClick={() => {
                      handleEvaluate(selectedSubmission.id);
                      setViewDialogOpen(false);
                    }}
                    disabled={evaluating[selectedSubmission.id]}
                  >
                    {evaluating[selectedSubmission.id] ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Sparkles className="w-4 h-4 mr-2" />
                    )}
                    Evaluate with AI
                  </Button>
                )}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
