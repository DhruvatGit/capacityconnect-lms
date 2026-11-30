import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const PortalContext = createContext(null);

const STORAGE_KEY = 'capacityconnect_portal_role';

const DEMO_USERS = {
  learner: {
    id: 'demo-learner-1',
    name: 'Dhruv Prakash',
    initials: 'DP',
    role: 'learner',
    subtitle: 'Learner Portal',
    organization: 'Apex Institute of Tech',
  },
  instructor: {
    id: 'demo-instructor-1',
    name: 'Dr. Sarah Mitchell',
    initials: 'SM',
    role: 'instructor',
    subtitle: 'Trainer / Instructor Studio',
    organization: 'Apex Institute of Tech',
  },
};

export function PortalProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const getInitialRole = () => {
    if (location.pathname.startsWith('/instructor')) return 'instructor';
    if (location.pathname.startsWith('/learner')) return 'learner';
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'instructor' ? 'instructor' : 'learner';
  };

  const [role, setRole] = useState(getInitialRole);

  // Sync role if user navigates directly via URL prefix
  useEffect(() => {
    if (location.pathname.startsWith('/instructor') && role !== 'instructor') {
      setRole('instructor');
      localStorage.setItem(STORAGE_KEY, 'instructor');
    } else if (location.pathname.startsWith('/learner') && role !== 'learner') {
      setRole('learner');
      localStorage.setItem(STORAGE_KEY, 'learner');
    }
  }, [location.pathname]);

  const switchRole = (nextRole) => {
    const normalized = nextRole === 'instructor' ? 'instructor' : 'learner';
    setRole(normalized);
    localStorage.setItem(STORAGE_KEY, normalized);
    navigate(normalized === 'instructor' ? '/instructor/dashboard' : '/learner/dashboard');
  };

  const currentUser = DEMO_USERS[role] || DEMO_USERS.learner;

  return (
    <PortalContext.Provider
      value={{
        role,
        isInstructor: role === 'instructor',
        isLearner: role === 'learner',
        currentUser,
        switchRole,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used within a PortalProvider');
  }
  return ctx;
}
