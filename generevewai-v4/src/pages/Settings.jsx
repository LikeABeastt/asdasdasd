import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { updateProfile } from 'firebase/auth'
import { db, auth } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { useAuth } from '../hooks/useAuth'
import Card   from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input  from '../components/ui/Input'

export default function Settings() {
  const { user, setUser } = useAuthStore()
  const { signOut }       = useAuth()
  const [name,    setName]    = useState(user?.displayName || '')
  const [saving,  setSaving]  = useState(false)
  const [saved,   setSaved]   = useState(false)

  const handleSave = async () => {
    if (!user) return
    setSaving(true); setSaved(false)
    await updateProfile(auth.currentUser, { displayName: name })
    await updateDoc(doc(db, 'users', user.uid), { displayName: name })
    setUser({ ...user, displayName: name })
    setSaving(false); setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const prefs = user?.preferences || {}
  const updatePref = async (key, value) => {
    await updateDoc(doc(db,'users',user.uid), { [`preferences.${key}`]: value })
    setUser({ ...user, preferences: { ...prefs, [key]: value } })
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-text">⚙️ Settings</h1>
      <Card>
        <p className="text-sm font-bold text-text mb-3">👤 Profile</p>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 gradient-bg rounded-full flex items-center
            justify-center text-white text-lg font-bold flex-shrink-0">
            {(user?.displayName||'U')[0].toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-text">{user?.displayName}</p>
            <p className="text-xs text-text3">{user?.email}</p>
          </div>
        </div>
        <Input label="Display Name" value={name} onChange={e => setName(e.target.value)} className="mb-3"/>
        <Button onClick={handleSave} loading={saving} size="sm">
          {saved ? '✓ Saved!' : 'Save Changes'}
        </Button>
      </Card>
      <Card>
        <p className="text-sm font-bold text-text mb-3">🎮 Study Preferences</p>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
              Default Quiz Length
            </label>
            <select value={prefs.quizLength||10}
              onChange={e => updatePref('quizLength', Number(e.target.value))}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2
                text-sm text-text outline-none focus:border-primary">
              {[5,10,15,20].map(n => <option key={n} value={n}>{n} questions</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
              Default Difficulty
            </label>
            <select value={prefs.difficulty||'mixed'}
              onChange={e => updatePref('difficulty', e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2
                text-sm text-text outline-none focus:border-primary">
              {['easy','medium','hard','mixed'].map(d =>
                <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
              Daily Goal (minutes)
            </label>
            <input type="number" min={15} max={240} step={15}
              value={prefs.dailyGoal||60}
              onChange={e => updatePref('dailyGoal', Number(e.target.value))}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2
                text-sm text-text outline-none focus:border-primary"/>
          </div>
        </div>
      </Card>
      <Card>
        <p className="text-sm font-bold text-text mb-3">🔐 Account</p>
        <Button variant="danger" size="sm" onClick={signOut}>Sign Out</Button>
      </Card>
    </div>
  )
}
