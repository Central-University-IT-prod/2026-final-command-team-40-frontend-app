import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Logo from '../components/Logo'
import { motion } from 'framer-motion'

const HERO_IMAGE = '/hero-3d.png'

export default function LandingPage() {
  const { user, loading } = useAuth()

  if (user && !loading) {
    return <Navigate to="/app" replace />
  }

  return (
    <div className="fixed inset-0 bg-[#F5F5F5] font-sans flex flex-col overflow-hidden">

      {/* Текстура шума */}
      <div
        className="absolute inset-0 pointer-events-none z-0 opacity-[0.03]"
        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}
      />

      {/* Header */}
      <header className="relative z-50 shrink-0 h-14 sm:h-16 flex items-center px-4 sm:px-5 lg:px-10">
        <Logo />
      </header>

      {/* Main */}
      <main className="relative z-10 flex-1 flex flex-col items-center w-full min-h-0">

        <motion.div
          className="relative z-20 flex flex-col items-center text-center w-full max-w-4xl shrink-0 mt-auto px-5"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 className="text-[26px] sm:text-4xl lg:text-5xl font-bold text-gray-900 tracking-tight leading-[1.15] sm:leading-[1.1] mb-3 sm:mb-4">
            Финансовая грамотность <br className="hidden md:block" /> без скучных лекций
          </h1>
          <p className="text-gray-500 text-[13px] sm:text-[14px] lg:text-[16px] max-w-md sm:max-w-2xl mb-5 sm:mb-7 leading-relaxed">
            Выполняй короткие челленджи каждый день, прокачивай FinIndex и соревнуйся с другими в глобальных лигах
          </p>
          <Link to="/register">
            <button className="bg-[#FFDD2D] text-gray-900 font-semibold text-[14px] px-8 py-3.5 rounded-2xl hover:bg-[#F2D129] transition-colors duration-300 cursor-pointer shadow-sm active:scale-95">
              Начать бесплатно
            </button>
          </Link>
        </motion.div>

        <motion.div
          className="relative z-10 flex-1 w-full flex justify-center items-end min-h-0 mt-4 sm:mt-6 pointer-events-none"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <img
            src={HERO_IMAGE}
            alt="Pulse Start 3D"
            className="max-w-[320px] sm:max-w-[400px] lg:max-w-[480px] w-full h-auto max-h-full object-contain object-bottom"
          />
        </motion.div>

      </main>
    </div>
  )
}
