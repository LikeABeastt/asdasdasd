import { motion } from 'framer-motion'

const variants = {
  primary:   'gradient-bg text-white shadow-lg shadow-primary/20',
  secondary: 'bg-surface text-text border border-border hover:bg-surface2',
  ghost:     'bg-transparent text-text2 border border-border hover:bg-surface hover:text-text',
  danger:    'bg-red/10 text-red border border-red/30 hover:bg-red/20',
  success:   'bg-green/10 text-green2 border border-green/30 hover:bg-green/20',
}
const sizes = {
  sm: 'px-3 py-1.5 text-xs rounded-md gap-1.5',
  md: 'px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'px-6 py-3 text-base rounded-xl gap-2',
}

export default function Button({
  variant = 'primary', size = 'md', loading = false,
  className = '', children, disabled, ...props
}) {
  return (
    <motion.button
      whileHover={{ scale: disabled || loading ? 1 : 1.01 }}
      whileTap={  { scale: disabled || loading ? 1 : 0.97 }}
      className={`inline-flex items-center justify-center font-semibold
        transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed
        ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10"
            stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor"
            d="M4 12a8 8 0 018-8v8H4z"/>
        </svg>
      )}
      {children}
    </motion.button>
  )
}
