import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://127.0.0.1:8001';
const API_URL = `${BACKEND_URL.replace(/\/$/, '')}/api`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// Auth
export const register = (data) => api.post('/auth/register', data);
export const login = (data) => api.post('/auth/login', data);
export const getMe = () => api.get('/auth/me');

// Assignments
export const getAssignments = () => api.get('/assignments');
export const getAssignment = (id) => api.get(`/assignments/${id}`);
export const createAssignment = (data) => api.post('/assignments', data);

// Submissions
export const getSubmissions = (assignmentId) => 
  api.get('/submissions', { params: assignmentId ? { assignment_id: assignmentId } : {} });
export const getSubmission = (id) => api.get(`/submissions/${id}`);
export const createSubmission = (formData) => 
  api.post('/submissions', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const evaluateSubmission = (id) => api.post(`/submissions/${id}/evaluate`);

// Output Generation
export const getEvaluationOutput = (submissionId) => api.get(`/output/${submissionId}`);
export const getBatchEvaluationOutput = (assignmentId) => api.get(`/output/batch/${assignmentId}`);

// Stats
export const getInstructorStats = () => api.get('/stats/instructor');
export const getStudentStats = () => api.get('/stats/student');

export default api;
