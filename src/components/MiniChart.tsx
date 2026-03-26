interface Props {
  data: number[]
  className?: string
}

export default function MiniChart({ data, className = '' }: Props) {
  if (data.length < 2) return null

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const h = 40
  const w = 120
  const step = w / (data.length - 1)

  const points = data.map((v, i) => `${i * step},${h - ((v - min) / range) * (h - 4) - 2}`).join(' ')
  const isUp = data[data.length - 1] > data[0]
  const color = isUp ? '#1A1A1A' : '#9299A2'

  return (
    <div className={`inline-flex flex-col items-end ${className}`}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`text-[10px] font-medium mt-0.5 ${isUp ? 'text-dark' : 'text-gray-400'}`}>
        {isUp ? '+' : ''}{(((data[data.length - 1] - data[0]) / data[0]) * 100).toFixed(1)}%
      </span>
    </div>
  )
}
