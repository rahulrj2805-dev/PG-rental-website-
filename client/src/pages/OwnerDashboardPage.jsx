import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { authorizedFetch, getStoredUser } from "../utils/apiClient";

const DRAFT_KEY = "stayspace_owner_listing_draft";

const initialForm = {
  title: "",
  city: "",
  address: "",
  landmark: "",
  rent: "",
  securityDeposit: "",
  availableFrom: "",
  occupancy: "Single",
  roomType: "AC",
  propertyType: "Co-Living",
  genderPreference: "Any",
  furnishing: "Furnished",
  amenities: "WiFi, Laundry",
  description: "",
  contactPhone: "",
  totalRooms: "1",
  availableRooms: "1",
  mealAvailable: true,
  powerBackup: true,
  parkingAvailable: false,
  cctvAvailable: true
};

const initialPhotoFiles = {
  coverImage: null,
  bedroomPhoto: null,
  bathroomPhoto: null,
  kitchenPhoto: null,
  diningHallPhoto: null
};

const initialPhotoPreviews = {
  coverImage: "",
  bedroomPhoto: "",
  bathroomPhoto: "",
  kitchenPhoto: "",
  diningHallPhoto: ""
};

const parseResponse = async (response) => {
  const raw = await response.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
};

const getDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed ? { ...initialForm, ...parsed } : initialForm;
  } catch {
    return initialForm;
  }
};

const toDateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().split("T")[0];
};

const toEditForm = (item) => ({
  title: item?.title || "",
  city: item?.city || "",
  address: item?.address || "",
  landmark: item?.landmark || "",
  rent: String(Number(item?.rent || 0)),
  securityDeposit: String(Number(item?.securityDeposit || 0)),
  availableFrom: toDateInputValue(item?.availableFrom),
  occupancy: item?.occupancy || "Single",
  roomType: item?.roomType || "AC",
  propertyType: item?.propertyType || "Co-Living",
  genderPreference: item?.genderPreference || "Any",
  furnishing: item?.furnishing || "Furnished",
  amenities: Array.isArray(item?.amenities) ? item.amenities.join(", ") : "",
  description: item?.description || "",
  contactPhone: item?.contactPhone || "",
  totalRooms: String(Number(item?.totalRooms || 1)),
  availableRooms: String(Number(item?.availableRooms ?? item?.totalRooms ?? 1)),
  mealAvailable: Boolean(item?.mealAvailable),
  powerBackup: Boolean(item?.powerBackup),
  parkingAvailable: Boolean(item?.parkingAvailable),
  cctvAvailable: Boolean(item?.cctvAvailable)
});

const toEditPreviews = (item) => ({
  coverImage: item?.image || "",
  bedroomPhoto: item?.roomPhotos?.bedroom || "",
  bathroomPhoto: item?.roomPhotos?.bathroom || "",
  kitchenPhoto: item?.roomPhotos?.kitchen || "",
  diningHallPhoto: item?.roomPhotos?.diningHall || ""
});

