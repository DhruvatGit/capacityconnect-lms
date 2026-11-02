import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/common/Sidebar';
import Navbar from './components/common/Navbar';
import DashboardPage from './pages/learner/DashboardPage';
import CoursesPage from './pages/learner/CoursesPage';
import CourseDetailPage from './pages/learner/CourseDetailPage';
import AnalyticsPage from './pages/learner/AnalyticsPage';
import CreateCourseModal from './components/course/CreateCourseModal';
import { getCourses, seedDemoCourses } from './services/api';

export default function App() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  useEffect(() => {
    fetchCoursesList();
  }, []);

  const fetchCoursesList = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await getCourses();
      if (response && response.success) {
        setCourses(response.data || []);
      } else {
        setError(response?.message || 'Could not load courses');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to connect to backend server on port 5001'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCourseCreated = (newCourse) => {
    // Prepend new course to top of list
    setCourses((prev) => [newCourse, ...prev]);
  };

  const handleSeedDemo = async () => {
    try {
      setIsSeeding(true);
      setError('');
      const res = await seedDemoCourses();
      if (res.success && res.data) {
        setCourses(res.data);
      }
    } catch (err) {
      setError('Failed to seed courses: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-100/70 font-sans text-slate-800 antialiased overflow-hidden">
      {/* Fixed Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <Navbar
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onSeedDemo={handleSeedDemo}
          isSeeding={isSeeding}
        />

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <Routes>
            <Route
              path="/"
              element={
                <DashboardPage
                  courses={courses}
                  loading={loading}
                  error={error}
                  onRetry={fetchCoursesList}
                  onOpenCreateModal={() => setIsCreateModalOpen(true)}
                  onSeedDemo={handleSeedDemo}
                  isSeeding={isSeeding}
                />
              }
            />
            <Route
              path="/courses"
              element={
                <CoursesPage
                  courses={courses}
                  loading={loading}
                  error={error}
                  onRetry={fetchCoursesList}
                  onOpenCreateModal={() => setIsCreateModalOpen(true)}
                  onSeedDemo={handleSeedDemo}
                />
              }
            />
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
          </Routes>
        </main>
      </div>

      {/* Add Course Modal */}
      <CreateCourseModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCourseCreated={handleCourseCreated}
      />
    </div>
  );
}
