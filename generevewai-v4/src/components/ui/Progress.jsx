const colors = {
  blue:   'from-primary to-primary2',
  purple: 'from-purple to-purple2',
  green:  'from-green to-green2',
  amber:  'from-amber to-amber2',
  red:    'from-red to-red',
}
export default function Progress({ value = 0, color = 'blue', height = 'h-1.5', className = '' }) {
  return (
    <div className={`${height} bg-surface2 rounded-full overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full bg-gradient-to-r ${colors[color]}
          transition-all duration-500`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}
