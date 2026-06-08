import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import Layout from '../components/layout/Layout'

// Auth pages
import Login      from '../pages/Login'
import Register   from '../pages/Register'
import ForgotPass from '../pages/ForgotPass'

// Lazy-load all dashboard pages (code splitting)
const Dashboard    = lazy(() => import('../pages/Dashboard'))
const Upload       = lazy(() => import('../pages/Upload'))
const Reviewer     = lazy(() => import('../pages/Reviewer'))
const Flashcards   = lazy(() => import('../pages/Flashcards'))
const Quiz         = lazy(() => import('../pages/Quiz'))
const MockExam     = lazy(() => import('../pages/MockExam'))
const Analytics    = lazy(() => import('../pages/Analytics'))
const Achievements = lazy(() => import('../pages/Achievements'))
const Leaderboard  = lazy(() => import('../pages/Leaderboard'))
const StudyPlan    = lazy(() => import('../pages/StudyPlan'))
const Subscription = lazy(() => import('../pages/Subscription'))
const Settings      = lazy(() => import('../pages/Settings'))
const Notifications = lazy(() => import('../pages/Notifications'))

function Guard({ children }) {
  const { user, loading } = useAuthStore()
  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-bg">
      <div className="text-center">
        <div className="text-4xl mb-4 animate-spin">⚡</div>
        <p className="text-text3 text-sm">Loading GeneReviewAI...</p>
      </div>
    </div>
  )
  return user ? children : <Navigate to="/login" replace />
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="text-3xl animate-spin">⚡</div>
    </div>
  )
}

export default function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login"       element={<Login />} />
      <Route path="/register"    element={<Register />} />
      <Route path="/forgot-pass" element={<ForgotPass />} />

      {/* Protected routes — wrapped in Layout */}
      <Route path="/" element={<Guard><Layout /></Guard>}>
        <Route index                element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
        <Route path="upload"        element={<Suspense fallback={<PageLoader />}><Upload /></Suspense>} />
        <Route path="reviewer"      element={<Suspense fallback={<PageLoader />}><Reviewer /></Suspense>} />
        <Route path="flashcards"    element={<Suspense fallback={<PageLoader />}><Flashcards /></Suspense>} />
        <Route path="quiz"          element={<Suspense fallback={<PageLoader />}><Quiz /></Suspense>} />
        <Route path="mock-exam"     element={<Suspense fallback={<PageLoader />}><MockExam /></Suspense>} />
        <Route path="analytics"     element={<Suspense fallback={<PageLoader />}><Analytics /></Suspense>} />
        <Route path="achievements"  element={<Suspense fallback={<PageLoader />}><Achievements /></Suspense>} />
        <Route path="leaderboard"   element={<Suspense fallback={<PageLoader />}><Leaderboard /></Suspense>} />
        <Route path="study-plan"    element={<Suspense fallback={<PageLoader />}><StudyPlan /></Suspense>} />
        <Route path="subscription"  element={<Suspense fallback={<PageLoader />}><Subscription /></Suspense>} />
        <Route path="settings"      element={<Suspense fallback={<PageLoader />}><Settings /></Suspense>} />
        <Route path="notifications" element={<Suspense fallback={<PageLoader />}><Notifications /></Suspense>} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
