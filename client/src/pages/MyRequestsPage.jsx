import { useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function MyRequestsPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/borrow-requests/mine", {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then((response) => setRequests(response.data))
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load your borrow requests.");
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  async function payFine(id) {
    setBusy(true);
    setError("");
    try {
      const response = await api.post(`/payments/borrow-requests/${id}/initialize`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const checkout = new URL(response.data.authorizationUrl);
      if (checkout.protocol !== "https:" || checkout.hostname !== "checkout.paystack.com") {
        throw new Error("Invalid checkout address");
      }
      window.location.assign(checkout.href);
    } catch {
      setError("Could not start the Paystack test payment. Check the test configuration and try again.");
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <h1>My borrow requests</h1>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading requests...</p> : requests.length === 0 ? (
        <p>You have not requested any books yet.</p>
      ) : (
        <ul>
          {requests.map((request) => (
            <li key={request.id}>
              <h2>{request.bookTitle}</h2>
              <p>By {request.bookAuthor} · Status: {request.status}</p>
              {request.dueDate && <p>Due: {new Date(request.dueDate).toLocaleString()}</p>}
              {request.fineAmount > 0 && (
                <>
                  <p>Fine: KES {request.fineAmount} {request.finePaid ? "(paid)" : "(unpaid)"}</p>
                  {!request.finePaid && (
                    <button type="button" disabled={busy} onClick={() => payFine(request.id)}>
                      Pay fine in Paystack test mode
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
