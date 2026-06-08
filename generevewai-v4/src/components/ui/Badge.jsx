const variants = {
  blue:   'bg-primary/15 text-primary2',
  purple: 'bg-purple/15 text-purple2',
  green:  'bg-green/15 text-green2',
  amber:  'bg-amber/15 text-amber2',
  red:    'bg-red/15 text-red',
  cyan:   'bg-cyan/15 text-cyan',
  gray:   'bg-surface text-text3',
}
export default function Badge({ variant = 'blue', children, className = '' }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full
      text-xs font-semibold ${variants[variant]} ${className}`}>
      {children}
    </span>
  )
}
