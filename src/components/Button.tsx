import type { ButtonHTMLAttributes } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean
  variant?: 'primary' | 'ghost'
}

export default function Button({ children, loading, variant = 'primary', className = '', ...props }: Props) {
  const base = 'w-full py-3 px-6 rounded-xl font-semibold text-base transition-all disabled:opacity-50 cursor-pointer'
  const variants = {
    primary: 'bg-primary text-dark hover:bg-primary-hover active:bg-primary-active',
    ghost: 'bg-transparent text-dark hover:underline',
  }

  return (
    <button className={`${base} ${variants[variant]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? (
        <span className="inline-block w-5 h-5 border-2 border-dark/30 border-t-dark rounded-full animate-spin" />
      ) : (
        children
      )}
    </button>
  )
}
