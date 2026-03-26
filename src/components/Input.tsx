import type { InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export default function Input({ label, error, ...props }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-gray-400">{label}</label>
      <input
        className={`w-full px-4 py-3 rounded-xl bg-gray-100 text-text text-base outline-none transition-all
          border-2 border-transparent
          placeholder:text-gray-300
          focus:border-primary focus:bg-white
          ${error ? 'border-error!' : ''}`}
        {...props}
      />
      {error && <span className="text-error text-sm">{error}</span>}
    </div>
  )
}
