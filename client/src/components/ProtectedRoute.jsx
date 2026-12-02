import { Link, Navigate, useLocation } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { token, user, checking, sessionError } = useAuth();
  const location = useLocation();

  if (checking) {
    return (
      <main className="container">
        <p role="status">Checking your sign-in...</p>
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="container">
        <p role="alert">{sessionError}</p>
        <Link to="/">Back to catalog</Link>
      </main>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
