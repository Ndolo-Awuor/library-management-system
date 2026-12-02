import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      await login({
        email,
        password,
      });

      setPassword("");

      const from = location.state?.from;
      const destination =
        from?.pathname?.startsWith("/") && !from.pathname.startsWith("//")
          ? from.pathname + (from.search || "")
          : "/";

      navigate(destination, { replace: true });
    } catch (requestError) {
      const status = requestError.response?.status;

      if (status === 401) {
        setError("The email or password is incorrect.");
      } else if (status === 429) {
        setError(
          "Too many login attempts. Please wait a minute and try again.",
        );
      } else if (
        requestError.message ===
        "Your browser could not save the login session."
      ) {
        setError(requestError.message);
      } else {
        setError(
          "Could not log in. Check your details and make sure the backend is running.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <h1>Log in</h1>

      <p>Sign in to your library account.</p>

      <form onSubmit={handleSubmit}>
        <label>
          Email address
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p>
        Don’t have an account? <Link to="/register">Register</Link>
      </p>
    </main>
  );
}
