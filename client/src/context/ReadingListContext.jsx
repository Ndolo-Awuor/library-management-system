import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import { useAuth } from "./AuthContext";
import {
  syncGuestReadingList,
  updateAccountReadingList,
} from "../services/readingListApi";

const STORAGE_KEY = "library-reading-list-guest";
const ReadingListContext = createContext(null);

function readingListReducer(state, action) {
  switch (action.type) {
    case "ADD_BOOK": {
      const book = action.payload;
      if (!book || !Number.isInteger(book.id) ||
          state.some((savedBook) => savedBook.id === book.id)) {
        return state;
      }
      return [...state, book];
    }
    case "REMOVE_BOOK":
      return state.filter((book) => book.id !== action.payload);
    case "CLEAR_LIST":
      return [];
    case "REPLACE_LIST":
      return Array.isArray(action.payload) ? action.payload : state;
    default:
      return state;
  }
}

// Keep the original value until the server has confirmed the merge.
function readGuestList() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return { raw, books: [] };

  const books = JSON.parse(raw);
  if (!Array.isArray(books) ||
      books.some((book) => !book || !Number.isInteger(book.id))) {
    throw new Error("The guest reading list could not be read.");
  }
  return { raw, books };
}

function initialGuestState(mode) {
  if (mode !== "guest") return { books: [], error: "" };
  try {
    return { books: readGuestList().books, error: "" };
  } catch {
    return {
      books: [],
      error: "Could not read the guest reading list. Check browser storage and refresh; your saved data has not been deleted.",
    };
  }
}

function ReadingListSession({ children, mode, token, checking }) {
  const [initial] = useState(() => initialGuestState(mode));
  const [readingList, reduce] = useReducer(readingListReducer, initial.books);
  const currentList = useRef(initial.books);
  const [ready, setReady] = useState(mode === "guest" && !initial.error);
  const [loading, setLoading] = useState(mode !== "guest");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(initial.error);
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);
  const lifecycle = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (mode !== "account") return undefined;

    const controller = new AbortController();
    setReady(false);
    setLoading(true);
    setError("");

    async function loadAccountList() {
      try {
        const guest = readGuestList();
        const books = await syncGuestReadingList(token, guest.books, controller.signal);
        if (controller.signal.aborted) return;

        // Do not erase guest changes made in another tab while syncing.
        if (localStorage.getItem(STORAGE_KEY) !== guest.raw) {
          throw new Error("The guest list changed while syncing.");
        }
        if (guest.raw !== null) localStorage.removeItem(STORAGE_KEY);

        currentList.current = books;
        reduce({ type: "REPLACE_LIST", payload: books });
        setReady(true);
      } catch {
        if (!controller.signal.aborted) {
          setError("Could not sync the reading list. Your guest list has not been deleted. Check the connection and try again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAccountList();
    return () => controller.abort();
  }, [mode, token, attempt]);

  async function dispatch(action) {
    if (!ready || inFlight.current) return;

    if (mode === "guest") {
      const next = readingListReducer(currentList.current, action);
      try {
        // Persist before updating the display, including if login follows quickly.
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        currentList.current = next;
        reduce({ type: "REPLACE_LIST", payload: next });
        setError("");
      } catch {
        setError("Could not save the guest reading list. Check browser storage and try again.");
      }
      return;
    }

    if (mode !== "account") return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    const controller = lifecycle.current;
    try {
      const books = await updateAccountReadingList(token, action, controller.signal);
      if (controller.signal.aborted) return;
      currentList.current = books;
      reduce({ type: "REPLACE_LIST", payload: books });
    } catch {
      if (!controller.signal.aborted) {
        // A failed response may still have changed the server; reload before
        // accepting another operation instead of assuming its outcome.
        setReady(false);
        setError("Could not confirm the reading-list update. Check the connection and reload the list.");
      }
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  const busy = saving || !ready;

  return (
    <ReadingListContext.Provider value={{ readingList, dispatch, loading: mode === "checking" ? checking : loading, busy, ready }}>
      {error && (
        <div className="container" role="alert">
          <p>{error}</p>
          {mode === "account" && !ready && (
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>
              Retry reading list
            </button>
          )}
        </div>
      )}
      {children}
    </ReadingListContext.Provider>
  );
}

export function ReadingListProvider({ children }) {
  const { token, user, checking, sessionError } = useAuth();
  let mode = "guest";
  if (token) {
    mode = !checking && user && !sessionError ? "account" : "checking";
  }

  // A new session gets its own state, so another account's list is never shown.
  const sessionKey = mode === "account" ? `account:${token}` : mode;

  return (
    <ReadingListSession key={sessionKey} mode={mode} token={token} checking={checking}>
      {children}
    </ReadingListSession>
  );
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) {
    throw new Error("useReadingList must be used inside ReadingListProvider");
  }
  return context;
}
