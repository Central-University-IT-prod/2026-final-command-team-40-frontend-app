export default function Logo({ className = '', light = false }: { className?: string, light?: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8">
        <rect width="32" height="32" rx="8" fill="#FFDD2D" />
        <rect x="7" y="19" width="4" height="7" rx="1.5" fill="#1A1A1A" opacity="0.6" />
        <rect x="14" y="14" width="4" height="12" rx="1.5" fill="#1A1A1A" opacity="0.8" />
        <rect x="21" y="9" width="4" height="17" rx="1.5" fill="#1A1A1A" />
      </svg>
      <span className={`text-lg font-semibold ${light ? 'text-white' : 'text-dark'}`}>
        Пульс.Старт
      </span>
    </div>
  )
}
