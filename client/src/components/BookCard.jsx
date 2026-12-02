import { Link } from "react-router-dom";

import { useReadingList } from "../context/ReadingListContext";

export default function BookCard({ book }) {
  const { readingList, dispatch, loading, busy } = useReadingList();

  const alreadyAdded = readingList.some(
    (savedBook) => savedBook.id === book.id,
  );

  function handleAddBook() {
    dispatch({
      type: "ADD_BOOK",
      payload: book,
    });
  }

  return (
    <article className="book-card">
      <h2>
        <Link to={`/books/${book.id}`}>{book.title}</Link>
      </h2>

      <p>By {book.author}</p>

      <p>Genre: {book.genre?.name || "Uncategorised"}</p>

      <p>Available copies: {book.availableCopies}</p>

      <button
        type="button"
        onClick={handleAddBook}
        disabled={alreadyAdded || loading || busy}
      >
        {alreadyAdded ? "Added to reading list" : "Add to reading list"}
      </button>
    </article>
  );
}
