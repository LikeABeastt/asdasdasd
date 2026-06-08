/**
 * notifications.js
 * Client-side notification helpers.
 * Uses Firestore for storing notifications (no Cloud Functions needed).
 * Free plan friendly — reads/writes only happen on user action.
 */

import {
  collection, addDoc, doc, getDoc, getDocs,
  query, where, orderBy, limit, updateDoc,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from './firebase'

export async function getNotifications(userId, count = 20) {
  const snap = await getDocs(
    query(
      collection(db, 'notifications', userId, 'items'),
      orderBy('createdAt', 'desc'),
      limit(count)
    )
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function markAllRead(userId) {
  const snap = await getDocs(
    query(
      collection(db, 'notifications', userId, 'items'),
      where('read', '==', false)
    )
  )
  const updates = snap.docs.map(d =>
    updateDoc(d.ref, { read: true, readAt: serverTimestamp() })
  )
  await Promise.all(updates)
}

export async function markRead(userId, notifId) {
  await updateDoc(
    doc(db, 'notifications', userId, 'items', notifId),
    { read: true, readAt: serverTimestamp() }
  )
}

export async function createNotification(userId, { type, title, body, actionUrl }) {
  await addDoc(collection(db, 'notifications', userId, 'items'), {
    type, title, body,
    actionUrl: actionUrl || null,
    read:      false,
    createdAt: serverTimestamp(),
  })
}

// Check and create streak warning if needed
export async function checkStreakWarning(userId) {
  const streakSnap = await getDoc(doc(db, 'streaks', userId))
  if (!streakSnap.exists()) return
  const data = streakSnap.data()
  if (!data.lastStudyDate) return
  const today = new Date().toISOString().slice(0, 10)
  if (data.lastStudyDate === today) return  // already studied

  const diff = Math.round(
    (new Date(today) - new Date(data.lastStudyDate)) / (1000 * 60 * 60 * 24)
  )
  if (diff === 1 && data.currentStreak > 2) {
    await createNotification(userId, {
      type:      'streak_warning',
      title:     '🔥 Streak at risk!',
      body:      `Your ${data.currentStreak}-day streak ends tonight. Study something to keep it going!`,
      actionUrl: '/quiz',
    })
  }
}
