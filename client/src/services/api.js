import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

export const getCourses = async (params = {}) => {
  const response = await api.get('/courses', { params });
  return response.data;
};

export const getCourseById = async (id) => {
  const response = await api.get(`/courses/${id}`);
  return response.data;
};

export const createCourse = async (courseData) => {
  const response = await api.post('/courses', courseData);
  return response.data;
};

export const seedDemoCourses = async () => {
  const response = await api.post('/courses/seed');
  return response.data;
};

export const updateCourse = async (id, courseData) => {
  const response = await api.put(`/courses/${id}`, courseData);
  return response.data;
};

export const deleteCourse = async (id) => {
  const response = await api.delete(`/courses/${id}`);
  return response.data;
};

// Study Materials
export const getMaterials = async (params = {}) => {
  const response = await api.get('/materials', { params });
  return response.data;
};

export const createMaterial = async (materialData) => {
  const response = await api.post('/materials', materialData);
  return response.data;
};

export const deleteMaterial = async (id) => {
  const response = await api.delete(`/materials/${id}`);
  return response.data;
};

// Quizzes & Attempts
export const getQuizzes = async (params = {}) => {
  const response = await api.get('/quizzes', { params });
  return response.data;
};

export const getQuizById = async (id, params = {}) => {
  const response = await api.get(`/quizzes/${id}`, { params });
  return response.data;
};

export const createQuiz = async (quizData) => {
  const response = await api.post('/quizzes', quizData);
  return response.data;
};

export const deleteQuiz = async (id) => {
  const response = await api.delete(`/quizzes/${id}`);
  return response.data;
};

export const submitQuiz = async (id, payload) => {
  const response = await api.post(`/quizzes/${id}/submit`, payload);
  return response.data;
};

export const getQuizAttempts = async (params = {}) => {
  const response = await api.get('/quizzes/attempts/all', { params });
  return response.data;
};

// Topic-Wise & Cohort Analytics
export const getTopicAnalytics = async (params = {}) => {
  const response = await api.get('/analytics/topics', { params });
  return response.data;
};

export const getAnalyticsSummary = async (params = {}) => {
  const response = await api.get('/analytics/summary', { params });
  return response.data;
};

export const getInstructorAnalytics = async () => {
  const response = await api.get('/analytics/instructor');
  return response.data;
};

export const recordPracticeAttempt = async (data) => {
  const response = await api.post('/analytics/practice', data);
  return response.data;
};

export default api;

