import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { authorizedFetch, getStoredUser, logoutCurrentUser } from "../utils/apiClient";

const ProfilePage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [ownerBookings, setOwnerBookings] = useState([]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const savedUser = getStoredUser();
        if (!savedUser) {
          setLoading(false);
          return;
        }
        setUser(savedUser);

        const response = await authorizedFetch("/api/auth/me");

        if (response.ok) {
          const data = await response.json();
          const updated = { ...savedUser, ...data };
          localStorage.setItem("stayspace_user", JSON.stringify(updated));
          setUser(updated);
        }

        const bookingResponse = await authorizedFetch("/api/bookings/my");
        if (bookingResponse.ok) {
          const bookingData = await bookingResponse.json();
          setBookings(bookingData);
        } else {
          const localKey = `stayspace_bookings_${savedUser._id}`;
          const localBookings = JSON.parse(localStorage.getItem(localKey) || "[]");
          setBookings(localBookings);
        }

        if (["owner", "admin"].includes(savedUser.role)) {
          try {
            const ownerBookingResponse = await authorizedFetch("/api/bookings/owner");
            if (ownerBookingResponse.ok) {
              const ownerBookingData = await ownerBookingResponse.json();
              setOwnerBookings(Array.isArray(ownerBookingData) ? ownerBookingData : []);
            }
          } catch {
            setOwnerBookings([]);
          }
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <section className="profile-page">
      <div className="profile-card">
        <p className="profile-eyebrow">My Profile</p>
        <h1>{loading ? "Loading profile..." : user.name}</h1>

        {!loading && (
          <>
            <div className="profile-list">
              <div>
                <span>Email</span>
                <p>{user.email || "N/A"}</p>
              </div>
              <div>
                <span>Mobile</span>
                <p>{user.mobile || "N/A"}</p>
              </div>
              <div>
                <span>Role</span>
                <p>{user.role || "user"}</p>
              </div>
              <div>
                <span>User ID</span>
                <p>{user._id}</p>
              </div>
            </div>
            <div className="booking-history">
              <h2>My Bookings</h2>
              {bookings.length === 0 ? (
                <p className="booking-empty">No bookings yet.</p>
              ) : (
                bookings.slice(0, 5).map((booking) => (
                  <article key={booking._id} className="booking-item">
                    <p>{booking.pg?.title || "PG Listing"}</p>
                    <span>
                      {booking.pg?.location || "Location"} | {booking.status || "pending"}
                    </span>
                    <span>
                      {booking.checkInDate ? new Date(booking.checkInDate).toLocaleDateString() : "-"} |{" "}
                      {booking.checkInTime || "time N/A"} | Members: {booking.members || "-"} | Days:{" "}
                      {booking.durationDays || "-"}
                    </span>
                    <span>
                      Room: {booking.roomNumber || "-"} | Check-out:{" "}
                      {booking.checkOutDate ? new Date(booking.checkOutDate).toLocaleDateString() : "-"}
                      {booking.bookingCode ? ` | Ref: ${booking.bookingCode}` : ""}
                    </span>
                    <span>
                      Payment: {booking.paymentStatus || "pending"} | Amount: {booking.currency || "INR"}{" "}
                      {booking.amount || 0}
                    </span>
                    {booking.paymentStatus !== "paid" && (
                      <Link className="profile-link" to={`/pay/${booking._id}`}>
                        Pay Now
                      </Link>
                    )}
                  </article>
                ))
              )}
            </div>

            {["owner", "admin"].includes(user.role) && (
              <div className="booking-history">
                <h2>Bookings On My Properties</h2>
                {ownerBookings.length === 0 ? (
                  <p className="booking-empty">No owner booking entries yet.</p>
                ) : (
                  ownerBookings.slice(0, 10).map((booking) => (
                    <article key={`owner-${booking._id}`} className="booking-item">
                      <p>
                        {booking.pg?.title || "PG Listing"}
                        {booking.bookingCode ? ` | Ref: ${booking.bookingCode}` : ""}
                      </p>
                      <span>
                        Guest: {booking.user?.name || booking.userName || "Guest"}{" "}
                        {booking.user?.mobile ? `| ${booking.user.mobile}` : ""}
                        {booking.userEmail ? ` | ${booking.userEmail}` : ""}
                      </span>
                      <span>
                        {booking.checkInDate ? new Date(booking.checkInDate).toLocaleDateString() : "-"} to{" "}
                        {booking.checkOutDate ? new Date(booking.checkOutDate).toLocaleDateString() : "-"} | Members:{" "}
                        {booking.members || "-"} | Room: {booking.roomNumber || "-"}
                      </span>
                      <span>
                        Status: {booking.status || "pending"} | Payment: {booking.paymentStatus || "pending"} |{" "}
                        {booking.currency || "INR"} {booking.amount || 0}
                      </span>
                    </article>
                  ))
                )}
              </div>
            )}
          </>
        )}

        <div className="profile-actions">
          <Link to="/" className="profile-link">
            Back to Home
          </Link>
          {(user?.role === "owner" || user?.role === "admin") && (
            <Link to="/owner/dashboard" className="profile-link">
              Owner Panel
            </Link>
          )}
          {user?.role === "admin" && (
            <Link to="/admin/moderation" className="profile-link">
              Admin Panel
            </Link>
          )}
          <button
            type="button"
            className="profile-logout"
            onClick={async () => {
              await logoutCurrentUser();
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      </div>
    </section>
  );
};

export default ProfilePage;
