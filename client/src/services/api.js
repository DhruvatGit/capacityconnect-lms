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

// ==========================================
// Topic-Wise Learning Analytics APIs
// ==========================================

export const getTopicAnalytics = async (params = {}) => {
  const response = await api.get('/analytics/topics', { params });
  return response.data;
};

export const getAnalyticsSummary = async (params = {}) => {
  const response = await api.get('/analytics/summary', { params });
  return response.data;
};

export const recordTopicProgress = async (data) => {
  const response = await api.post('/analytics/progress', data);
  return response.data;
};

export const recordPracticeAttempt = async (data) => {
  const response = await api.post('/analytics/practice', data);
  return response.data;
};

export const seedDemoAnalytics = async () => {
  const response = await api.post('/analytics/seed');
  return response.data;
};

export const getLearnerAnalytics = async () => {
  const response = await api.get('/analytics/learner');
  return response.data;
};

export default api;

