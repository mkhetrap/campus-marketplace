import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import Header from "./components/Header";
import { Spinner } from "./components/Status";
import { AuthProvider, useAuth } from "./lib/auth";
import { DataProvider } from "./lib/data";
import { isConfigured } from "./lib/firebase";
import Buy from "./pages/Buy";
import Drafts from "./pages/Drafts";
import Login from "./pages/Login";
import { BuyerRequests, SellerRequests } from "./pages/Requests";
import Published from "./pages/Published";
import Sell from "./pages/Sell";

export default function App() {
  if (!isConfigured) return <SetupNeeded />;
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}

function Gate() {
  const { checking, verified, user } = useAuth();
  if (checking)
    return (
      <main className="login-page">
        <Spinner />
      </main>
    );
  if (!verified) return <Login />;
  return (
    <DataProvider uid={user.uid}>
      <HashRouter>
        <Header />
        <Routes>
          <Route path="/" element={<Buy />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/sell/requests" element={<SellerRequests />} />
          <Route path="/sell/drafts" element={<Drafts />} />
          <Route path="/sell/:id" element={<Sell />} />
          <Route path="/published/:id" element={<Published />} />
          <Route path="/my-requests" element={<BuyerRequests />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <footer className="site-footer">
          <span>Good things, kept on campus.</span>
          <span className="footer-links">
            <span>Community guidelines</span>
            <span>Help &amp; safety</span>
            <span>Columbia Campus Marketplace</span>
          </span>
        </footer>
      </HashRouter>
    </DataProvider>
  );
}

function SetupNeeded() {
  return (
    <main className="login-page">
      <div className="login-card">
        <h1 className="login-title">Almost there</h1>
        <p>
          Paste your Firebase web config into <code>src/firebaseConfig.js</code>. The README explains where to find it.
        </p>
      </div>
    </main>
  );
}
