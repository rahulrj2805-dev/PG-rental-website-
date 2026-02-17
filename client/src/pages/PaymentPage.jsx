import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { authorizedFetch, getStoredUser } from "../utils/apiClient";

const PaymentPage = () => {
  const navigate = useNavigate();
  const { bookingId } = useParams();
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [intent, setIntent] = useState(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const user = useMemo(() => getStoredUser(), []);

  useEffect(() => {
    const loadIntent = async () => {
      try {
        const response = await authorizedFetch("/api/payments/create-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId })
        });
        const raw = await response.text();
        const data = raw ? JSON.parse(raw) : {};
        if (!response.ok) {
          throw new Error(data.message || "Unable to initialize payment.");
        }
        setIntent(data);
      } catch (error) {
        setIsError(true);
        setMessage(error.message || "Unable to initialize payment.");
      } finally {
        setLoading(false);
      }
    };

    loadIntent();
  }, [bookingId]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handlePayNow = async () => {
    try {
      setProcessing(true);
      setMessage("");
      setIsError(false);

      const fakeTransactionId = `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const response = await authorizedFetch("/api/payments/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          paymentTransactionId: fakeTransactionId
        })
      });
      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};
      if (!response.ok) {
        throw new Error(data.message || "Payment confirmation failed.");
      }
      setMessage("Payment successful. Booking confirmed.");
      setTimeout(() => navigate("/profile"), 900);
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Payment failed.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="payment-page">
      <div className="payment-card">
        <p className="profile-eyebrow">Secure Payment</p>
        <h1>Complete Your Booking Payment</h1>

        {loading ? (
          <p className="booking-empty">Preparing payment...</p>
        ) : (
          <>
            <div className="payment-summary">
              <div>
                <span>Booking ID</span>
                <p>{intent?.bookingId || bookingId}</p>
              </div>
              <div>
                <span>Amount</span>
                <p>
                  {intent?.currency || "INR"} {intent?.amount || 0}
                </p>
              </div>
              <div>
                <span>Provider</span>
                <p>{intent?.paymentProvider || "manual"}</p>
              </div>
              <div>
                <span>Payment Status</span>
                <p>{intent?.paymentStatus || "pending"}</p>
              </div>
            </div>

            <button type="button" className="pay-btn" onClick={handlePayNow} disabled={processing}>
              {processing ? "Processing..." : "Pay Now"}
            </button>
          </>
        )}

        {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

        <div className="profile-actions">
          <Link className="profile-link" to="/profile">
            Back to Profile
          </Link>
          <Link className="profile-link" to="/">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
};

export default PaymentPage;
