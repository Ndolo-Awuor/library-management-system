import { Link } from "react-router-dom";

import { useReadingList } from "../context/ReadingListContext";

export default function ReadingListPage() {
  const { readingList, dispatch, loading, busy, ready } = useReadingList();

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
