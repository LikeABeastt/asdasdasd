import { NavLink } from 'react-router-dom'

const ITEMS = [
  { to:'/',               icon:'🏠', label:'Home'   },
  { to:'/upload',         icon:'📤', label:'Upload' },
  { to:'/reviewer',       icon:'📖', label:'Study'  },
  { to:'/analytics',      icon:'📊', label:'Stats'  },
  { to:'/notifications',  icon:'🔔', label:'Alerts' },
]

export default function BottomNav() {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20
      bg-bg2 border-t border-border flex">
      {ITEMS.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px]
             font-medium transition-colors
             ${isActive ? 'text-primary2' : 'text-text3'}`}
        >
          <span className="text-xl leading-none">{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
