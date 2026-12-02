import { AuthProvider, useAuth } from './AuthContext';

export function PortalProvider({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
}

export function usePortal() {
  return useAuth();
}
