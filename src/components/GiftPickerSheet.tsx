import { useId } from 'react'
import { X } from 'lucide-react'
import type { Gift } from '@/data/catalog'
import { fmt } from '@/lib/format'
import { CoinIcon } from './CoinIcon'
import { GiftArt } from './GiftArt'
import { PhoneDialog } from './PhoneDialog'
import { RarityBadge } from './RarityBadge'

export interface PickerItem {
  /** Уникальный id строки (для стеков — id@level); по умолчанию gift.id */
  id?: string
  gift: Gift
  /** Бейдж в правом верхнем углу плитки: «×2» и т.п. */
  badge?: string
  /** Строка вместо стоимости: «Ур. 2 · 16 000» */
  hint?: string
  disabled?: boolean
}

interface GiftPickerSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  subtitle?: string
  items: PickerItem[]
  selectedId?: string
  onSelect: (gift: Gift, item: PickerItem) => void
}

export function GiftPickerSheet({
  open,
  onOpenChange,
  title,
  subtitle,
  items,
  selectedId,
  onSelect,
}: GiftPickerSheetProps) {
  const titleId = useId()
  return (
    <PhoneDialog
      open={open}
      onOpenChange={onOpenChange}
      className="max-h-[82%]"
      labelledBy={titleId}
    >
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id={titleId}>
            {title}
          </h2>
          {subtitle ? <p className="sheet-subtitle">{subtitle}</p> : null}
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
        {items.length === 0 ? (
          <div className="picker-empty">Нет доступных подарков</div>
        ) : (
          <div className="gift-grid">
            {items.map((item) => {
              const key = item.id ?? item.gift.id
              const selected = key === selectedId
              return (
                <button
                  key={key}
                  type="button"
                  className={`gift-tile rarity-${item.gift.rarity} ${item.disabled ? 'pointer-events-none opacity-45' : ''}`}
                  data-selected={selected ? 'true' : undefined}
                  disabled={item.disabled}
                  onClick={() => {
                    onSelect(item.gift, item)
                    onOpenChange(false)
                  }}
                >
                  {item.badge ? <span className="gift-tile__badge">{item.badge}</span> : null}
                  <span className="block">
                    <GiftArt id={item.gift.id} alt={item.gift.name} className="gift-tile__art" />
                  </span>
                  <span className="gift-tile__name">{item.gift.name}</span>
                  <span className="gift-tile__meta">
                    {item.hint ? (
                      <span className="gift-tile__level">{item.hint}</span>
                    ) : (
                      <span className="gift-tile__value">
                        <CoinIcon size={11} />
                        {fmt(item.gift.value)}
                      </span>
                    )}
                  </span>
                  <RarityBadge rarity={item.gift.rarity} className="!px-1.5 !text-[11px]" />
                </button>
              )
            })}
          </div>
        )}
      </div>
    </PhoneDialog>
  )
}
