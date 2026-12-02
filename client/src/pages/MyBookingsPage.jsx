import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/bookings/mine", {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then((response) => setBookings(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load your bookings. Please refresh the page.");
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  return (
    <main className="container">
      <h1>My bookings</h1>
      {error ? <p role="alert">{error}</p> : loading ? <p>Loading bookings...</p> : bookings.length ? (
        <ul>
          {bookings.map((booking) => (
            <li key={booking.id}>
              <h2>{booking.space.name}</h2>
              <p>{booking.date} · {booking.startTime}–{booking.endTime} · {booking.status}</p>
            </li>
          ))}
        </ul>
      ) : <p>You have no bookings yet. <Link to="/booking">Book a space</Link>.</p>}
    </main>
  );
}
