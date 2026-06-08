import { create } from 'zustand'
import { calcSessionXP } from '../lib/xp'

export const useStudyStore = create((set, get) => ({
  sessionActive: false,
  sessionStart:  null,
  elapsedSec:    0,
  timerId:       null,
  sessionsToday: 0,
  totalXPearned: 0,

  startSession: () => {
    if (get().sessionActive) return
    const id = setInterval(() => {
      set((s) => ({ elapsedSec: s.elapsedSec + 1 }))
    }, 1000)
    set({ sessionActive: true, sessionStart: Date.now(), elapsedSec: 0, timerId: id })
  },

  pauseSession: () => {
    clearInterval(get().timerId)
    set({ sessionActive: false, timerId: null })
  },

  endSession: () => {
    clearInterval(get().timerId)
    const xp = calcSessionXP(get().elapsedSec)
    set((s) => ({
      sessionActive: false,
      timerId:       null,
      sessionsToday: s.sessionsToday + 1,
      totalXPearned: s.totalXPearned + xp,
    }))
    return xp
  },

  resetSession: () => {
    clearInterval(get().timerId)
    set({ sessionActive: false, elapsedSec: 0, timerId: null })
  },
}))
