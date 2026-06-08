export default function Card({ children, className = '', glow = false, ...props }) {
  return (
    <div
      className={`bg-bg2 border border-border rounded-xl p-4
        ${glow ? 'card-glow' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
