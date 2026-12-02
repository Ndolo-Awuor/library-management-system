import { createContext, useContext, useEffect, useState } from "react";

import { api } from "../api";

const TOKEN_KEY = "library-access-token";

const AuthContext = createContext(null);

function readSavedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readSavedToken);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(token));
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    if (!token) {
      setUser(null);
      setChecking(false);
      setSessionError("");
      return;
    }

    const controller = new AbortController();

    setChecking(true);
    setSessionError("");

    api
      .get("/auth/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      })
      .then((response) => {
        if (!controller.signal.aborted) {
          setUser(response.data);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }

        setUser(null);

        if (error.response?.status === 401) {
          try {
            localStorage.removeItem(TOKEN_KEY);
          } catch {
            // The app will still clear the current in-memory session.
          }

          setToken(null);
        } else {
          setSessionError(
            "Could not verify your session. Check that the backend is running and refresh the page.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setChecking(false);
        }
      });

    return () => controller.abort();
  }, [token]);

  async function startSession(endpoint, credentials) {
    const response = await api.post(endpoint, credentials);

    const accessToken = response.data?.access_token;

    if (!accessToken) {
      throw new Error("The server did not return an access token.");
    }

    try {
      localStorage.setItem(TOKEN_KEY, accessToken);
    } catch {
      throw new Error("Your browser could not save the login session.");
    }

    setUser(response.data.user);
    setSessionError("");
    setChecking(false);
    setToken(accessToken);
  }

  function login(credentials) {
    return startSession("/auth/login", credentials);
  }

  function register(credentials) {
    return startSession("/auth/register", credentials);
  }

  function logout() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // The app will still clear the current in-memory session.
    }

    setToken(null);
    setUser(null);
    setSessionError("");
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        checking,
        sessionError,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
