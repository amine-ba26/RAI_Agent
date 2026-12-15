import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout'
import Assistant from './pages/Assistant'
import CandidateDetails from './pages/CandidateDetails'
import Candidates from './pages/Candidates'
import CreateJob from './pages/CreateJob'
import Dashboard from './pages/Dashboard'
import JobDetails from './pages/JobDetails'
import Jobs from './pages/Jobs'
import NotFound from './pages/NotFound'
import ResponsibleAI from './pages/ResponsibleAI'
import Settings from './pages/Settings'
import Login from './pages/Login'
import RequireAuth from './auth/RequireAuth'
import CandidatePortal from './pages/CandidatePortal'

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
        <Route
          path="/espace-candidat"
          element={
            <RequireAuth role="candidate">
              <CandidatePortal />
            </RequireAuth>
          }
        />
        <Route
          element={
            <RequireAuth role="recruiter">
              <MainLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="offres" element={<Jobs />} />
          <Route path="offres/nouvelle" element={<CreateJob />} />
          <Route path="offres/:jobId" element={<JobDetails />} />
          <Route path="offres/:jobId/modifier" element={<CreateJob />} />
          <Route path="candidatures" element={<Candidates />} />
          <Route path="candidatures/:candidateId" element={<CandidateDetails />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="ia-responsable" element={<ResponsibleAI />} />
          <Route path="parametres" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
