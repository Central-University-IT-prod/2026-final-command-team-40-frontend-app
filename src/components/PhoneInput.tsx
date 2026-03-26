import { useRef, type InputHTMLAttributes } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  error?: string
  value: string
  onChange: (value: string) => void
}

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11)
  if (!digits) return ''

  let d = digits
  if (d[0] === '8') d = '7' + d.slice(1)
  if (d[0] !== '7') d = '7' + d

  const parts = [
    '+7',
    d.length > 1 ? ` (${d.slice(1, 4)}` : '',
    d.length >= 4 ? ')' : '',
    d.length > 4 ? ` ${d.slice(4, 7)}` : '',
    d.length > 7 ? `-${d.slice(7, 9)}` : '',
    d.length > 9 ? `-${d.slice(9, 11)}` : '',
  ]
  return parts.join('')
}

/** Count how many digits appear in str up to position pos */
function digitCountUpTo(str: string, pos: number): number {
  let count = 0
  for (let i = 0; i < pos && i < str.length; i++) {
    if (/\d/.test(str[i])) count++
  }
  return count
}

/** Find the position in str where the n-th digit sits */
function posOfNthDigit(str: string, n: number): number {
  let count = 0
  for (let i = 0; i < str.length; i++) {
    if (/\d/.test(str[i])) {
      count++
      if (count === n) return i + 1
    }
  }
  return str.length
}

function stripPhone(formatted: string): string {
  return formatted.replace(/\D/g, '')
}

export default function PhoneInput({ label, error, value, onChange, ...props }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const raw = input.value
    const cursorPos = input.selectionStart ?? raw.length

    if (raw === '') { onChange(''); return }

    // Count digits before cursor in the raw (user-edited) value
    const digitsBefore = digitCountUpTo(raw, cursorPos)

    const formatted = formatPhone(raw)
    onChange(formatted)

    // After React re-renders, place cursor at the right spot
    requestAnimationFrame(() => {
      if (inputRef.current) {
        const newPos = posOfNthDigit(formatted, digitsBefore)
        inputRef.current.setSelectionRange(newPos, newPos)
      }
    })
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-gray-400">{label}</label>
      <input
        ref={inputRef}
        type="tel"
        inputMode="numeric"
        className={`w-full px-4 py-3 rounded-xl bg-gray-100 text-text text-base outline-none transition-all
          border-2 border-transparent
          placeholder:text-gray-300
          focus:border-primary focus:bg-white
          ${error ? 'border-error!' : ''}`}
        value={value}
        onChange={handleChange}
        {...props}
      />
      {error && <span className="text-error text-sm">{error}</span>}
    </div>
  )
}

export { stripPhone }
