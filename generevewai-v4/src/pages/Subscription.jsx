import { useState, useEffect } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import Card   from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge  from '../components/ui/Badge'

export default function Subscription() {
  const { user }   = useAuthStore()
  const [sub, setSub] = useState(null)

  useEffect(() => {
    if (!user) return
    getDoc(doc(db,'subscriptions',user.uid)).then(s => s.exists() && setSub(s.data()))
  }, [user])

  const tier = sub?.tier || 'free'
  const used = sub?.dailyGenUsed || 0
  const limit= sub?.dailyGenLimit || 10

  const FREE_FEATURES    = ['10 AI generations/day','PDF, DOCX, PPTX upload','Flashcards & Quizzes','Basic analytics','Achievements & streaks']
  const PREMIUM_FEATURES = ['Unlimited AI generations','All file types','Advanced analytics','Priority AI (faster)','PDF export','Priority support','Early access to new features']

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-text">💎 Subscription</h1>

      {/* Current usage */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-bold text-text">Daily AI Generations</p>
            <p className="text-xs text-text3">Resets every midnight (Philippine Time)</p>
          </div>
          <Badge variant={tier==='premium'?'amber':'blue'}>
            {tier==='premium'?'✨ Premium':'Free Plan'}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 bg-surface2 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all bg-gradient-to-r
              ${used/limit > 0.8 ? 'from-red to-red' : 'from-primary to-purple'}`}
              style={{ width: `${Math.min(100,(used/limit)*100)}%` }}
            />
          </div>
          <span className="text-sm font-mono font-bold text-text whitespace-nowrap">
            {tier==='premium' ? '∞' : `${used} / ${limit}`}
          </span>
        </div>
        {tier === 'free' && used >= limit && (
          <p className="text-xs text-amber2 mt-2">
            ⚠️ Daily limit reached. Resets tomorrow. Or upgrade to Premium for unlimited!
          </p>
        )}
      </Card>

      {/* Plans */}
      <div className="grid sm:grid-cols-2 gap-4">
        {/* Free */}
        <Card className={tier==='free'?'border-primary/40':''}>
          <div className="text-center py-2 mb-4">
            <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">FREE</p>
            <p className="text-3xl font-bold font-mono text-text">₱0</p>
            <p className="text-xs text-text3">/month forever</p>
          </div>
          <div className="space-y-2 mb-4">
            {FREE_FEATURES.map(f => (
              <div key={f} className="flex items-center gap-2 text-sm">
                <span className="text-green2">✓</span>
                <span className="text-text2">{f}</span>
              </div>
            ))}
          </div>
          <Button variant="ghost" className="w-full" disabled={tier==='free'}>
            {tier==='free'?'Current Plan':'Downgrade'}
          </Button>
        </Card>

        {/* Premium */}
        <Card className="border-purple/50 purple-glow relative">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2">
            <span className="gradient-bg text-white text-xs font-bold px-3 py-1 rounded-full">
              MOST POPULAR
            </span>
          </div>
          <div className="text-center py-2 mb-4">
            <p className="text-xs font-bold text-purple2 uppercase tracking-wide mb-2">PREMIUM</p>
            <p className="text-3xl font-bold font-mono text-text">₱299</p>
            <p className="text-xs text-text3">/month</p>
          </div>
          <div className="space-y-2 mb-4">
            {PREMIUM_FEATURES.map(f => (
              <div key={f} className="flex items-center gap-2 text-sm">
                <span className="text-amber2">✨</span>
                <span className="text-text">{f}</span>
              </div>
            ))}
          </div>
          <Button className="w-full" disabled={tier==='premium'}
            onClick={() => alert('Payment integration coming in v4! (GCash + PayPal)')}>
            {tier==='premium'?'✓ Active Plan':'Upgrade to Premium'}
          </Button>
          <p className="text-center text-xs text-text3 mt-2">GCash · PayPal · Credit Card</p>
        </Card>
      </div>
    </div>
  )
}
