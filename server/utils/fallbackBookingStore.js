const bookings = [];

const createLocalBooking = ({
  userId,
  userName,
  userEmail,
  pgMeta,
  checkInDate,
  checkOutDate,
  checkInTime,
  members,
  durationDays,
  roomNumber,
  bookingCode,
  idProofName,
  amount,
  currency
}) => {
  const booking = {
    _id: `local-booking-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    user: userId,
    userName,
    userEmail,
    pg: pgMeta || { _id: "local-pg", title: "PG Listing", location: "N/A" },
    checkInDate,
    checkOutDate,
    checkInTime,
    members,
    durationDays,
    roomNumber: Number(roomNumber || 1),
    bookingCode: bookingCode || `LOCAL-${Date.now()}`,
    idProofName,
    amount: Number(amount || 0),
    currency: currency || "INR",
    paymentStatus: "pending",
    paymentProvider: "manual",
    paymentIntentId: "",
    paymentTransactionId: "",
    paymentPaidAt: null,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  bookings.unshift(booking);
  return booking;
};

const getLocalBookingsByUser = (userId) => {
  return bookings.filter((item) => String(item.user) === String(userId));
};

const getAllLocalBookings = () => bookings;

const updateLocalBookingStatus = (bookingId, status) => {
  const booking = bookings.find((item) => String(item._id) === String(bookingId));
  if (!booking) return null;
  booking.status = status;
  return booking;
};

const findLocalBookingById = (bookingId) => {
  return bookings.find((item) => String(item._id) === String(bookingId)) || null;
};

const updateLocalBookingPayment = ({
  bookingId,
  paymentStatus,
  paymentIntentId,
  paymentTransactionId,
  paymentPaidAt,
  paymentProvider
}) => {
  const booking = findLocalBookingById(bookingId);
  if (!booking) return null;
  if (paymentStatus) booking.paymentStatus = paymentStatus;
  if (paymentIntentId !== undefined) booking.paymentIntentId = paymentIntentId;
  if (paymentTransactionId !== undefined) booking.paymentTransactionId = paymentTransactionId;
  if (paymentPaidAt !== undefined) booking.paymentPaidAt = paymentPaidAt;
  if (paymentProvider) booking.paymentProvider = paymentProvider;
  return booking;
};

module.exports = {
  createLocalBooking,
  getLocalBookingsByUser,
  getAllLocalBookings,
  updateLocalBookingStatus,
  findLocalBookingById,
  updateLocalBookingPayment
};
