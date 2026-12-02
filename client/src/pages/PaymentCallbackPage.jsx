import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

export default function PaymentCallbackPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const reference = params.get("reference");
  const validReference = Boolean(reference && /^[a-zA-Z0-9.=-]+$/.test(reference));
  const [result, setResult] = useState({ loading: true, text: "" });

  useEffect(() => {
    if (!validReference) {
      return undefined;
    }
    const controller = new AbortController();
    api.post(`/payments/verify/${encodeURIComponent(reference)}`, {}, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(() => setResult({ loading: false, text: "Your test payment was verified and the fine is marked paid." }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ loading: false, text: "We could not confirm the test payment. Check My requests for the current status, or refresh to retry verification." });
      });
    return () => controller.abort();
  }, [reference, token, validReference]);

  return (
    <main className="container">
      <h1>Test payment</h1>
      <p role="status">{!validReference ? "Payment reference is missing or invalid." : result.loading ? "Checking your test payment..." : result.text}</p>
      <Link to="/my-requests">Back to my requests</Link>
    </main>
  );
}
