import { create } from 'zustand'

export const useUIStore = create((set, get) => ({
  xpToasts:    [],
  sidebarOpen: true,

  showXPToast: (amount, reason) => {
    const id = Date.now()
    set((s) => ({ xpToasts: [...s.xpToasts, { id, amount, reason }] }))
    setTimeout(() => {
      set((s) => ({ xpToasts: s.xpToasts.filter((t) => t.id !== id) }))
    }, 3500)
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}))
