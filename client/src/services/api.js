import axios from 'axios';

export const AUTH_TOKEN_KEY = 'cc_auth_token';

export const getStoredToken = () => {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  } catch {
    // ignore storage errors
  }
};

export const clearStoredToken = () => {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem('capacityconnect_portal_role');
  } catch {
    // ignore storage errors
  }
};

const rawApiBase = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

const resolvedApiBaseUrl = rawApiBase
  ? rawApiBase.endsWith('/api')
    ? rawApiBase
    : `${rawApiBase}/api`
  : '/api';

const api = axios.create({
  baseURL: resolvedApiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach stored JWT to outgoing requests
api.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired or invalid tokens globally without intercepting credential errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isCredentialCheck =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/change-password');

    if (status === 401 && !isCredentialCheck) {
      const hadToken = Boolean(getStoredToken());
      clearStoredToken();
      if (hadToken && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('cc:auth-expired', {
            detail: {
              message:
                error.response?.data?.message ||
                'Your session has expired or is invalid. Please sign in again.',
            },
          })
        );
      }
    }

    return Promise.reject(error);
  }
);

// Authentication
export const loginUser = async ({ email, password }) => {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const changePassword = async ({ currentPassword, newPassword }) => {
  const response = await api.post('/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return response.data;
};

// Admin User Management
export const getUsers = async (params = {}) => {
  const response = await api.get('/users', { params });
  return response.data;
};

export const createUserAccount = async (userData) => {
  const response = await api.post('/users', userData);
  return response.data;
};

export const updateUserAccount = async (id, userData) => {
  const response = await api.put(`/users/${id}`, userData);
  return response.data;
};

export const deleteUserAccount = async (id) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};

// Enrollments & Lesson Progress
export const getEnrollments = async (params = {}) => {
  const response = await api.get('/enrollments', { params });
  return response.data;
};

export const enrollLearner = async ({ courseId, learnerId }) => {
  const response = await api.post('/enrollments', { courseId, learnerId });
  return response.data;
};

export const removeEnrollment = async (enrollmentId) => {
  const response = await api.delete(`/enrollments/${enrollmentId}`);
  return response.data;
};

export const toggleLessonCompletion = async (courseId, lessonId) => {
  const response = await api.post(`/enrollments/${courseId}/lessons/${lessonId}/toggle`);
  return response.data;
};

// Courses
export const getCourses = async (params = {}) => {
  const response = await api.get('/courses', { params });
  return response.data;
};

export const getMyCourses = async (params = {}) => {
  const response = await api.get('/courses/my-courses', { params });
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

export const updateCourse = async (id, courseData) => {
  const response = await api.put(`/courses/${id}`, courseData);
  return response.data;
};

export const assignCourseInstructor = async (courseId, instructorId) => {
  const response = await api.post(`/courses/${courseId}/assign-instructor`, { instructorId });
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

export const createMaterialUploadUrl = async (payload) => {
  const response = await api.post('/materials/upload-url', payload);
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

export const downloadMaterialFile = async (materialId, fileName = 'study-material') => {
  const response = await api.get(`/materials/${materialId}/download`, {
    responseType: 'blob',
  });
  const blobUrl = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
};

// Quizzes, Attempts & AI Draft Generation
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

export const updateQuiz = async (id, quizData) => {
  const response = await api.put(`/quizzes/${id}`, quizData);
  return response.data;
};

export const deleteQuiz = async (id) => {
  const response = await api.delete(`/quizzes/${id}`);
  return response.data;
};

export const submitQuiz = async (id, payload) => {
  const response = await api.post(`/quizzes/${id}/attempt`, payload);
  return response.data;
};

export const getQuizAttempts = async (params = {}) => {
  const response = await api.get('/quizzes/attempts/all', { params });
  return response.data;
};

export const getAiQuizStatus = async () => {
  const response = await api.get('/quizzes/ai-status');
  return response.data;
};

export const generateAiQuizDraft = async (payload) => {
  const response = await api.post('/quizzes/ai-generate', payload);
  return response.data;
};

// Topic-Wise, Cohort & Organization Analytics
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

export const getAdminAnalytics = async () => {
  const response = await api.get('/analytics/admin');
  return response.data;
};

export default api;
