import { useEffect } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from './lib/firebase'
import { useAuthStore } from './store/authStore'
import { useAuth } from './hooks/useAuth'
import AppRouter from './router/AppRouter'
import XPToastQueue from './components/gamification/XPToastQueue'

export default function App() {
  // Bootstrap auth listener
  useAuth()

  return (
    <>
      <AppRouter />
      <XPToastQueue />
    </>
  )
}
