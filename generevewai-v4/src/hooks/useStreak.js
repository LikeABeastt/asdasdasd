import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { useXP } from './useXP'

function daysBetween(dateStr, todayStr) {
  if (!dateStr) return Infinity
  const a = new Date(dateStr)
  const b = new Date(todayStr)
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

export function useStreak() {
  const { user, setUser } = useAuthStore()
  const { awardXP }       = useXP()

  const checkAndUpdate = async () => {
    if (!user) return
    const today   = new Date().toISOString().slice(0, 10)
    const ref     = doc(db, 'streaks', user.uid)
    const snap    = await getDoc(ref)
    const data    = snap.exists() ? snap.data() : {}
    const diff    = daysBetween(data.lastStudyDate, today)

    if (diff === 0) return  // Already recorded today

    let newStreak = 1
    if (diff === 1) newStreak = (data.currentStreak || 0) + 1

    const longest = Math.max(newStreak, data.longestStreak || 0)
    await setDoc(ref, {
      currentStreak: newStreak,
      longestStreak: longest,
      lastStudyDate: today,
    }, { merge: true })

    setUser({ ...user, currentStreak: newStreak, longestStreak: longest })
    await awardXP(10 + newStreak * 2, `Day ${newStreak} streak 🔥`)
  }

  return { checkAndUpdate }
}
