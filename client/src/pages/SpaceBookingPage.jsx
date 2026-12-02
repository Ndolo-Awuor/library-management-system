import { useState } from "react";

const spaces = [
  { id: "1", name: "Study Room A (4 seats)" },
  { id: "2", name: "Quiet Desk (1 seat)" },
];

export default function SpaceBookingPage() {
  const [form, setForm] = useState({
    spaceId: "",
    date: "",
    startTime: "",
    endTime: "",
  });

  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));

    setError("");
    setPreview(null);
  }

  function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setPreview(null);

    const selectedSpace = spaces.find((space) => space.id === form.spaceId);

    if (!selectedSpace) {
      setError("Please choose a study space.");
      return;
    }

    if (form.startTime >= form.endTime) {
      setError("The end time must be later than the start time.");
      return;
    }

    setPreview({
      ...form,
      spaceName: selectedSpace.name,
    });
  }

  return (
    <main className="container">
      <h1>Book a study space</h1>

      <p>Preview only: this form does not make or save a reservation yet.</p>

      <form onSubmit={handleSubmit}>
        <label>
          Study space
          <select
            name="spaceId"
            value={form.spaceId}
            onChange={handleChange}
            required
          >
            <option value="">Select a study space</option>

            {spaces.map((space) => (
              <option key={space.id} value={space.id}>
                {space.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Date
          <input
            type="date"
            name="date"
            value={form.date}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          Start time
          <input
            type="time"
            name="startTime"
            value={form.startTime}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          End time
          <input
            type="time"
            name="endTime"
            value={form.endTime}
            onChange={handleChange}
            required
          />
        </label>

        {error && <p role="alert">{error}</p>}

        <button type="submit">Preview booking</button>
      </form>

      {preview && (
        <section role="status">
          <h2>Booking preview</h2>

          <p>Space: {preview.spaceName}</p>
          <p>Date: {preview.date}</p>
          <p>Start time: {preview.startTime}</p>
          <p>End time: {preview.endTime}</p>

          <p>No reservation has been made or saved.</p>
        </section>
      )}
    </main>
  );
}
