import { Routes, Route } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { ReadingListProvider } from "./context/ReadingListContext";

import Navbar from "./components/Navbar";

import HomePage from "./pages/HomePage";
import BookDetail from "./pages/BookDetail";
import ReadingListPage from "./pages/ReadingListPage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import ProtectedRoute from "./components/ProtectedRoute";
import SpaceBookingPage from "./pages/SpaceBookingPage";
import MyRequestsPage from "./pages/MyRequestsPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import AdminPage from "./pages/AdminPage";
import PaymentCallbackPage from "./pages/PaymentCallbackPage";

export default function App() {
  return (
    <AuthProvider>
      <ReadingListProvider>
        <Navbar />

        <Routes>
          <Route path="/" element={<HomePage />} />

          <Route path="/books/:id" element={<BookDetail />} />

          <Route path="/reading-list" element={<ReadingListPage />} />

          <Route path="/register" element={<RegisterPage />} />

          <Route path="/login" element={<LoginPage />} />

          <Route path="/my-requests" element={<ProtectedRoute><MyRequestsPage /></ProtectedRoute>} />
          <Route path="/my-bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
          <Route path="/payment/callback" element={<ProtectedRoute><PaymentCallbackPage /></ProtectedRoute>} />

          <Route
            path="/booking"
            element={
              <ProtectedRoute>
                <SpaceBookingPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </ReadingListProvider>
    </AuthProvider>
  );
}
