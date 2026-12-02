import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      await register({
        email,
        password,
      });

      setPassword("");
      navigate("/");
    } catch (requestError) {
      const status = requestError.response?.status;
      const message = requestError.response?.data?.message;

      if (status === 409) {
        setError("An account with this email already exists.");
      } else if (status === 400) {
        setError(
          Array.isArray(message)
            ? message.join(" ")
            : message || "Please check the information you entered.",
        );
      } else if (
        requestError.message ===
        "Your browser could not save the login session."
      ) {
        setError(requestError.message);
      } else {
        setError(
          "Could not create the account. Check that the backend is running and try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <h1>Create an account</h1>

      <p>Register to use the library as a patron.</p>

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
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={12}
            required
          />
        </label>

        <p>
          Use at least 12 characters. The password must be no more than 72
          bytes.
        </p>

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p>
        <Link to="/">Back to catalog</Link>
      </p>
    </main>
  );
}
