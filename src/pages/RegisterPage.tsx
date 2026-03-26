import { useState, useRef, useEffect, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Logo from '../components/Logo'
import PhoneInput, { stripPhone } from '../components/PhoneInput'
import Input from '../components/Input'
import Button from '../components/Button'
import { JURY_ACCOUNTS } from '../config/juryAccounts'

export default function RegisterPage() {
  const { register, login } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [juryOpen, setJuryOpen] = useState(false)
  const [juryLoading, setJuryLoading] = useState<number | null>(null)
  const [genLoading, setGenLoading] = useState(false)
  const juryRef = useRef<HTMLDivElement>(null)

  // Close dropdown on outside click
  useEffect(() => {
    if (!juryOpen) return
    const handler = (e: MouseEvent) => {
      if (juryRef.current && !juryRef.current.contains(e.target as Node)) setJuryOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [juryOpen])

  const handleJuryLogin = async (idx: number) => {
    const acc = JURY_ACCOUNTS[idx]
    setJuryLoading(idx)
    setError('')
    try {
      await login(acc.phone, acc.password)
      navigate('/app')
    } catch {
      setError('Не удалось войти - проверь тестовые аккаунты')
    } finally {
      setJuryLoading(null)
    }
  }

  const handleGenerateUser = async () => {
    setGenLoading(true)
    setError('')
    try {
      const rnd = Math.floor(Math.random() * 9000000) + 1000000
      const ph = `+7999${rnd}`
      const pw = 'hackathon2026'
      await register(ph, pw, `Жюри_${rnd}`)
      navigate('/onboarding')
    } catch {
      setError('Не удалось создать пользователя')
    } finally {
      setGenLoading(false)
    }
  }

  const validate = () => {
    const digits = stripPhone(phone)
    if (digits.length < 11) return 'Введите полный номер телефона'
    if (username && username.length < 3) return 'Имя пользователя - минимум 3 символа'
    if (password.length < 8) return 'Пароль - минимум 8 символов'
    return ''
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const validationError = validate()
    if (validationError) { setError(validationError); return }

    setError('')
    setLoading(true)
    try {
      await register(phone, password, username || undefined)
      navigate('/onboarding')
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const response = (err as { response?: { status?: number } }).response
        if (response?.status === 409) {
          setError('Этот номер уже зарегистрирован')
        } else {
          setError('Ошибка регистрации')
        }
      } else {
        setError('Ошибка регистрации')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      {/* Jury dropdown — top right */}
      <div className="fixed top-4 right-4 z-50" ref={juryRef}>
        <button
          onClick={() => setJuryOpen(!juryOpen)}
          className="text-[13px] font-semibold text-dark bg-primary px-4 py-2 rounded-full hover:brightness-95 transition-all"
        >
          Аккаунты для жюри
        </button>

        {juryOpen && (
          <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-2xl shadow-lg border border-gray-100 py-2">
            {JURY_ACCOUNTS.map((acc, i) => (
              <button
                key={i}
                onClick={() => handleJuryLogin(i)}
                disabled={juryLoading !== null || genLoading}
                className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                <span className="text-[12px] text-gray-600">{acc.label}</span>
                {juryLoading === i && (
                  <div className="w-3 h-3 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
                )}
              </button>
            ))}
            <div className="mx-3 my-1 border-t border-gray-100" />
            <button
              onClick={handleGenerateUser}
              disabled={juryLoading !== null || genLoading}
              className="w-full px-4 py-2.5 text-left text-[12px] text-gray-400 hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              {genLoading ? 'Создаём...' : '+ Новый пользователь'}
            </button>
          </div>
        )}
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white rounded-3xl p-8 shadow-sm">
          <Logo className="justify-center mb-8" />

          <h1 className="text-2xl font-bold text-center mb-1">Создать аккаунт</h1>
          <p className="text-gray-400 text-center mb-8 text-sm">Быстрая регистрация по номеру</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <PhoneInput
              label="Телефон"
              placeholder="+7 (900) 123-45-67"
              value={phone}
              onChange={setPhone}
              autoComplete="tel"
            />
            <Input
              label="Имя пользователя"
              placeholder="Как вас называть?"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
            <Input
              label="Пароль"
              type="password"
              placeholder="Минимум 8 символов"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />

            {error && (
              <div className="bg-error/10 text-error text-sm rounded-xl px-4 py-3 text-center">
                {error}
              </div>
            )}

            <Button type="submit" loading={loading}>
              Зарегистрироваться
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/login" className="text-dark text-sm font-medium hover:underline">
              Уже есть аккаунт? Войдите
            </Link>
          </div>
        </div>

        <p className="text-center text-gray-400 text-xs mt-6">
          Пульс.Старт - ваш ежедневный финансовый опыт
        </p>
      </div>
    </div>
  )
}
