import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

const PGDetailsPage = () => {
  const { pgId } = useParams();
  const navigate = useNavigate();
  const [pg, setPg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadDetails = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/pgs/${pgId}`);
        if (!response.ok) {
          throw new Error("Unable to fetch PG details.");
        }
        const data = await response.json();
        setPg(data);
      } catch {
        try {
          const cached = JSON.parse(localStorage.getItem("stayspace_last_pgs") || "[]");
          const found = cached.find((item) => String(item._id) === String(pgId));
          if (found) {
            setPg(found);
          } else {
            setError("PG details not found.");
          }
        } catch {
          setError("PG details not found.");
        }
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [pgId]);

  const photos = useMemo(() => {
    if (!pg) return [];
    return [
      { label: "Bedroom", url: pg.roomPhotos?.bedroom || pg.image },
      { label: "Bathroom", url: pg.roomPhotos?.bathroom || pg.image },
      { label: "Kitchen", url: pg.roomPhotos?.kitchen || pg.image },
      { label: "Dining Hall", url: pg.roomPhotos?.diningHall || pg.image }
    ];
  }, [pg]);

  if (loading) {
    return <section className="details-page"><p className="status-msg">Loading details...</p></section>;
  }

  if (error || !pg) {
    return (
      <section className="details-page">
        <div className="details-card">
          <p className="status-msg error-msg">{error || "PG not found."}</p>
          <Link to="/" className="profile-link">Back to Home</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="details-page">
      <div className="details-card">
        <p className="profile-eyebrow">PG Details</p>
        <h1>{pg.title}</h1>
        <p className="details-meta">
          {pg.city ? `${pg.city} | ` : ""}{pg.location} | INR {pg.rent}/day
        </p>

        <div className="details-grid">
          {photos.map((item) => (
            <article key={item.label} className="details-photo-card">
              <img src={item.url} alt={`${pg.title} ${item.label}`} />
              <p>{item.label}</p>
            </article>
          ))}
        </div>

        <div className="profile-list details-listing-meta">
          <div>
            <span>Room Type</span>
            <p>{pg.roomType || "Non-AC"}</p>
          </div>
          <div>
            <span>Property Type</span>
            <p>{pg.propertyType || "Co-Living"}</p>
          </div>
          <div>
            <span>Gender Preference</span>
            <p>{pg.genderPreference || "Any"}</p>
          </div>
          <div>
            <span>Furnishing</span>
            <p>{pg.furnishing || "Furnished"}</p>
          </div>
          <div>
            <span>Security Deposit</span>
            <p>INR {Number(pg.securityDeposit || 0)}</p>
          </div>
          <div>
            <span>Available Rooms</span>
            <p>{Number(pg.availableRooms ?? 0)} / {Number(pg.totalRooms ?? 0)}</p>
          </div>
        </div>

        <div className="profile-actions">
          <button type="button" className="profile-logout" onClick={() => navigate(`/book/${pg._id}`, { state: { pg } })}>
            Book This PG
          </button>
          <Link to="/" className="profile-link">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
};

export default PGDetailsPage;
