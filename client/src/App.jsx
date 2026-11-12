import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import Sidebar from './components/common/Sidebar';
import Navbar from './components/common/Navbar';
import DashboardPage from './pages/learner/DashboardPage';
import CoursesPage from './pages/learner/CoursesPage';
import CourseDetailPage from './pages/learner/CourseDetailPage';
import AnalyticsPage from './pages/learner/AnalyticsPage';
import CreateCourseModal from './components/course/CreateCourseModal';
import { getCourses, seedDemoCourses, deleteCourse } from './services/api';

export default function App() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [notification, setNotification] = useState(null);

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
        setError(response?.message || 'Could not load courses from backend');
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

  const handleCourseSaved = async (savedCourse, isEditing) => {
    // Refresh course list directly from MongoDB backend to ensure 100% database sync
    await fetchCoursesList();
    // Display concrete success notification
    setNotification({
      type: 'success',
      title: isEditing ? 'Course Updated Successfully' : 'Course Created Successfully',
      message: `"${savedCourse.title}" was ${isEditing ? 'updated in' : 'saved to'} MongoDB Atlas.`,
    });
    setTimeout(() => setNotification(null), 6000);
  };

  const handleOpenCreateModal = () => {
    setEditingCourse(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (course) => {
    setEditingCourse(course);
    setIsCreateModalOpen(true);
  };

  const handleDeleteCourse = async (courseId, courseTitle) => {
    try {
      const res = await deleteCourse(courseId);
      if (res && res.success) {
        await fetchCoursesList();
        setNotification({
          type: 'success',
          title: 'Course Deleted',
          message: `"${courseTitle}" was permanently removed from MongoDB Atlas.`,
        });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      setError('Failed to delete course: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleSeedDemo = async () => {
    try {
      setIsSeeding(true);
      setError('');
      const res = await seedDemoCourses();
      if (res && res.success) {
        // Re-fetch courses from backend
        await fetchCoursesList();
        setNotification({
          type: 'success',
          title: 'Curriculum Refreshed',
          message: 'Sample demonstration courses were synchronized with MongoDB Atlas.',
        });
        setTimeout(() => setNotification(null), 5000);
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
          onOpenCreateModal={handleOpenCreateModal}
          onSeedDemo={handleSeedDemo}
          isSeeding={isSeeding}
        />

        {/* Global Toast / Success Notification */}
        {notification && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl shadow-sm flex items-start justify-between gap-3 text-emerald-800 animate-fadeIn">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-emerald-900">{notification.title}</p>
                <p className="text-xs text-emerald-700 mt-0.5">{notification.message}</p>
              </div>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-emerald-500 hover:text-emerald-700 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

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
                  onOpenCreateModal={handleOpenCreateModal}
                  onSeedDemo={handleSeedDemo}
                  isSeeding={isSeeding}
                  onDeleteCourse={handleDeleteCourse}
                  onEditCourse={handleOpenEditModal}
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
                  onOpenCreateModal={handleOpenCreateModal}
                  onSeedDemo={handleSeedDemo}
                  onDeleteCourse={handleDeleteCourse}
                  onEditCourse={handleOpenEditModal}
                />
              }
            />
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
          </Routes>
        </main>
      </div>

      {/* Add / Edit Course Modal */}
      <CreateCourseModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingCourse(null);
        }}
        onCourseSaved={handleCourseSaved}
        courseToEdit={editingCourse}
      />
    </div>
  );
}
