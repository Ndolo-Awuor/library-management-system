import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useReadingList } from "../context/ReadingListContext";

export default function Navbar() {
  const { user, checking, sessionError, logout } = useAuth();
  const { readingList, loading, ready } = useReadingList();

  return (
    <nav className="container" aria-label="Main navigation">
      <Link to="/">Catalog</Link>

      {" | "}

      <Link to="/reading-list">
        Reading list ({loading || !ready ? "..." : readingList.length})
      </Link>

      {" | "}

      <Link to="/booking">Book a space</Link>

      {" | "}

      {user && <><Link to="/my-requests">My requests</Link>{" | "}</>}
      {user && <><Link to="/my-bookings">My bookings</Link>{" | "}</>}
      {user?.role === "LIBRARIAN" && <><Link to="/admin">Librarian dashboard</Link>{" | "}</>}

      {checking ? (
        <span>Checking sign-in...</span>
      ) : sessionError ? (
        <span>Session unavailable</span>
      ) : user ? (
        <>
          <span>Signed in as {user.email}</span>{" "}
          <button type="button" onClick={logout}>
            Log out
          </button>
        </>
      ) : (
        <>
          <Link to="/login">Log in</Link>

          {" | "}

          <Link to="/register">Register</Link>
        </>
      )}

      {sessionError && <p role="alert">{sessionError}</p>}
    </nav>
  );
}
