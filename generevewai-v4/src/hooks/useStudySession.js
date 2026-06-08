import { doc, updateDoc, increment } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }  from '../store/authStore'
import { useStudyStore } from '../store/studyStore'
import { useXP }         from './useXP'
import { useStreak }     from './useStreak'
import { calcSessionXP } from '../lib/xp'

export function useStudySession() {
  const { user }           = useAuthStore()
  const { awardXP }        = useXP()
  const { checkAndUpdate } = useStreak()
  const store              = useStudyStore()

  const start = () => {
    store.startSession()
    checkAndUpdate()
  }

  const end = async () => {
    const xp      = calcSessionXP(store.elapsedSec)
    const minutes = Math.floor(store.elapsedSec / 60)
    store.endSession()

    if (!user || minutes < 1) return

    // Save study minutes to analytics — 1 write
    await updateDoc(doc(db, 'analytics', user.uid), {
      totalStudyMinutes: increment(minutes),
    })

    if (xp > 0) {
      await awardXP(xp, `Studied ${minutes} min ⏱️`)
    }
  }

  return {
    active:     store.sessionActive,
    elapsedSec: store.elapsedSec,
    start,
    pause:      store.pauseSession,
    end,
    reset:      store.resetSession,
  }
}
