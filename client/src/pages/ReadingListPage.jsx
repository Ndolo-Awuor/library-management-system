import { useState } from "react";
import { Link } from "react-router-dom";

import { useReadingList } from "../context/ReadingListContext";
import { useAuth } from "../context/AuthContext";
import { api } from "../api";

export default function ReadingListPage() {
  const { readingList, dispatch, loading, busy, ready } = useReadingList();
  const { token, user } = useAuth();
  const [requesting, setRequesting] = useState(null);
  const [message, setMessage] = useState("");

  async function requestBook(book) {
    if (requesting !== null) return;
    setRequesting(book.id);
    setMessage("");
    try {
      await api.post("/borrow-requests", { bookId: book.id }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessage(`Request sent for ${book.title}.`);
    } catch (error) {
      setMessage(error.response?.status === 409
        ? "You already have an active request for this book."
        : "Could not send the request. Please try again.");
    } finally {
      setRequesting(null);
    }
  }

  function handleRemoveBook(bookId) {
    dispatch({
      type: "REMOVE_BOOK",
      payload: bookId,
    });
  }

  function handleClearList() {
    dispatch({
      type: "CLEAR_LIST",
    });
  }

  return (
    <main className="container">
      <h1>My Reading List</h1>
      {message && <p role="status">{message}</p>}

      {loading ? (
        <p>Loading your reading list...</p>
      ) : !ready ? (
        <p>Your reading list is currently unavailable. Please check the message above.</p>
      ) : readingList.length === 0 ? (
        <p>
          Your reading list is empty. <Link to="/">Browse the catalog</Link> to
          add a book.
        </p>
      ) : (
        <>
          <ul>
            {readingList.map((book) => (
              <li key={book.id}>
                <h2>
                  <Link to={`/books/${book.id}`}>{book.title}</Link>
                </h2>

                <p>By {book.author}</p>

                {user ? (
                  <button type="button" onClick={() => requestBook(book)} disabled={requesting !== null || busy}>
                    {requesting === book.id ? "Sending..." : "Request to borrow"}
                  </button>
                ) : (
                  <p><Link to="/login">Log in</Link> to request this book.</p>
                )}
                {" "}
                <button
                  type="button"
                  onClick={() => handleRemoveBook(book.id)}
                  aria-label={`Remove ${book.title} from reading list`}
                  disabled={busy}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <button type="button" onClick={handleClearList} disabled={busy}>
            Clear reading list
          </button>
        </>
      )}
    </main>
  );
}
