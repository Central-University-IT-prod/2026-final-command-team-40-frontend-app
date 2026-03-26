import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface Props {
  value: number
  className?: string
  suffix?: string
  duration?: number
}

export default function AnimatedCounter({ value, className = '', suffix = '', duration = 600 }: Props) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    const prev = prevRef.current
    if (prev === value) return
    prevRef.current = value

    setFlash(true)
    const diff = value - prev
    const steps = Math.min(Math.abs(diff), 30)
    const stepDuration = duration / steps
    let step = 0

    const interval = setInterval(() => {
      step++
      const progress = step / steps
      const eased = 1 - Math.pow(1 - progress, 3) // easeOutCubic
      setDisplay(Math.round(prev + diff * eased))
      if (step >= steps) {
        clearInterval(interval)
        setDisplay(value)
        setTimeout(() => setFlash(false), 300)
      }
    }, stepDuration)

    return () => clearInterval(interval)
  }, [value, duration])

  return (
    <motion.span
      className={className}
      animate={flash ? { scale: [1, 1.15, 1] } : {}}
      transition={{ duration: 0.3 }}
    >
      {display.toLocaleString('ru-RU')}{suffix}
    </motion.span>
  )
}
