import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ToastProvider } from './components/Toast';

// Pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Instructions from './pages/Instructions';
import CodingWorkspace from './pages/CodingWorkspace';
import SubmissionResults from './pages/SubmissionResults';
import AdminDashboard from './pages/AdminDashboard';
import ProblemManagement from './pages/ProblemManagement';
import CandidateMonitoring from './pages/CandidateMonitoring';
import ResultsAnalytics from './pages/ResultsAnalytics';

export default function App() {
  return (
    <ToastProvider>
      <Router>
        <Routes>
          {/* Candidate Pages */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/instructions" element={<Instructions />} />
          <Route path="/workspace" element={<CodingWorkspace />} />
          <Route path="/results" element={<SubmissionResults />} />

          {/* Admin Pages */}
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/problems" element={<ProblemManagement />} />
          <Route path="/admin/monitoring" element={<CandidateMonitoring />} />
          <Route path="/admin/analytics" element={<ResultsAnalytics />} />

          {/* Fallback */}
          <Route path="*" element={<Landing />} />
        </Routes>
      </Router>
    </ToastProvider>
  );
}
