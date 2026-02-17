import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import ProfilePage from "./pages/ProfilePage";
import BookingPage from "./pages/BookingPage";
import PGDetailsPage from "./pages/PGDetailsPage";
import OwnerDashboardPage from "./pages/OwnerDashboardPage";
import OwnerLoginPage from "./pages/OwnerLoginPage";
import AdminModerationPage from "./pages/AdminModerationPage";
import PaymentPage from "./pages/PaymentPage";
import SupportPage from "./pages/SupportPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/owner/login" element={<OwnerLoginPage />} />
        <Route path="/owner/dashboard" element={<OwnerDashboardPage />} />
        <Route path="/admin/moderation" element={<AdminModerationPage />} />
        <Route path="/book/:pgId" element={<BookingPage />} />
        <Route path="/pay/:bookingId" element={<PaymentPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/pg/:pgId" element={<PGDetailsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
