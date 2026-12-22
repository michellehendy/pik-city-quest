import { FileText, HelpCircle, LifeBuoy, LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthProvider'
import { Fold } from './Account'

const FAQ = ['xp', 'checkin', 'stamps', 'achievements', 'moments', 'data'] as const

/** Support: Help (FAQ + contact), Terms, Privacy Policy, Logout. The official legal / support links have not been supplied by PTB yet. */
export function Support() {
  const { t } = useTranslation(); const { signOut } = useAuth(); const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  const [faq, setFaq] = useState<string | null>(null)
  const tog = (k: string) => setOpen(open === k ? null : k)
  const pending = <p className="rounded-xl bg-sand/40 px-3 py-2 text-xs font-semibold text-ink">{t('support.pending')}</p>
  return (
    <ul className="space-y-2">
      <Fold id="help" icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />} title={t('support.help')} open={open === 'help'} onToggle={() => tog('help')}>
        <ul className="space-y-1.5">
          {FAQ.map((k) => (
            <li key={k} className="rounded-xl bg-surface">
              <button type="button" aria-expanded={faq === k} onClick={() => setFaq(faq === k ? null : k)} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-bold text-ink">{t(`support.faq.${k}.q`)}<span aria-hidden="true" className="text-primary">{faq === k ? '−' : '+'}</span></button>
              {faq === k && <p className="px-3 pb-3 text-sm text-ink-muted">{t(`support.faq.${k}.a`)}</p>}
            </li>
          ))}
        </ul>
        <div className="rounded-xl bg-surface p-3"><p className="flex items-center gap-1.5 text-sm font-extrabold text-ink"><LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" />{t('support.contact')}</p><div className="mt-1.5">{pending}</div></div>
      </Fold>
      <Fold id="terms" icon={<FileText className="h-5 w-5" aria-hidden="true" />} title={t('support.terms')} open={open === 'terms'} onToggle={() => tog('terms')}>{pending}</Fold>
      <Fold id="policy" icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />} title={t('support.policy')} open={open === 'policy'} onToggle={() => tog('policy')}>{pending}</Fold>
      <li><button type="button" onClick={async () => { await signOut(); navigate('/', { replace: true }) }} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 text-left shadow-sm ring-1 ring-line"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-aqua/25 text-primary"><LogOut className="h-5 w-5" aria-hidden="true" /></span><span className="flex-1 text-sm font-extrabold text-ink">{t('common.logout')}</span></button></li>
    </ul>
  )
}
