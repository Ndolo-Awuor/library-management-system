import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function SpaceBookingPage() {
  const { token } = useAuth();
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ spaceId: "", date: "", startTime: "", endTime: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/spaces", { signal: controller.signal })
      .then((response) => setSpaces(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load spaces. Please refresh the page.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    // Read the submitted controls as well as keeping controlled state; this
    // includes values supplied by browser date/time pickers or autofill.
    const submitted = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setMessage("");
    if (!submitted.spaceId || !submitted.date || !submitted.startTime || !submitted.endTime || submitted.startTime >= submitted.endTime) {
      setError("Choose a space and date, and make sure the end time is later than the start time.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/bookings", { ...submitted, spaceId: Number(submitted.spaceId) }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessage("Your booking has been saved.");
      setForm({ spaceId: "", date: "", startTime: "", endTime: "" });
    } catch (requestError) {
      setError(requestError.response?.status === 409
        ? "This space is already booked for part of that time. Please choose another time."
        : "Could not save your booking. Check your details and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="container">
      <h1>Book a study space</h1>
      <p>Choose a space, date, and time. We check for conflicts before saving.</p>
      {loading ? <p>Loading spaces...</p> : (
        <form onSubmit={handleSubmit}>
          <label>Study space
            <select name="spaceId" value={form.spaceId} onChange={handleChange} required>
              <option value="">Select a study space</option>
              {spaces.map((space) => <option key={space.id} value={space.id}>{space.name} ({space.capacity} {space.capacity === 1 ? "seat" : "seats"})</option>)}
            </select>
          </label>
          {!spaces.length && !error && <p>No spaces are available yet.</p>}
          <label>Date<input type="date" name="date" value={form.date} onChange={handleChange} required /></label>
          <label>Start time<input type="time" name="startTime" value={form.startTime} onChange={handleChange} required /></label>
          <label>End time<input type="time" name="endTime" value={form.endTime} onChange={handleChange} required /></label>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <button type="submit" disabled={saving || spaces.length === 0}>{saving ? "Saving..." : "Book space"}</button>
        </form>
      )}
    </main>
  );
}
