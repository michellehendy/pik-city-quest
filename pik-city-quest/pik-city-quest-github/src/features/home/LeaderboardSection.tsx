import { Crown, Medal, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UseQueryResult } from '@tanstack/react-query'
import type { LeaderboardEntry, LeaderboardPreview } from '../../types/home'
import { BG } from '../../brand/assets'
import { Avatar, linkText, PhotoBackdrop, QueryBoundary, Section, Skeleton, useLocalized } from './ui'

const PODIUM = {
  1: { h: 'h-24', tone: 'bg-gold text-ink', ring: 'ring-gold' },
  2: { h: 'h-16', tone: 'bg-aqua text-ink', ring: 'ring-aqua' },
  3: { h: 'h-12', tone: 'bg-sand text-ink', ring: 'ring-sand' },
} as const

function PodiumSlot({ e }: { e: LeaderboardEntry }) {
  const { t } = useTranslation()
  const { n } = useLocalized()
  const p = PODIUM[e.rank as 1 | 2 | 3]
  return (
    <li className="flex min-w-0 flex-1 flex-col items-center text-center">
      {e.rank === 1 && <Crown className="mb-0.5 h-5 w-5 text-gold" aria-hidden="true" />}
      <div className={`rounded-full ring-4 ${p.ring} ${e.isMe ? 'ring-offset-2 ring-offset-primary' : ''}`}><Avatar name={e.name} url={e.avatarUrl} size={e.rank === 1 ? 'h-16 w-16' : 'h-12 w-12'} /></div>
      <p className="mt-1 w-full truncate text-sm font-extrabold">{e.name}{e.isMe && <span className="ml-1 rounded bg-white px-1 text-[10px] text-primary">{t('home.board.you')}</span>}</p>
      <p className="text-[11px] text-white/90">{t('home.board.level', { level: e.level })}</p>
      <p className="text-xs font-extrabold">{n(e.xp)} XP</p>
      <div className={`mt-1 flex w-full items-start justify-center rounded-t-xl pt-1.5 text-lg font-extrabold ${p.h} ${p.tone}`}><span aria-label={t('home.board.rank', { rank: e.rank })} className="flex flex-col items-center leading-none">{e.rank === 1 ? <Trophy className="mb-0.5 h-5 w-5" aria-hidden="true" /> : <Medal className="mb-0.5 h-4 w-4" aria-hidden="true" />}{e.rank}</span></div>
    </li>
  )
}

export function LeaderboardSection({ board }: { board: UseQueryResult<LeaderboardPreview> }) {
  const { t } = useTranslation()
  const { n } = useLocalized()
  return (
    <Section id="lb-h" title={t('home.board.title')} sub={t('home.board.sub')}>
      <QueryBoundary query={board} skeleton={<Skeleton className="h-64" />}>
        {({ top, me }) => {
          const order = [top[1], top[0], top[2]].filter(Boolean) // 2nd, 1st, 3rd
          return (
            <>
              <div className="relative overflow-hidden rounded-3xl px-3 pt-4 text-primary-contrast shadow-lg">
                <PhotoBackdrop src={BG.fountainNight} x={50} y={50} overlay="bg-gradient-to-b from-primary/70 to-primary/95" />
                <ol className="relative flex items-end gap-2">{order.map((e) => <PodiumSlot key={e.userId} e={e} />)}</ol>
              </div>
              {me.rank > 3 && (
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-2 ring-primary">
                  <div className="text-center"><p className="text-[10px] font-extrabold tracking-wide text-primary">{t('home.board.yours')}</p><p className="text-2xl font-extrabold leading-none text-ink">#{me.rank}</p></div>
                  <Avatar name={me.name} url={me.avatarUrl} />
                  <div className="min-w-0 flex-1"><p className="truncate font-extrabold text-ink">{me.name}</p><p className="text-xs text-ink-muted">{t('home.board.level', { level: me.level })}</p></div>
                  <p className="text-sm font-extrabold text-ink">{n(me.xp)} XP</p>
                </div>
              )}
            </>
          )
        }}
      </QueryBoundary>
      <div className="mt-1 text-center"><Link to="/leaderboard" className={linkText}>{t('home.board.viewAll')}</Link></div>
    </Section>
  )
}
