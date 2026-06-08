import { doc, updateDoc, increment, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { useUIStore } from '../store/uiStore'
import { levelFromXP, checkUnlocks } from '../lib/xp'
import { ACHIEVEMENTS } from '../lib/achievements'

export function useXP() {
  const { user, setUser } = useAuthStore()
  const { showXPToast }   = useUIStore()

  const awardXP = async (amount, reason) => {
    if (!user) return
    const newXP    = (user.xp || 0) + amount
    const newLevel = levelFromXP(newXP)
    const levelled = newLevel > (user.level || 1)

    await updateDoc(doc(db, 'users', user.uid), {
      xp:    increment(amount),
      level: newLevel,
    })

    setUser({ ...user, xp: newXP, level: newLevel })
    showXPToast(amount, reason)

    if (levelled) {
      showXPToast(0, `Level up! You are now Level ${newLevel} 🎉`)
    }

    // Check achievements
    await checkAndUnlockAchievements()
  }

  const checkAndUnlockAchievements = async () => {
    if (!user) return
    const analyticsSnap = await getDoc(doc(db, 'analytics', user.uid))
    const stats = analyticsSnap.data() || {}
    stats.currentStreak = user.currentStreak || 0
    stats.level         = user.level || 1

    // Get already-unlocked achievements
    const achSnap = await getDoc(doc(db, 'achievements', user.uid))
    const earned  = achSnap.exists() ? (achSnap.data().earned || []) : []

    const { checkUnlocks } = await import('../lib/achievements')
    const newUnlocks = checkUnlocks(stats, earned)

    for (const ach of newUnlocks) {
      await updateDoc(doc(db, 'achievements', user.uid), {
        earned: [...earned, ach.id],
      }).catch(() => {
        import('firebase/firestore').then(({ setDoc, serverTimestamp }) => {
          setDoc(doc(db, 'achievements', user.uid), {
            earned:    [ach.id],
            updatedAt: serverTimestamp(),
          })
        })
      })
      showXPToast(ach.xp, `Achievement unlocked: ${ach.name} ${ach.icon}`)
      await awardXP(ach.xp, `Achievement: ${ach.name}`)
    }
  }

  return { awardXP }
}
