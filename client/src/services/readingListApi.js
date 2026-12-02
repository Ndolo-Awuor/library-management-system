import { api } from "../api";

export async function syncGuestReadingList(token, guestBooks, signal) {
  if (typeof token !== "string" || token.trim() === "") {
    throw new Error("A valid session is required to sync the reading list.");
  }

  if (!Array.isArray(guestBooks)) {
    throw new Error("The guest reading list could not be read.");
  }

  const bookIds = guestBooks.map((book) => book?.id);

  const invalidId = bookIds.some(
    (id) => !Number.isInteger(id) || id < 1 || id > 2147483647,
  );

  if (invalidId) {
    throw new Error("The guest reading list contains an invalid book ID.");
  }

  const uniqueIds = [...new Set(bookIds)];
  const batchSize = 200;

  const config = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  };

  for (let start = 0; start < uniqueIds.length; start += batchSize) {
    const batch = uniqueIds.slice(start, start + batchSize);

    await api.post("/reading-list/merge", { bookIds: batch }, config);
  }

  const response = await api.get("/reading-list", config);

  if (!Array.isArray(response.data)) {
    throw new Error("The server did not return a reading list.");
  }

  return response.data;
}

export async function updateAccountReadingList(token, action, signal) {
  if (typeof token !== "string" || token.trim() === "") {
    throw new Error("A valid session is required to update the reading list.");
  }

  const config = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  };

  let response;

  switch (action?.type) {
    case "ADD_BOOK": {
      const bookId = action.payload?.id;

      if (!Number.isInteger(bookId) || bookId < 1 || bookId > 2147483647) {
        throw new Error("Cannot add a book with an invalid ID.");
      }

      response = await api.post(
        "/reading-list/merge",
        { bookIds: [bookId] },
        config,
      );

      break;
    }

    case "REMOVE_BOOK": {
      const bookId = action.payload;

      if (!Number.isInteger(bookId) || bookId < 1 || bookId > 2147483647) {
        throw new Error("Cannot remove a book with an invalid ID.");
      }

      response = await api.delete(`/reading-list/${bookId}`, config);

      break;
    }

    case "CLEAR_LIST":
      response = await api.delete("/reading-list", config);

      break;

    default:
      throw new Error("Unknown reading-list action.");
  }

  if (!Array.isArray(response.data)) {
    throw new Error("The server did not return a reading list.");
  }

  return response.data;
}
