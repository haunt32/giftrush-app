import { useEffect, useId, useState } from 'react'
import { Download, Send, X } from 'lucide-react'
import { accentById, backgroundById } from '@/data/profileThemes'
import { CURRENT_USER, myRank } from '@/data/social'
import { fmt } from '@/lib/format'
import { renderShareCard } from '@/lib/shareCard'
import { haptic, hapticNotify } from '@/lib/telegram'
import { useGame } from '@/state/GameContext'
import { PhoneDialog } from './PhoneDialog'

interface ShareCardSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShareCardSheet({ open, onOpenChange }: ShareCardSheetProps) {
  const { state, featuredStacks, incomeRate, totalGifts, collectionValue, pushToast } = useGame()
  const titleId = useId()
  const [preview, setPreview] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const me = { balance: state.balance, points: state.pointsEarned }
  const rankCoins = myRank('coins', me)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    setLoading(true)
    setError(null)

    renderShareCard({
      name: CURRENT_USER.name,
      handle: CURRENT_USER.handle,
      balance: state.balance,
      points: state.pointsEarned,
      rankCoins: myRank('coins', me),
      rankPoints: myRank('points', me),
      totalGifts,
      collectionValue,
      incomeRate,
      featured: featuredStacks.map((stack) => ({
        gift: stack.gift,
        level: stack.level,
        count: stack.count,
      })),
      background: backgroundById(state.profile.bgId),
      accent: accentById(state.profile.accentId),
      designIndex: state.profile.designIndex,
    })
      .then((result) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(result)
        setBlob(result)
        setPreview(objectUrl)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Не удалось собрать карточку')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
    // Карточка собирается один раз при открытии листа.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const download = () => {
    if (!preview) return
    const link = document.createElement('a')
    link.href = preview
    link.download = 'giftrush-card.png'
    document.body.appendChild(link)
    link.click()
    link.remove()
    haptic('light')
    hapticNotify('success')
  }

  const share = async () => {
    if (!blob) return
    const text = `Моя коллекция GIFT RUSH: ${fmt(state.balance)} монет, ${fmt(state.pointsEarned)} очков, ${totalGifts} подарков. Место #${rankCoins} по монетам!`
    const file = new File([blob], 'giftrush-card.png', { type: 'image/png' })
    haptic('light')

    try {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'GIFT RUSH', text })
        return
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }

    download()
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* буфер обмена может быть недоступен */
    }
    hapticNotify('success')
    pushToast('Карточка сохранена, текст скопирован — отправьте в чат', 'success')
  }

  return (
    <PhoneDialog
      open={open}
      onOpenChange={onOpenChange}
      className="max-h-[92%]"
      labelledBy={titleId}
    >
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id={titleId}>
            Карточка профиля
          </h2>
          <p className="sheet-subtitle">1080 × 1350 · готова для отправки в чат</p>
        </div>
        <button
          type="button"
          className="icon-btn shrink-0"
          onClick={() => onOpenChange(false)}
          aria-label="Закрыть"
        >
          <X size={18} />
        </button>
      </div>

      <div className="sheet-body">
        <div className="share-frame">
          {preview ? (
            <img src={preview} alt="Карточка профиля GIFT RUSH" />
          ) : error ? (
            <div className="share-loading" style={{ color: 'var(--loss)' }}>
              {error}
            </div>
          ) : (
            <div className="share-loading">
              <span
                className="size-8 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--accent)]"
                aria-hidden="true"
              />
              <span>Собираем карточку…</span>
            </div>
          )}
        </div>

        <div className="share-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!blob || loading}
            onClick={share}
          >
            <Send size={16} /> В чат
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!preview || loading}
            onClick={download}
          >
            <Download size={16} /> Скачать PNG
          </button>
        </div>

        <p className="share-note">
          «В чат» использует системное окно «Поделиться» с готовым PNG. Если оно недоступно,
          карточка скачается, а текст для сообщения скопируется в буфер.
        </p>
      </div>
    </PhoneDialog>
  )
}
