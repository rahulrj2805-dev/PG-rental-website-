import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { authorizedFetch, getStoredUser } from "../utils/apiClient";

const parseJsonResponse = async (response) => {
  const raw = await response.text();
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

const AdminModerationPage = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [pendingListings, setPendingListings] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [supportTickets, setSupportTickets] = useState([]);

  const loadAdminData = async () => {
    const [pendingRes, bookingsRes, supportRes] = await Promise.all([
      authorizedFetch("/api/pgs/admin/pending"),
      authorizedFetch("/api/bookings"),
      authorizedFetch("/api/support")
    ]);

    if (pendingRes.ok) {
      const data = await parseJsonResponse(pendingRes);
      setPendingListings(Array.isArray(data) ? data : []);
    } else {
      throw new Error("Unable to fetch pending listings.");
    }

    if (bookingsRes.ok) {
      const data = await parseJsonResponse(bookingsRes);
      setBookings(Array.isArray(data) ? data : []);
    } else {
      throw new Error("Unable to fetch booking data.");
    }

    if (supportRes.ok) {
      const data = await parseJsonResponse(supportRes);
      setSupportTickets(Array.isArray(data) ? data : []);
    } else {
      setSupportTickets([]);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const savedUser = getStoredUser();
        setUser(savedUser);
        if (!savedUser?.token) return;
        await loadAdminData();
      } catch (error) {
        setIsError(true);
        setMessage(error.message || "Unable to load admin panel.");
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (!loading && user && user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  const handleApproval = async (id, approvalStatus) => {
    try {
      setIsError(false);
      setMessage("");
      const response = await authorizedFetch(`/api/pgs/admin/${id}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus })
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : {};
      if (!response.ok) {
        throw new Error(data.message || "Approval update failed.");
      }

      setMessage(`Listing ${approvalStatus} successfully.`);
      setPendingListings((prev) => prev.filter((item) => String(item._id) !== String(id)));
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Approval update failed.");
    }
  };

  return (
    <section className="admin-page">
      <div className="admin-card">
        <p className="profile-eyebrow">Admin Panel</p>
        <h1>Listing Moderation</h1>

        {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

        <div className="admin-section">
          <h2>Pending Listings</h2>
          {pendingListings.length === 0 ? (
            <p className="booking-empty">No pending listings.</p>
          ) : (
            pendingListings.map((item) => (
              <article key={item._id} className="admin-item">
                <div>
                  <p>{item.title}</p>
                  <span>{item.city} | {item.location} | INR {item.rent}/day</span>
                </div>
                <div className="admin-actions">
                  <button type="button" className="approve-btn" onClick={() => handleApproval(item._id, "approved")}>
                    Approve
                  </button>
                  <button type="button" className="reject-btn" onClick={() => handleApproval(item._id, "rejected")}>
                    Reject
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        <div className="admin-section">
          <h2>All User Bookings</h2>
          {bookings.length === 0 ? (
            <p className="booking-empty">No bookings yet.</p>
          ) : (
            bookings.slice(0, 20).map((booking) => (
              <article key={booking._id} className="booking-item">
                <p>{booking.pg?.title || "PG Listing"} | {booking.user?.name || "User"}</p>
                <span>{booking.status || "pending"} | Room {booking.roomNumber || "-"}</span>
                <span>
                  {booking.checkInDate ? new Date(booking.checkInDate).toLocaleDateString() : "-"} to{" "}
                  {booking.checkOutDate ? new Date(booking.checkOutDate).toLocaleDateString() : "-"}
                </span>
              </article>
            ))
          )}
        </div>

        <div className="admin-section">
          <h2>Support Tickets</h2>
          {supportTickets.length === 0 ? (
            <p className="booking-empty">No support tickets yet.</p>
          ) : (
            supportTickets.slice(0, 30).map((ticket) => (
              <article key={ticket._id || ticket.ticketId} className="booking-item">
                <p>{ticket.ticketId || "Ticket"} | {ticket.name || "Guest"}</p>
                <span>
                  {ticket.category || "other"} | {ticket.priority || "medium"} | {ticket.status || "open"}
                </span>
                <span>{ticket.mobile || "-"} {ticket.bookingCode ? `| Ref: ${ticket.bookingCode}` : ""}</span>
                <span>{ticket.message || "No message"}</span>
              </article>
            ))
          )}
        </div>

        <div className="profile-actions">
          <Link to="/" className="profile-link">Back to Home</Link>
          <Link to="/profile" className="profile-link">My Profile</Link>
        </div>
      </div>
    </section>
  );
};

export default AdminModerationPage;
