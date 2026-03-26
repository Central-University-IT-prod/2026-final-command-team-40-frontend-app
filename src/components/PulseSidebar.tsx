import { useState, useEffect } from 'react'
import { getLeaderboard, type LeaderboardUser } from '../api/users'
import { getAvatarUrl } from '../utils/avatar'

export default function PulseSidebar({ onLeaguesClick }: { onLeaguesClick?: () => void }) {
  const [leaders, setLeaders] = useState<LeaderboardUser[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getLeaderboard(5)
      .then(setLeaders)
      .catch((e) => console.error('[pulse] leaderboard error', e))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div
      className={`bg-white rounded-3xl p-5 shadow-sm${onLeaguesClick ? ' cursor-pointer hover:shadow-md transition-shadow' : ''}`}
      onClick={onLeaguesClick}
    >
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex items-center justify-between">
        Топ FinIndex
        {onLeaguesClick && (
          <svg className="w-4 h-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        )}
      </h3>
      {loading ? (
        <div className="flex justify-center py-4">
          <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
        </div>
      ) : leaders.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-2">Пока нет данных</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {leaders.map((u, i) => {
            const name = u.username || u.phone || '—'
            return (
              <div key={u.id} className="flex items-center gap-2.5">
                <span className="text-xs text-gray-300 w-4 text-right font-medium">{i + 1}</span>
                <img src={getAvatarUrl(u.id)} alt="" className="w-7 h-7 rounded-full" />
                <span className="text-sm text-text flex-1 truncate">{name}</span>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  <span className="text-xs font-semibold text-dark">{u.experience}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
