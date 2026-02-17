const ownerPGs = [];

const toLocalId = () => `owner-pg-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

const normalizeListing = (payload) => {
  const totalRooms = Math.max(1, Number(payload.totalRooms || 1));
  const availableRooms = Math.min(totalRooms, Math.max(0, Number(payload.availableRooms ?? totalRooms)));

  return {
    _id: payload._id || toLocalId(),
    title: String(payload.title || "").trim(),
    city: String(payload.city || "").trim(),
    address: String(payload.address || "").trim(),
    landmark: String(payload.landmark || "").trim(),
    location: String(payload.location || "").trim(),
    rent: Number(payload.rent || 0),
    securityDeposit: Math.max(0, Number(payload.securityDeposit || 0)),
    availableFrom: payload.availableFrom || new Date().toISOString(),
    rating: Number(payload.rating || 4.2),
    occupancy: payload.occupancy || "Single",
    roomType: payload.roomType || "Non-AC",
    propertyType: payload.propertyType || "Co-Living",
    genderPreference: payload.genderPreference || "Any",
    furnishing: payload.furnishing || "Furnished",
    mealAvailable: Boolean(payload.mealAvailable),
    powerBackup: Boolean(payload.powerBackup),
    parkingAvailable: Boolean(payload.parkingAvailable),
    cctvAvailable: Boolean(payload.cctvAvailable),
    amenities: Array.isArray(payload.amenities) ? payload.amenities : [],
    image: String(payload.image || "").trim(),
    roomPhotos: payload.roomPhotos || {
      bedroom: "",
      bathroom: "",
      kitchen: "",
      diningHall: ""
    },
    featured: Boolean(payload.featured),
    description: String(payload.description || "").trim(),
    contactPhone: String(payload.contactPhone || "").trim(),
    owner: payload.owner || null,
    ownerName: payload.ownerName || "",
    approvalStatus: payload.approvalStatus || "pending",
    totalRooms,
    availableRooms,
    isAvailable: availableRooms > 0,
    createdAt: payload.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
};

const createLocalOwnerListing = (payload) => {
  const listing = normalizeListing(payload);
  ownerPGs.unshift(listing);
  return listing;
};

const getApprovedLocalPGs = () => ownerPGs.filter((item) => item.approvalStatus === "approved");

const getLocalOwnerListings = (ownerId, isAdmin = false) => {
  if (isAdmin) return [...ownerPGs];
  return ownerPGs.filter((item) => String(item.owner) === String(ownerId));
};

const getLocalPendingListings = () => ownerPGs.filter((item) => item.approvalStatus === "pending");

const updateLocalListingApproval = ({ id, approvalStatus }) => {
  const listing = ownerPGs.find((item) => String(item._id) === String(id));
  if (!listing) return null;
  listing.approvalStatus = approvalStatus;
  listing.updatedAt = new Date().toISOString();
  return listing;
};

const updateLocalOwnerListing = ({ id, payload, ownerId, isAdmin = false }) => {
  const index = ownerPGs.findIndex((item) => String(item._id) === String(id));
  if (index === -1) return null;

  const current = ownerPGs[index];
  if (!isAdmin && String(current.owner) !== String(ownerId)) {
    return null;
  }

  const next = normalizeListing({
    ...current,
    ...payload,
    _id: current._id,
    owner: current.owner,
    ownerName: current.ownerName,
    createdAt: current.createdAt
  });

  ownerPGs[index] = next;
  return next;
};

module.exports = {
  createLocalOwnerListing,
  getApprovedLocalPGs,
  getLocalOwnerListings,
  getLocalPendingListings,
  updateLocalListingApproval,
  updateLocalOwnerListing
};
