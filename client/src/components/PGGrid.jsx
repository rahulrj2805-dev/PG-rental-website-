const PGGrid = ({ items, onBook, onView, favorites = [], onToggleFavorite }) => {
  if (!items.length) {
    return <p className="status-msg">No PG listings found for this filter.</p>;
  }

  return (
    <section className="pg-grid">
      {items.map((pg) => {
        const isUnavailable =
          pg.isAvailable === false ||
          (pg.availableRooms !== undefined && Number(pg.availableRooms) <= 0);
        const isFavorite = favorites.includes(String(pg._id));
        const quickTags = [
          pg.roomType,
          pg.propertyType,
          ...(Array.isArray(pg.amenities) ? pg.amenities : [])
        ].filter(Boolean);

        return (
          <article key={pg._id} className="pg-card">
            <img src={pg.image} alt={pg.title} loading="lazy" />
            <div className="pg-content">
              <div className="pg-top-row">
                <h3>{pg.title}</h3>
                <div className="top-tags">
                  {pg.featured && <span className="tag">Featured</span>}
                  <span className={`tag ${isUnavailable ? "tag-unavailable" : "tag-available"}`}>
                    {isUnavailable ? "Unavailable" : "Available"}
                  </span>
                  <button
                    type="button"
                    className={`fav-chip ${isFavorite ? "active" : ""}`}
                    onClick={() => onToggleFavorite?.(pg)}
                    aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
                  >
                    {isFavorite ? "Saved" : "Save"}
                  </button>
                </div>
              </div>
              <p className="location">{pg.location}</p>
              <p className="description">{pg.description}</p>

              <div className="chips">
                {quickTags.slice(0, 5).map((amenity) => (
                  <span key={`${pg._id}-${amenity}`}>{amenity}</span>
                ))}
              </div>

              <div className="pg-bottom-row">
                <div>
                  <p className="rent">INR {pg.rent}/day</p>
                  <p className="minor">
                    {pg.occupancy} occupancy | {pg.roomType || "Non-AC"} | Rating {pg.rating} | Rooms {Number(pg.availableRooms ?? 1)}/
                    {Number(pg.totalRooms ?? 1)}
                  </p>
                </div>
                <div className="card-actions">
                  <button type="button" className="view-btn" onClick={() => onView?.(pg)}>
                    View
                  </button>
                  <button
                    type="button"
                    className="book-btn"
                    onClick={() => onBook?.(pg)}
                    disabled={isUnavailable}
                  >
                    Book
                  </button>
                  <a href={`tel:${pg.contactPhone}`} className="contact-btn">
                    Call
                  </a>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default PGGrid;
