import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Hero from "../components/Hero";
import PGGrid from "../components/PGGrid";
import Footer from "../components/Footer";
import { getLocalApprovedListings } from "../utils/localPgSync";
import { detectUserLocation } from "../utils/location";
import { logoutCurrentUser } from "../utils/apiClient";

const API_URL = import.meta.env.VITE_API_BASE_URL || "/api/pgs";
const FALLBACK_PGS = [
  {
    _id: "local-1",
    title: "Skyline Premium PG",
    location: "Koramangala, Bangalore",
    rent: 299,
    rating: 4.7,
    occupancy: "Single",
    amenities: ["WiFi", "AC", "Laundry", "Food", "Gym"],
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Luxury PG with premium interiors, daily housekeeping and power backup.",
    contactPhone: "+91-98765-11111"
  },
  {
    _id: "local-2",
    title: "Urban Nest Co-Living",
    location: "Hinjewadi, Pune",
    rent: 399,
    rating: 4.3,
    occupancy: "Double",
    amenities: ["WiFi", "Food", "Parking", "CCTV"],
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Affordable and clean PG near IT parks with homely food.",
    contactPhone: "+91-98765-22222"
  },
  {
    _id: "local-3",
    title: "Metro Heights PG",
    location: "Noida Sector 62",
    rent: 499,
    rating: 4.5,
    occupancy: "Single",
    amenities: ["WiFi", "AC", "Food", "Lift", "Security"],
    image: "https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1400&q=80",
    featured: true,
    description: "Modern rooms near metro station with biometric entry.",
    contactPhone: "+91-98765-44444"
  }
];

const filterItems = (items, filters) => {
  return items.filter((pg) => {
    const locationMatch = filters.location
      ? pg.location.toLowerCase().includes(filters.location.toLowerCase())
      : true;
    const occupancyMatch = filters.occupancy ? pg.occupancy === filters.occupancy : true;
    const rentMatch = filters.maxRent ? pg.rent <= Number(filters.maxRent) : true;
    return locationMatch && occupancyMatch && rentMatch;
  });
};

const dedupeById = (items) => {
  const seen = new Set();
  return items.filter((item) => {
    if (!item?._id) return false;
    if (seen.has(item._id)) return false;
    seen.add(item._id);
    return true;
  });
};

const sortItems = (items, sortBy) => {
  const list = [...items];
  if (sortBy === "rent-low") {
    return list.sort((a, b) => Number(a.rent || 0) - Number(b.rent || 0));
  }
  if (sortBy === "rent-high") {
    return list.sort((a, b) => Number(b.rent || 0) - Number(a.rent || 0));
  }
  if (sortBy === "rating-high") {
    return list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
  }
  return list;
};

