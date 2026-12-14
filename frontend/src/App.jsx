import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import NavBar from './components/Navbar';
import HomePage from './pages/HomePage';
import Dashboard from './pages/DashboardPage';
import Jobs from './pages/JobsPage';
import Login from './pages/LoginPage';
import Register from './pages/RegisterPage';
import SavedJobs from './pages/SavedJobsPage';
import Profile from './pages/ProfilePage';
import JobDetails from './pages/JobsDetailsPage';
import Alerts from "./pages/AlertsPage";
import ProtectedRoute from './components/ProtectedRoute';
import PageNotFound from './pages/404';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import AboutUs from './pages/AboutUsPage';
import ContactUs from './pages/ContactUsPage';
import Recommendation from './pages/Recommendation';
import { Analytics } from "@vercel/analytics/react";

function AutoApplyStatusNotice() {
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const handleAutoApplyReport = (event) => {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        event.data?.source !== 'jobpulse-extension' ||
        event.data?.type !== 'AUTO_APPLY_REPORT'
      ) {
        return;
      }

      const result = event.data.result;
      setNotice({
        status: result?.status ?? 'failed',
        message: `${result?.job?.title ? `${result.job.title}: ` : ''}${result?.message ?? 'Application status updated.'}`,
      });
    };

    window.addEventListener('message', handleAutoApplyReport);
    return () => window.removeEventListener('message', handleAutoApplyReport);
  }, []);

  if (!notice) return null;

  const isFailure = ['blocked', 'failed'].includes(notice.status);

  return (
    <div
      role={isFailure ? 'alert' : 'status'}
      aria-live={isFailure ? 'assertive' : 'polite'}
      className={`fixed right-4 top-20 z-[70] flex max-w-md items-start gap-3 rounded-xl border p-4 shadow-xl ${
        isFailure
          ? 'border-rose-500/30 bg-slate-900 text-rose-100'
          : 'border-emerald-500/30 bg-slate-900 text-emerald-100'
      }`}
    >
      <p className="flex-1 text-sm leading-5">{notice.message}</p>
      <button
        type="button"
        onClick={() => setNotice(null)}
        className="text-xs font-semibold opacity-80 hover:opacity-100"
      >
        Dismiss
      </button>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <NavBar />
      <AutoApplyStatusNotice />
      <ScrollToTop />
      <Analytics />
      
      <div id="main-content" className="flex-1" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/recommendations" element={<Recommendation />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/saved"
            element={
              <ProtectedRoute>
                <SavedJobs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alerts"
            element={
              <ProtectedRoute>
                <Alerts />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </div>

      <Footer />
    </BrowserRouter>
  );
}

export default App;