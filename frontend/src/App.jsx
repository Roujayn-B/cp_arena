import { Route, Routes } from "react-router-dom";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import NextUp from "./components/NextUp";
import ProtectedRoute from "./components/ProtectedRoute";
import Contests from "./pages/Contests";
import EventDetail from "./pages/EventDetail";
import Events from "./pages/Events";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MyRegistrations from "./pages/MyRegistrations";
import NotFound from "./pages/NotFound";
import Privacy from "./pages/Privacy";
import RegisterTeam from "./pages/RegisterTeam";
import Signup from "./pages/Signup";
import Dashboard from "./pages/club/Dashboard";
import EventForm from "./pages/club/EventForm";
import EventRegistrations from "./pages/club/EventRegistrations";
import ShareEvent from "./pages/club/ShareEvent";

export default function App() {
  return (
    <>
      <Navbar />
      <NextUp />
      <main className="container page">
        <Routes>
          {/* public */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/contests" element={<Contests />} />
          <Route path="/privacy" element={<Privacy />} />

          {/* participants */}
          <Route
            path="/events/:id/register"
            element={
              <ProtectedRoute role="PARTICIPANT">
                <RegisterTeam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-registrations"
            element={
              <ProtectedRoute role="PARTICIPANT">
                <MyRegistrations />
              </ProtectedRoute>
            }
          />

          {/* clubs */}
          <Route
            path="/club"
            element={
              <ProtectedRoute role="CLUB">
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/club/events/new"
            element={
              <ProtectedRoute role="CLUB">
                <EventForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/club/events/:id/edit"
            element={
              <ProtectedRoute role="CLUB">
                <EventForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/club/events/:id/registrations"
            element={
              <ProtectedRoute role="CLUB">
                <EventRegistrations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/club/events/:id/share"
            element={
              <ProtectedRoute role="CLUB">
                <ShareEvent />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
