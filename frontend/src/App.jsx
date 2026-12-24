import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout'
import AdminLayout from './components/layout/AdminLayout'
import Assistant from './pages/Assistant'
import CandidateDetails from './pages/CandidateDetails'
import Candidates from './pages/Candidates'
import CreateJob from './pages/CreateJob'
import Dashboard from './pages/Dashboard'
import JobDetails from './pages/JobDetails'
import Jobs from './pages/Jobs'
import NotFound from './pages/NotFound'
import Settings from './pages/Settings'
import Login from './pages/Login'
import RequireAuth from './auth/RequireAuth'
import CandidateLayout from './components/layout/CandidateLayout'
import CandidateOffers from './pages/candidate/CandidateOffers'
import CandidateApplications from './pages/candidate/CandidateApplications'
import CandidateSettings from './pages/candidate/CandidateSettings'
import ApplicationWizard from './pages/candidate/ApplicationWizard'
import RecruiterPendingApproval from './pages/RecruiterPendingApproval'
import RecruiterRegistration from './pages/RecruiterRegistration'
import ResponsibleAI from './pages/ResponsibleAI'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminAccounts from './pages/admin/AdminAccounts'
import AdminRecruiterRequests from './pages/admin/AdminRecruiterRequests'
import { Navigate } from 'react-router-dom'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/connexion" element={<Login />} />
        <Route path="/recruiter/register" element={<RecruiterRegistration />} />
        <Route
          path="/recruiter/pending"
          element={
            <RequireAuth role="recruiter_pending">
              <RecruiterPendingApproval />
            </RequireAuth>
          }
        />
        <Route
          path="/recruiter/rejected"
          element={
            <RequireAuth role="recruiter_rejected">
              <RecruiterPendingApproval />
            </RequireAuth>
          }
        />
        <Route
          path="/candidate"
          element={<RequireAuth role="candidate"><CandidateLayout /></RequireAuth>}
        >
          <Route index element={<Navigate to="/candidate/offers" replace />} />
          <Route path="offers" element={<CandidateOffers />} />
          <Route path="applications" element={<CandidateApplications />} />
          <Route path="settings" element={<CandidateSettings />} />
          <Route path="offers/:jobId/apply" element={<ApplicationWizard />} />
        </Route>
        <Route path="/espace-candidat" element={<Navigate to="/candidate/offers" replace />} />
        <Route
          path="/recruiter"
          element={<RequireAuth role="recruiter"><MainLayout /></RequireAuth>}
        >
          <Route index element={<Navigate to="/recruiter/applications" replace />} />
          <Route path="applications" element={<Candidates />} />
          <Route path="applications/:candidateId" element={<CandidateDetails />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/new" element={<CreateJob />} />
          <Route path="jobs/:jobId" element={<JobDetails />} />
          <Route path="jobs/:jobId/edit" element={<CreateJob />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="settings" element={<Settings />} />
          <Route path="responsible-ai" element={<ResponsibleAI />} />
        </Route>
        <Route
          path="/admin"
          element={<RequireAuth role="admin"><AdminLayout /></RequireAuth>}
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="accounts" element={<AdminAccounts />} />
          <Route path="recruiter-requests" element={<AdminRecruiterRequests />} />
        </Route>
        <Route path="/offres/*" element={<Navigate to="/recruiter/jobs" replace />} />
        <Route path="/candidatures/*" element={<Navigate to="/recruiter/applications" replace />} />
        <Route path="/assistant" element={<Navigate to="/recruiter/assistant" replace />} />
        <Route path="/parametres" element={<Navigate to="/recruiter/settings" replace />} />
        <Route path="/ia-responsable" element={<Navigate to="/recruiter/responsible-ai" replace />} />
        <Route path="*" element={<RequireAuth role="candidate"><Navigate to="/candidate/offers" replace /></RequireAuth>} />
      </Routes>
    </>
  )
}
