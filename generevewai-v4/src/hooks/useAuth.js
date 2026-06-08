import { useEffect } from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db, googleProvider } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'

export function useAuth() {
  const { user, loading, setUser, setLoading } = useAuthStore()

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profileRef = doc(db, 'users', fbUser.uid)
        const profile    = await getDoc(profileRef)
        if (profile.exists()) {
          setUser({ ...fbUser, ...profile.data() })
        } else {
          // First time — create user document
          const newUser = {
            uid:          fbUser.uid,
            email:        fbUser.email,
            displayName:  fbUser.displayName || fbUser.email.split('@')[0],
            photoURL:     fbUser.photoURL || null,
            role:         'student',
            xp:           0,
            level:        1,
            createdAt:    serverTimestamp(),
            lastActiveAt: serverTimestamp(),
            preferences: { quizLength: 10, difficulty: 'mixed', dailyGoal: 60 },
          }
          await setDoc(profileRef, newUser)
          // Create subscription doc (free tier)
          await setDoc(doc(db, 'subscriptions', fbUser.uid), {
            tier:              'free',
            status:            'active',
            dailyGenUsed:      0,
            dailyGenLimit:     10,
            dailyGenResetAt:   serverTimestamp(),
          })
          // Create streak doc
          await setDoc(doc(db, 'streaks', fbUser.uid), {
            currentStreak: 0,
            longestStreak: 0,
            lastStudyDate: null,
          })
          // Create analytics doc
          await setDoc(doc(db, 'analytics', fbUser.uid), {
            totalStudyMinutes:   0,
            quizzesCompleted:    0,
            flashcardSessions:   0,
            filesUploaded:       0,
            reviewersCreated:    0,
            mockExamsCompleted:  0,
            perfectScores:       0,
          })
          setUser({ ...fbUser, ...newUser })
        }
      } else {
        setUser(null)
      }
      setLoading(false)
    })
    return unsub
  }, [setUser, setLoading])

  const register = async (email, password, displayName) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(cred.user, { displayName })
    return cred
  }

  const signIn        = (email, pw)  => signInWithEmailAndPassword(auth, email, pw)
  const signInGoogle  = ()           => signInWithPopup(auth, googleProvider)
  const signOut       = ()           => firebaseSignOut(auth)
  const resetPassword = (email)      => sendPasswordResetEmail(auth, email)

  return { user, loading, register, signIn, signInGoogle, signOut, resetPassword }
}
