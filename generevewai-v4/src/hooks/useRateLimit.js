import { doc, getDoc, updateDoc, increment, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'

const FREE_LIMIT = 10

export function useRateLimit() {
  const { user } = useAuthStore()

  /**
   * Returns { allowed: bool, used: number, limit: number }
   * Also resets the counter if it's a new day (saves a Cloud Function).
   */
  const checkLimit = async () => {
    if (!user) return { allowed: false, used: 0, limit: FREE_LIMIT }

    const ref  = doc(db, 'subscriptions', user.uid)
    const snap = await getDoc(ref)

    if (!snap.exists()) {
      // Create subscription doc if missing (first-time users)
      await setDoc(ref, {
        tier: 'free', status: 'active',
        dailyGenUsed: 0, dailyGenLimit: FREE_LIMIT,
        dailyGenResetAt: serverTimestamp(),
      })
      return { allowed: true, used: 0, limit: FREE_LIMIT }
    }

    const data = snap.data()

    // Reset counter if it's a new day (client-side — free plan friendly)
    const resetAt   = data.dailyGenResetAt?.toDate?.() || new Date(0)
    const now        = new Date()
    const sameDay    = resetAt.toDateString() === now.toDateString()

    if (!sameDay) {
      await updateDoc(ref, { dailyGenUsed: 0, dailyGenResetAt: serverTimestamp() })
      return { allowed: true, used: 0, limit: data.dailyGenLimit || FREE_LIMIT }
    }

    const used  = data.dailyGenUsed   || 0
    const limit = data.dailyGenLimit  || FREE_LIMIT
    const tier  = data.tier           || 'free'

    return {
      allowed: tier === 'premium' || used < limit,
      used,
      limit,
      tier,
    }
  }

  const consumeOne = async () => {
    if (!user) return
    const ref = doc(db, 'subscriptions', user.uid)
    await updateDoc(ref, { dailyGenUsed: increment(1) })
  }

  return { checkLimit, consumeOne }
}
