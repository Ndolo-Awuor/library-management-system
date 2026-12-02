import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

const nextActions = {
  REQUESTED: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["BORROWED", "CANCELLED"],
  BORROWED: ["RETURNED", "OVERDUE"],
  OVERDUE: ["RETURNED"],
};

export default function AdminPage() {
  const { token, user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load(signal) {
    const config = { headers: { Authorization: `Bearer ${token}` }, signal };
    const [requestResponse, bookingResponse] = await Promise.all([
      api.get("/admin/borrow-requests", config),
      api.get("/admin/bookings", config),
    ]);
    return [requestResponse.data, bookingResponse.data];
  }

  useEffect(() => {
    if (user.role !== "LIBRARIAN") {
      return undefined;
    }
    const controller = new AbortController();
    load(controller.signal)
      .then(([requestData, bookingData]) => {
        if (!controller.signal.aborted) {
          setRequests(requestData);
          setBookings(bookingData);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load the librarian dashboard.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // A changed token represents a different session; it reloads the dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user.role]);

  async function update(path, body) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.patch(path, body, { headers: { Authorization: `Bearer ${token}` } });
      const [requestData, bookingData] = await load();
      setRequests(requestData);
      setBookings(bookingData);
    } catch (requestError) {
      setError(requestError.response?.status === 409
        ? "The change conflicts with the current record or no copy is available. Refresh and try again."
        : "Could not update the record. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (user.role !== "LIBRARIAN") {
    return <main className="container"><h1>Librarian dashboard</h1><p>Only librarians can view this page.</p></main>;
  }

  return (
    <main className="container">
      <h1>Librarian dashboard</h1>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading records...</p> : (
        <>
          <h2>Borrow requests</h2>
          {requests.length === 0 ? <p>No borrow requests yet.</p> : (
            <ul>
              {requests.map((request) => (
                <li key={request.id}>
                  <strong>{request.bookTitle}</strong> — {request.user.email}
                  <p>Status: {request.status} · Fine: KES {request.fineAmount}{request.finePaid ? " (paid)" : ""}</p>
                  {request.dueDate && <p>Due: {new Date(request.dueDate).toLocaleString()}</p>}
                  {(nextActions[request.status] || []).map((status) => (
                    <button key={status} type="button" disabled={busy} onClick={() => update(`/admin/borrow-requests/${request.id}`, { status })}>
                      {status.toLowerCase()}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
          )}
          <h2>Space bookings</h2>
          {bookings.length === 0 ? <p>No bookings yet.</p> : (
            <ul>
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <strong>{booking.space.name}</strong> — {booking.user.email}
                  <p>{booking.date} · {booking.startTime}–{booking.endTime} · {booking.status}</p>
                  {booking.status === "CONFIRMED" && (
                    <button type="button" disabled={busy} onClick={() => update(`/admin/bookings/${booking.id}/cancel`)}>
                      Cancel booking
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
