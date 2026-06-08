import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useAuth }      from '../../hooks/useAuth'
import { levelFromXP, levelProgress } from '../../lib/xp'
import Progress from '../ui/Progress'

const NAV = [
  { label:'Study', items:[
    { to:'/',            icon:'🏠', label:'Dashboard'   },
    { to:'/upload',      icon:'📤', label:'Upload'      },
    { to:'/reviewer',    icon:'📖', label:'AI Reviewer' },
    { to:'/flashcards',  icon:'🃏', label:'Flashcards'  },
    { to:'/quiz',        icon:'❓', label:'Quizzes'     },
    { to:'/mock-exam',   icon:'📝', label:'Mock Exams'  },
    { to:'/study-plan',  icon:'🧠', label:'Study Plan'  },
  ]},
  { label:'Progress', items:[
    { to:'/analytics',    icon:'📊', label:'Analytics'    },
    { to:'/achievements', icon:'🏆', label:'Achievements' },
    { to:'/leaderboard',  icon:'🥇', label:'Leaderboard'  },
  ]},
  { label:'Account', items:[
    { to:'/notifications', icon:'🔔', label:'Notifications' },
    { to:'/subscription', icon:'💎', label:'Subscription' },
    { to:'/settings',     icon:'⚙️', label:'Settings'     },
  ]},
]

export default function Sidebar() {
  const { user }   = useAuthStore()
  const { signOut }= useAuth()
  const navigate   = useNavigate()
  const xp         = user?.xp || 0
  const level      = levelFromXP(xp)
  const progress   = levelProgress(xp) * 100

  return (
    <aside className="hidden lg:flex flex-col w-52 min-h-screen
      bg-bg2 border-r border-border flex-shrink-0 sticky top-0">
      {/* Logo */}
      <div className="p-4 border-b border-border">
        <NavLink to="/" className="flex items-center gap-2 select-none">
          <div className="w-8 h-8 gradient-bg rounded-lg flex items-center
            justify-center text-white font-bold text-sm flex-shrink-0">G</div>
          <div>
            <div className="text-sm font-bold gradient-text">GeneReviewAI</div>
            <div className="text-[9px] text-text3 tracking-wider">STUDY PLATFORM</div>
          </div>
        </NavLink>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-4 overflow-y-auto">
        {NAV.map(section => (
          <div key={section.label}>
            <p className="text-[9px] font-bold text-text3 uppercase tracking-widest
              px-2 mb-1">{section.label}</p>
            {section.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs
                   font-medium transition-all duration-100 mb-0.5
                   ${isActive
                     ? 'bg-primary/15 text-primary2 border-l-2 border-primary pl-[7px]'
                     : 'text-text2 hover:bg-surface hover:text-text'}`}
              >
                <span className="text-sm w-4 text-center">{item.icon}</span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* User card */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-2 p-2 bg-surface rounded-lg mb-2">
          <div className="w-8 h-8 gradient-bg rounded-full flex items-center
            justify-center text-white text-xs font-bold flex-shrink-0">
            {(user?.displayName || 'U')[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-text truncate">
              {user?.displayName || 'Student'}
            </p>
            <p className="text-[10px] text-primary2">⚡ Lv.{level} · {xp.toLocaleString()} XP</p>
            <Progress value={progress} color="blue" height="h-1" className="mt-1" />
          </div>
        </div>
        <button
          onClick={signOut}
          className="w-full text-left text-xs text-text3 hover:text-red
            transition-colors px-2 py-1">
          → Sign out
        </button>
      </div>
    </aside>
  )
}