const HomePage = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [sortBy, setSortBy] = useState("recommended");
  const [favorites, setFavorites] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [filters, setFilters] = useState({
    location: "",
    occupancy: "",
    maxRent: ""
  });
  const cityTabs = [
    "Bangalore",
    "Chennai",
    "Delhi",
    "Gurgaon",
    "Hyderabad",
    "Kolkata",
    "Mumbai",
    "Noida"
  ];

  useEffect(() => {
    try {
      const raw = localStorage.getItem("stayspace_user");
      const parsed = raw ? JSON.parse(raw) : null;
      setCurrentUser(parsed);
      if (parsed?.currentCity) {
        setFilters((prev) => ({ ...prev, location: prev.location || parsed.currentCity }));
      }
    } catch {
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    try {
      const favRaw = localStorage.getItem("stayspace_favorites");
      const searchRaw = localStorage.getItem("stayspace_recent_searches");
      setFavorites(favRaw ? JSON.parse(favRaw) : []);
      setRecentSearches(searchRaw ? JSON.parse(searchRaw) : []);
    } catch {
      setFavorites([]);
      setRecentSearches([]);
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    const syncLocation = async () => {
      try {
        const location = await detectUserLocation();
        if (location?.city) {
          setFilters((prev) => ({ ...prev, location: prev.location || location.city }));
        }

        const raw = localStorage.getItem("stayspace_user");
        const storedUser = raw ? JSON.parse(raw) : null;
        if (storedUser && isActive) {
          const updated = {
            ...storedUser,
            currentCity: location.city || storedUser.currentCity || "",
            currentLocationLabel: location.label || storedUser.currentLocationLabel || "",
            currentCoords:
              typeof location.lat === "number" && typeof location.lng === "number"
                ? { lat: location.lat, lng: location.lng }
                : storedUser.currentCoords || null
          };
          localStorage.setItem("stayspace_user", JSON.stringify(updated));
          setCurrentUser(updated);
        }
      } catch {
        // location permission denied or unavailable
      }
    };

    syncLocation();

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const fetchPGs = async () => {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (filters.location) params.set("location", filters.location);
      if (filters.occupancy) params.set("occupancy", filters.occupancy);
      if (filters.maxRent) params.set("maxRent", filters.maxRent);

      try {
        const response = await fetch(`${API_URL}?${params.toString()}`);
        if (!response.ok) throw new Error("Unable to fetch PG listings right now.");
        const data = await response.json();
        const localApproved = getLocalApprovedListings();
        const merged = dedupeById([...data, ...localApproved]);
        const filtered = sortItems(filterItems(merged, filters), sortBy);
        setPgs(filtered);
        localStorage.setItem("stayspace_last_pgs", JSON.stringify(filtered));
      } catch (err) {
        const localApproved = getLocalApprovedListings();
        const merged = dedupeById([...localApproved, ...FALLBACK_PGS]);
        const localData = sortItems(filterItems(merged, filters), sortBy);
        setPgs(localData);
        localStorage.setItem("stayspace_last_pgs", JSON.stringify(localData));
        setError("");
      } finally {
        setLoading(false);
      }
    };

    fetchPGs();
  }, [filters, reloadKey, sortBy]);

  const stats = useMemo(() => {
    if (!pgs.length) return { properties: 0, avgRent: 0, topRated: 0 };
    const total = pgs.reduce((sum, item) => sum + item.rent, 0);
    const avgRent = Math.round(total / pgs.length);
    const topRated = pgs.filter((item) => item.rating >= 4.5).length;
    return { properties: pgs.length, avgRent, topRated };
  }, [pgs]);

  const handleBook = async (pg) => {
    if (!currentUser) {
      navigate("/login");
      return;
    }

    navigate(`/book/${pg._id}`, { state: { pg } });
  };

  const handleView = (pg) => {
    navigate(`/pg/${pg._id}`, { state: { pg } });
  };

  const toggleFavorite = (pg) => {
    const id = String(pg._id);
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [id, ...favorites];
    setFavorites(next);
    localStorage.setItem("stayspace_favorites", JSON.stringify(next));
  };

  const saveRecentSearch = () => {
    const label = `${filters.location || "All City"} | ${filters.occupancy || "All"} | ${
      filters.maxRent ? `INR ${filters.maxRent}` : "Any Rent"
    }`;
    const next = [label, ...recentSearches.filter((item) => item !== label)].slice(0, 5);
    setRecentSearches(next);
    localStorage.setItem("stayspace_recent_searches", JSON.stringify(next));
  };

  return (
    <div className="app-shell market-shell">
      <header className="market-header">
        <div className="market-top-row">
          <p className="market-brand">StaySpace</p>
          <div className="market-links">
            <a href="/owner/login" target="_blank" rel="noreferrer">List Your Property</a>
            <a href="#listings">For Business</a>
            <Link to="/support">24x7 Support</Link>
          </div>
          {currentUser ? (
            <div className="user-nav dark-nav">
              {(currentUser.role === "owner" || currentUser.role === "admin") && (
                <a href="/owner/dashboard" target="_blank" rel="noreferrer" className="market-login">
                  Owner Panel
                </a>
              )}
              {currentUser.role === "admin" && (
                <Link to="/admin/moderation" className="market-login">
                  Admin Panel
                </Link>
              )}
              <Link to="/profile" className="profile-chip dark-chip">
                {currentUser.name || "User"}
              </Link>
              <button
                type="button"
                className="logout-btn dark-logout"
                onClick={async () => {
                  await logoutCurrentUser();
                  setCurrentUser(null);
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <Link to="/login" className="market-login">
              Login / Signup
            </Link>
          )}
        </div>
        <div className="market-city-row">
          {cityTabs.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, location: city }))}
            >
              {city}
            </button>
          ))}
        </div>
      </header>

      <Hero
        stats={stats}
        filters={filters}
        setFilters={setFilters}
        onSearch={() => {
          saveRecentSearch();
          setReloadKey((prev) => prev + 1);
        }}
      />

      <main className="content-wrap">
        <section className="control-row">
          <div className="sort-wrap">
            <label htmlFor="sortBy">Sort by</label>
            <select id="sortBy" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="recommended">Recommended</option>
              <option value="rent-low">Rent: Low to High</option>
              <option value="rent-high">Rent: High to Low</option>
              <option value="rating-high">Top Rated</option>
            </select>
          </div>
          {recentSearches.length > 0 && (
            <div className="recent-wrap">
              <p>Recent:</p>
              {recentSearches.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    const [location = "", occupancy = "", rentLabel = ""] = item.split("|").map((v) => v.trim());
                    const rent = rentLabel.startsWith("INR ") ? rentLabel.replace("INR ", "") : "";
                    setFilters({
                      location: location === "All City" ? "" : location,
                      occupancy: occupancy === "All" ? "" : occupancy,
                      maxRent: rent
                    });
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </section>
        {loading && <p className="status-msg">Loading PG listings...</p>}
        {error && (
          <div className="status-msg error-msg">
            <p>{error}</p>
            <button
              type="button"
              className="retry-btn"
              onClick={() => setReloadKey((prev) => prev + 1)}
            >
              Retry
            </button>
          </div>
        )}
        {!loading && !error && (
          <PGGrid
            items={pgs}
            onBook={handleBook}
            onView={handleView}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
          />
        )}
        {!loading && !error && favorites.length > 0 && (
          <section className="favorites-strip">
            <p>Saved properties: {favorites.length}</p>
          </section>
        )}
        <section className="promo-banner">
          <div>
            <p className="promo-label">Weekend Offer</p>
            <h2>Starting at INR 399/day</h2>
            <p>Verified rooms. No hidden charges. Flexible check-in plans.</p>
            <button type="button" onClick={() => window.scrollTo({ top: 680, behavior: "smooth" })}>
              Explore Rooms
            </button>
          </div>
          <div className="promo-art">STAYSPACE<br />SMART STAYS</div>
        </section>
        <section id="listings" />
      </main>

      <Footer />
    </div>
  );
};

export default HomePage;


