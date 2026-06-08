export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-xs font-bold text-text3 uppercase
          tracking-wider mb-1.5">
          {label}
        </label>
      )}
      <input
        className={`w-full bg-surface border rounded-lg px-3 py-2 text-sm
          text-text placeholder-text3 outline-none transition-colors
          focus:border-primary
          ${error ? 'border-red' : 'border-border'}
          ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red">{error}</p>}
    </div>
  )
}