const OwnerDashboardPage = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("new-listing");
  const [form, setForm] = useState(getDraft);
  const [photoFiles, setPhotoFiles] = useState(initialPhotoFiles);
  const [photoPreviews, setPhotoPreviews] = useState(initialPhotoPreviews);
  const [fileInputSeed, setFileInputSeed] = useState(0);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [listings, setListings] = useState([]);
  const [ownerBookings, setOwnerBookings] = useState([]);
  const [editingListingId, setEditingListingId] = useState("");

  const photoPreviewRef = useRef(initialPhotoPreviews);

  const loadMyListings = async () => {
    const response = await authorizedFetch("/api/pgs/owner/mine");
    if (!response.ok) {
      const data = await parseResponse(response);
      throw new Error(data.message || "Unable to fetch owner listings.");
    }
    const data = await response.json();
    setListings(Array.isArray(data) ? data : []);
  };

  const loadOwnerBookings = async () => {
    const response = await authorizedFetch("/api/bookings/owner");
    if (!response.ok) {
      const data = await parseResponse(response);
      throw new Error(data.message || "Unable to fetch owner booking entries.");
    }
    const data = await response.json();
    setOwnerBookings(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    const init = async () => {
      try {
        const savedUser = getStoredUser();
        setUser(savedUser);
        if (!savedUser?.token) return;
        await loadMyListings();
        try {
          await loadOwnerBookings();
        } catch {
          setOwnerBookings([]);
        }
      } catch (error) {
        setIsError(true);
        setMessage(error.message || "Unable to load owner dashboard.");
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  useEffect(() => {
    photoPreviewRef.current = photoPreviews;
  }, [photoPreviews]);

  useEffect(() => {
    return () => {
      Object.values(photoPreviewRef.current).forEach((url) => {
        revokeBlobPreview(url);
      });
    };
  }, []);

  const completeness = useMemo(() => {
    const required = [
      form.title,
      form.city,
      form.address,
      form.rent,
      form.description,
      form.contactPhone,
      photoFiles.coverImage || photoPreviews.coverImage ? "yes" : ""
    ];
    const filled = required.filter((item) => String(item || "").trim()).length;
    return Math.round((filled / required.length) * 100);
  }, [form, photoFiles.coverImage, photoPreviews.coverImage]);

  if (!loading && !user) {
    return <Navigate to="/owner/login" replace />;
  }

  if (!loading && user && !["owner", "admin"].includes(user.role)) {
    return <Navigate to="/owner/login" replace />;
  }

  const onInputChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const onFileChange = (event) => {
    const { name, files } = event.target;
    const file = files?.[0] || null;

    setPhotoFiles((prev) => ({ ...prev, [name]: file }));

    setPhotoPreviews((prev) => {
      revokeBlobPreview(prev[name]);
      return {
        ...prev,
        [name]: file ? URL.createObjectURL(file) : ""
      };
    });
  };

  const revokeBlobPreview = (url) => {
    if (url && String(url).startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
  };

  const resetPhotoState = (nextPreviews = initialPhotoPreviews) => {
    Object.values(photoPreviewRef.current).forEach((url) => {
      revokeBlobPreview(url);
    });
    setPhotoFiles(initialPhotoFiles);
    setPhotoPreviews(nextPreviews);
    setFileInputSeed((prev) => prev + 1);
  };

  const clearDraft = () => {
    setForm(initialForm);
    localStorage.removeItem(DRAFT_KEY);
    resetPhotoState();
  };

  const startEditingListing = (item) => {
    setEditingListingId(String(item._id));
    setForm(toEditForm(item));
    setIsError(false);
    setMessage(`Editing "${item.title}"`);
    resetPhotoState(toEditPreviews(item));
    setActiveTab("new-listing");
  };

  const cancelEditing = () => {
    setEditingListingId("");
    setIsError(false);
    setMessage("Edit cancelled.");
    clearDraft();
  };

  const submitListing = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setIsError(false);

    try {
      if (!photoFiles.coverImage && !photoPreviews.coverImage) {
        throw new Error("Cover photo is required.");
      }

      const formData = new FormData();
      formData.append("title", form.title);
      formData.append("city", form.city);
      formData.append("address", form.address);
      formData.append("landmark", form.landmark);
      formData.append("location", [form.address, form.landmark, form.city].filter(Boolean).join(", "));
      formData.append("rent", String(Number(form.rent || 0)));
      formData.append("securityDeposit", String(Number(form.securityDeposit || 0)));
      formData.append("availableFrom", form.availableFrom || "");
      formData.append("occupancy", form.occupancy);
      formData.append("roomType", form.roomType);
      formData.append("propertyType", form.propertyType);
      formData.append("genderPreference", form.genderPreference);
      formData.append("furnishing", form.furnishing);
      formData.append("amenities", form.amenities);
      formData.append("description", form.description);
      formData.append("contactPhone", form.contactPhone);
      formData.append("totalRooms", String(Number(form.totalRooms || 1)));
      formData.append("availableRooms", String(Number(form.availableRooms || 0)));
      formData.append("mealAvailable", String(form.mealAvailable));
      formData.append("powerBackup", String(form.powerBackup));
      formData.append("parkingAvailable", String(form.parkingAvailable));
      formData.append("cctvAvailable", String(form.cctvAvailable));

      Object.entries(photoFiles).forEach(([key, file]) => {
        if (file) {
          formData.append(key, file);
        }
      });

      const isEditing = Boolean(editingListingId);
      const response = await authorizedFetch(isEditing ? `/api/pgs/owner/${editingListingId}` : "/api/pgs/owner", {
        method: isEditing ? "PATCH" : "POST",
        body: formData
      });

      const data = await parseResponse(response);
      if (!response.ok) {
        throw new Error(data.message || "Unable to save listing.");
      }

      setMessage(
        data.message || (isEditing ? "Listing updated successfully." : "Listing submitted for approval.")
      );
      setEditingListingId("");
      clearDraft();
      await loadMyListings();
      setActiveTab("my-listings");
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Unable to save listing.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="owner-page">
      <div className="owner-card owner-card-plus">
        <p className="profile-eyebrow">Owner Panel</p>
        <h1>List Your Property</h1>
        {editingListingId && <p className="booking-sub">Edit mode is active for selected listing.</p>}

        <div className="owner-menu">
          <button
            type="button"
            className={activeTab === "new-listing" ? "active" : ""}
            onClick={() => setActiveTab("new-listing")}
          >
            New Listing
          </button>
          <button
            type="button"
            className={activeTab === "my-listings" ? "active" : ""}
            onClick={() => setActiveTab("my-listings")}
          >
            My Listings
          </button>
          <button
            type="button"
            className={activeTab === "booking-entries" ? "active" : ""}
            onClick={() => setActiveTab("booking-entries")}
          >
            Booking Entries
          </button>
          <button
            type="button"
            className={activeTab === "growth" ? "active" : ""}
            onClick={() => setActiveTab("growth")}
          >
            Growth Tips
          </button>
        </div>

        {message && <p className={`login-message ${isError ? "error" : "success"}`}>{message}</p>}

        {activeTab === "new-listing" && (
          <>
            <div className="owner-progress">
              <p>Listing completeness</p>
              <strong>{completeness}%</strong>
              <div>
                <span style={{ width: `${completeness}%` }} />
              </div>
            </div>

            <form className="owner-form owner-form-plus" onSubmit={submitListing}>
              <input name="title" placeholder="Property Name" value={form.title} onChange={onInputChange} required />
              <input name="city" placeholder="City" value={form.city} onChange={onInputChange} required />
              <input name="address" placeholder="Full Address" value={form.address} onChange={onInputChange} required />
              <input name="landmark" placeholder="Landmark" value={form.landmark} onChange={onInputChange} />

              <input name="rent" type="number" min="1" placeholder="Daily Rent" value={form.rent} onChange={onInputChange} required />
              <input
                name="securityDeposit"
                type="number"
                min="0"
                placeholder="Security Deposit"
                value={form.securityDeposit}
                onChange={onInputChange}
              />

              <select name="occupancy" value={form.occupancy} onChange={onInputChange}>
                <option value="Single">Single</option>
                <option value="Double">Double</option>
                <option value="Triple">Triple</option>
              </select>
              <select name="roomType" value={form.roomType} onChange={onInputChange}>
                <option value="AC">AC</option>
                <option value="Non-AC">Non-AC</option>
                <option value="Mixed">Mixed</option>
              </select>

              <select name="propertyType" value={form.propertyType} onChange={onInputChange}>
                <option value="Boys PG">Boys PG</option>
                <option value="Girls PG">Girls PG</option>
                <option value="Co-Living">Co-Living</option>
                <option value="Hostel">Hostel</option>
                <option value="Family PG">Family PG</option>
              </select>
              <select name="genderPreference" value={form.genderPreference} onChange={onInputChange}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Any">Any</option>
              </select>

              <select name="furnishing" value={form.furnishing} onChange={onInputChange}>
                <option value="Furnished">Furnished</option>
                <option value="Semi-Furnished">Semi-Furnished</option>
                <option value="Basic">Basic</option>
              </select>
              <input name="availableFrom" type="date" value={form.availableFrom} onChange={onInputChange} />

              <input
                name="amenities"
                placeholder="Amenities (comma separated)"
                value={form.amenities}
                onChange={onInputChange}
              />
              <input name="contactPhone" placeholder="Contact Phone" value={form.contactPhone} onChange={onInputChange} required />

              <input name="totalRooms" type="number" min="1" placeholder="Total Rooms" value={form.totalRooms} onChange={onInputChange} required />
              <input
                name="availableRooms"
                type="number"
                min="0"
                placeholder="Available Rooms"
                value={form.availableRooms}
                onChange={onInputChange}
                required
              />

              <div className="owner-file-grid owner-full-width">
                <label className="owner-file-field">
                  <span>{editingListingId ? "Cover Photo" : "Cover Photo *"}</span>
                  <input
                    key={`cover-${fileInputSeed}`}
                    type="file"
                    name="coverImage"
                    accept="image/*"
                    onChange={onFileChange}
                    required={!editingListingId}
                  />
                  {photoPreviews.coverImage ? <img src={photoPreviews.coverImage} alt="Cover preview" /> : <em>No file selected</em>}
                </label>
                <label className="owner-file-field">
                  <span>Bedroom Photo</span>
                  <input key={`bedroom-${fileInputSeed}`} type="file" name="bedroomPhoto" accept="image/*" onChange={onFileChange} />
                  {photoPreviews.bedroomPhoto ? <img src={photoPreviews.bedroomPhoto} alt="Bedroom preview" /> : <em>No file selected</em>}
                </label>
                <label className="owner-file-field">
                  <span>Bathroom Photo</span>
                  <input key={`bathroom-${fileInputSeed}`} type="file" name="bathroomPhoto" accept="image/*" onChange={onFileChange} />
                  {photoPreviews.bathroomPhoto ? <img src={photoPreviews.bathroomPhoto} alt="Bathroom preview" /> : <em>No file selected</em>}
                </label>
                <label className="owner-file-field">
                  <span>Kitchen Photo</span>
                  <input key={`kitchen-${fileInputSeed}`} type="file" name="kitchenPhoto" accept="image/*" onChange={onFileChange} />
                  {photoPreviews.kitchenPhoto ? <img src={photoPreviews.kitchenPhoto} alt="Kitchen preview" /> : <em>No file selected</em>}
                </label>
                <label className="owner-file-field">
                  <span>Dining Hall Photo</span>
                  <input key={`dining-${fileInputSeed}`} type="file" name="diningHallPhoto" accept="image/*" onChange={onFileChange} />
                  {photoPreviews.diningHallPhoto ? <img src={photoPreviews.diningHallPhoto} alt="Dining hall preview" /> : <em>No file selected</em>}
                </label>
              </div>

              <div className="owner-checkboxes owner-full-width">
                <label>
                  <input type="checkbox" name="mealAvailable" checked={form.mealAvailable} onChange={onInputChange} />
                  Meal Available
                </label>
                <label>
                  <input type="checkbox" name="powerBackup" checked={form.powerBackup} onChange={onInputChange} />
                  Power Backup
                </label>
                <label>
                  <input type="checkbox" name="parkingAvailable" checked={form.parkingAvailable} onChange={onInputChange} />
                  Parking
                </label>
                <label>
                  <input type="checkbox" name="cctvAvailable" checked={form.cctvAvailable} onChange={onInputChange} />
                  CCTV
                </label>
              </div>

              <textarea
                className="owner-full-width"
                name="description"
                placeholder="Property Description"
                value={form.description}
                onChange={onInputChange}
                required
              />

              <div className="owner-form-actions owner-full-width">
                <button
                  type="button"
                  className="owner-secondary-btn"
                  onClick={editingListingId ? cancelEditing : clearDraft}
                >
                  {editingListingId ? "Cancel Edit" : "Clear Draft"}
                </button>
                <button type="submit" disabled={saving}>
                  {saving ? (editingListingId ? "Updating..." : "Submitting...") : editingListingId ? "Update Listing" : "Submit Listing"}
                </button>
              </div>
            </form>

            <div className="owner-preview-card">
              <p className="profile-eyebrow">Live Preview</p>
              <h3>{form.title || "Your property title"}</h3>
              <p>{[form.address, form.city].filter(Boolean).join(", ") || "Property address"}</p>
              <span>
                {form.roomType} | {form.propertyType} | INR {form.rent || "0"}/day
              </span>
              {photoPreviews.coverImage ? (
                <img className="owner-preview-image" src={photoPreviews.coverImage} alt="Listing cover preview" />
              ) : (
                <p className="owner-preview-empty">Upload a cover photo to preview.</p>
              )}
            </div>
          </>
        )}

        {activeTab === "my-listings" && (
          <div className="owner-listings">
            <h2>My Listings</h2>
            {listings.length === 0 ? (
              <p className="booking-empty">No listings yet.</p>
            ) : (
              listings.map((item) => (
                <article className="owner-listing-item" key={item._id}>
                  <div>
                    <p>{item.title}</p>
                    <span>
                      {item.city} | {item.location} | {item.roomType || "Non-AC"}
                    </span>
                    <span>
                      Rooms: {Number(item.availableRooms ?? 0)}/{Number(item.totalRooms ?? 0)} | Deposit: INR {Number(item.securityDeposit || 0)}
                    </span>
                  </div>
                  <div className="owner-listing-actions">
                    <strong className={`status-pill status-${item.approvalStatus}`}>{item.approvalStatus}</strong>
                    <button
                      type="button"
                      className="owner-secondary-btn owner-edit-btn"
                      onClick={() => startEditingListing(item)}
                    >
                      Edit
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {activeTab === "booking-entries" && (
          <div className="owner-listings">
            <h2>Bookings On My Properties</h2>
            {ownerBookings.length === 0 ? (
              <p className="booking-empty">No booking entries yet.</p>
            ) : (
              ownerBookings.slice(0, 40).map((booking) => (
                <article className="booking-item" key={booking._id}>
                  <p>
                    {booking.pg?.title || "PG Listing"}
                    {booking.bookingCode ? ` | Ref: ${booking.bookingCode}` : ""}
                  </p>
                  <span>
                    Guest: {booking.user?.name || booking.userName || "Guest"}{" "}
                    {booking.user?.mobile ? `| Mobile: ${booking.user.mobile}` : ""}
                    {booking.userEmail ? ` | Email: ${booking.userEmail}` : ""}
                  </span>
                  <span>
                    {booking.checkInDate ? new Date(booking.checkInDate).toLocaleDateString() : "-"} to{" "}
                    {booking.checkOutDate ? new Date(booking.checkOutDate).toLocaleDateString() : "-"} | Members:{" "}
                    {booking.members || "-"} | Room: {booking.roomNumber || "-"}
                  </span>
                  <span>
                    Status: {booking.status || "pending"} | Payment: {booking.paymentStatus || "pending"} | Amount:{" "}
                    {booking.currency || "INR"} {booking.amount || 0}
                  </span>
                </article>
              ))
            )}
          </div>
        )}

        {activeTab === "growth" && (
          <section className="owner-growth-card">
            <h2>Owner Growth Checklist</h2>
            <p>Higher quality details help your listing get approved and booked faster.</p>
            <ul>
              <li>Add clear cover image + all room photos.</li>
              <li>Keep rent and security deposit transparent.</li>
              <li>Mention AC / Non-AC and food details clearly.</li>
              <li>Use precise address and contact number.</li>
              <li>Keep room availability updated daily.</li>
            </ul>
          </section>
        )}

        <div className="profile-actions">
          <Link to="/" className="profile-link">Back to Home</Link>
          <Link to="/profile" className="profile-link">My Profile</Link>
        </div>
      </div>
    </section>
  );
};

export default OwnerDashboardPage;
