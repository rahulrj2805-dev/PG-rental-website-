import { useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { authorizedFetch } from "../utils/apiClient";

const BookingPage = () => {
  const { pgId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [form, setForm] = useState({
    checkInDate: "",
    checkInTime: "",
    members: "1",
    durationDays: "30"
  });

  const user = useMemo(() => {
    try {
      const raw = localStorage.getItem("stayspace_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const pg = useMemo(() => {
    const fromState = location.state?.pg;
    if (fromState) return fromState;

    try {
      const list = JSON.parse(localStorage.getItem("stayspace_last_pgs") || "[]");
      return list.find((item) => String(item._id) === String(pgId)) || null;
    } catch {
      return null;
    }
  }, [location.state, pgId]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const getCheckoutPreview = () => {
    if (!form.checkInDate || !form.durationDays) return "";
    const checkIn = new Date(form.checkInDate);
    if (Number.isNaN(checkIn.getTime())) return "";
    const checkout = new Date(checkIn);
    checkout.setDate(checkout.getDate() + Number(form.durationDays || 0));
    return checkout.toLocaleDateString();
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    if (!pg) {
      setIsError(true);
      setMessage("PG details not found. Please go back and try again.");
      return;
    }
    if (pg.isAvailable === false || Number(pg.availableRooms) <= 0) {
      setIsError(true);
      setMessage("This PG is currently unavailable. Please choose another listing.");
      return;
    }

    setSaving(true);
    setMessage("");

    const payload = {
      pgId: pg._id,
      checkInDate: form.checkInDate,
      checkInTime: form.checkInTime,
      members: Number(form.members),
      durationDays: Number(form.durationDays),
      pgMeta: {
        _id: pg._id,
        title: pg.title,
        location: pg.location,
        rent: pg.rent,
        occupancy: pg.occupancy,
        image: pg.image
      }
    };

    try {
      const response = await authorizedFetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || "Booking failed.");
      }

      const booking = await response.json();
      setIsError(false);
      setMessage("Booking submitted. Redirecting to payment...");
      const nextId = booking?._id || bookingId;
      setTimeout(() => navigate(`/pay/${nextId}`), 700);
    } catch (error) {
      if (!user?.token) {
        setIsError(true);
        setMessage(error.message || "Booking failed.");
        return;
      }
      const localKey = `stayspace_bookings_${user._id}`;
      const raw = localStorage.getItem(localKey);
      const existing = raw ? JSON.parse(raw) : [];
      existing.unshift({
        _id: `local-booking-${Date.now()}`,
        pg: payload.pgMeta,
        checkInDate: payload.checkInDate,
        checkOutDate: (() => {
          const start = new Date(payload.checkInDate);
          if (Number.isNaN(start.getTime())) return "";
          start.setDate(start.getDate() + Number(payload.durationDays));
          return start.toISOString();
        })(),
        checkInTime: payload.checkInTime,
        members: payload.members,
        durationDays: payload.durationDays,
        roomNumber: 1,
        bookingCode: `LOCAL-${Date.now()}`,
        status: "pending",
        createdAt: new Date().toISOString()
      });
      const saved = existing[0];
      localStorage.setItem(localKey, JSON.stringify(existing));
      setIsError(false);
      setMessage("Booking saved. Redirecting to payment...");
      setTimeout(() => navigate(`/pay/${saved._id}`), 700);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="booking-page">
      <div className="booking-card">
        <p className="profile-eyebrow">Booking Form</p>
        <h1>{pg?.title || "Confirm your booking"}</h1>
        <p className="booking-sub">{pg?.location || "Selected PG"} | INR {pg?.rent || "-"} / day</p>

        <form className="booking-form" onSubmit={submitBooking}>
          <label htmlFor="checkInDate">Check-in Date</label>
          <input id="checkInDate" name="checkInDate" type="date" value={form.checkInDate} onChange={onChange} required />

          <label htmlFor="checkInTime">Check-in Time</label>
          <input id="checkInTime" name="checkInTime" type="time" value={form.checkInTime} onChange={onChange} />

          <label htmlFor="members">How many members</label>
          <input id="members" name="members" type="number" min="1" value={form.members} onChange={onChange} required />

          <label htmlFor="durationDays">Length of Stay (Days)</label>
          <input
            id="durationDays"
            name="durationDays"
            type="number"
            min="1"
            value={form.durationDays}
            onChange={onChange}
            placeholder="Enter number of days"
            required
          />
          {getCheckoutPreview() && (
            <p className="booking-sub">Estimated Check-out Date: {getCheckoutPreview()}</p>
          )}

          <button type="submit" disabled={saving}>
            {saving ? "Submitting..." : "Submit Booking"}
          </button>
        </form>

        {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

        <div className="profile-actions">
          <Link className="profile-link" to="/">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
};

export default BookingPage;


