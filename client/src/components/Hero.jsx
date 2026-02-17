import FilterBar from "./FilterBar";

const Hero = ({ stats, filters, setFilters, onSearch }) => {
  return (
    <header className="hero">
      <div className="hero-overlay" />
      <div className="hero-content">
        <div>
          <p className="eyebrow">India's fastest growing PG network</p>
          <h1>Book verified PG rooms across top cities in under 2 minutes.</h1>
          <p className="subtitle">
            Smart search, owner-direct listings, and instant booking with transparent pricing.
          </p>
          <FilterBar filters={filters} setFilters={setFilters} onSearch={onSearch} />
          <div className="stats-row">
            <div>
              <span>{stats.properties}+</span>
              <p>Live Listings</p>
            </div>
            <div>
              <span>INR {stats.avgRent}</span>
              <p>Average Daily Rent</p>
            </div>
            <div>
              <span>{stats.topRated}</span>
              <p>Top Rated Stays</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Hero;
