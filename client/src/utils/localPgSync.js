const PENDING_KEY = "stayspace_local_pending_pgs";
const APPROVED_KEY = "stayspace_local_approved_pgs";

const parseJson = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeJson = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const normalizeAmenities = (value) => {
  if (Array.isArray(value)) return value;
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const normalizePublicPG = (item) => {
  const city = item.city || "";
  const location = item.location || "";
  const mergedLocation =
    city && location.toLowerCase().includes(city.toLowerCase()) ? location : [location, city].filter(Boolean).join(", ");

  const totalRooms = Math.max(1, Number(item.totalRooms || 1));
  const availableRoomsRaw = Number(item.availableRooms ?? totalRooms);
  const availableRooms = Math.max(
    0,
    Math.min(totalRooms, Number.isNaN(availableRoomsRaw) ? totalRooms : availableRoomsRaw)
  );

  return {
    _id: item._id,
    title: item.title,
    city,
    location: mergedLocation || location,
    rent: Number(item.rent) || 0,
    rating: Number(item.rating) || 4.2,
    occupancy: item.occupancy || "Single",
    amenities: normalizeAmenities(item.amenities),
    image:
      item.image ||
      item.roomPhotos?.bedroom ||
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    featured: Boolean(item.featured),
    description: item.description || "",
    contactPhone: item.contactPhone || "",
    totalRooms,
    availableRooms,
    isAvailable:
      typeof item.isAvailable === "boolean"
        ? item.isAvailable
        : availableRooms > 0,
    roomType: item.roomType || "Non-AC",
    propertyType: item.propertyType || "Co-Living",
    genderPreference: item.genderPreference || "Any",
    furnishing: item.furnishing || "Furnished",
    securityDeposit: Math.max(0, Number(item.securityDeposit || 0)),
    availableFrom: item.availableFrom || new Date().toISOString(),
    mealAvailable: Boolean(item.mealAvailable),
    powerBackup: Boolean(item.powerBackup),
    parkingAvailable: Boolean(item.parkingAvailable),
    cctvAvailable: Boolean(item.cctvAvailable),
    approvalStatus: item.approvalStatus || "pending",
    owner: item.owner || null,
    roomPhotos: item.roomPhotos || null,
    createdAt: item.createdAt || new Date().toISOString()
  };
};

export const getLocalPendingListings = () => parseJson(PENDING_KEY).map(normalizePublicPG);

export const getLocalApprovedListings = () => parseJson(APPROVED_KEY).map(normalizePublicPG);

export const getLocalOwnerListings = (ownerId) => {
  const all = [...getLocalPendingListings(), ...getLocalApprovedListings()];
  return all
    .filter((item) => String(item.owner?._id || item.owner) === String(ownerId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

export const addLocalPendingListing = (listing) => {
  const normalized = normalizePublicPG({ ...listing, approvalStatus: "pending" });
  const items = getLocalPendingListings();
  writeJson(PENDING_KEY, [normalized, ...items.filter((item) => item._id !== normalized._id)]);
  return normalized;
};

export const approveLocalListing = (id) => {
  const pending = getLocalPendingListings();
  const approved = getLocalApprovedListings();
  const target = pending.find((item) => item._id === id);
  if (!target) return null;

  const updatedTarget = { ...target, approvalStatus: "approved" };
  writeJson(
    PENDING_KEY,
    pending.filter((item) => item._id !== id)
  );
  writeJson(
    APPROVED_KEY,
    [updatedTarget, ...approved.filter((item) => item._id !== id)]
  );
  return updatedTarget;
};

export const rejectLocalListing = (id) => {
  const pending = getLocalPendingListings();
  const next = pending.filter((item) => item._id !== id);
  if (next.length === pending.length) return false;
  writeJson(PENDING_KEY, next);
  return true;
};

