import type { DevelopmentCardDefinition, GameAction, PendingDevelopmentDraft } from '@game-types/index';
import { PlumbobIcon } from '@ui/components/SimsIcon';

interface DevelopmentCardModalProps {
  readonly draft: PendingDevelopmentDraft;
  readonly onDispatch: (action: GameAction) => void;
}

const RARITY_STYLES: Record<
  DevelopmentCardDefinition['rarity'],
  { readonly label: string; readonly border: string; readonly badgeBg: string; readonly badgeText: string }
> = {
  common: {
    label: 'Phổ Biến',
    border: '#B8D4F0',
    badgeBg: '#EAF3FC',
    badgeText: '#1D72C8',
  },
  rare: {
    label: 'Hiếm',
    border: '#99C9D6',
    badgeBg: '#E9F6FA',
    badgeText: '#2F7D95',
  },
  epic: {
    label: 'Sử Thi',
    border: '#E5B98A',
    badgeBg: '#FFF4E5',
    badgeText: '#A8611B',
  },
};

export function DevelopmentCardModal({ draft, onDispatch }: DevelopmentCardModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/55 p-3 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[90dvh] w-full max-w-[410px] flex-col overflow-hidden">
        <div className="border-b border-[#E6EEF6] bg-gradient-to-r from-[#EFFAF0] to-[#EAF3FC] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <PlumbobIcon className="h-6 w-6" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#2B8A32]">
              Rút Thẻ Phát Triển · Chọn 1 Trong 3
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#1A2B3C]">{draft.reason}</p>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {draft.choices.map((card) => {
            const style = RARITY_STYLES[card.rarity];
            return (
              <div
                key={card.id}
                className="flex flex-col justify-between rounded-2xl bg-white p-3.5 shadow-xs transition hover:shadow-md"
                style={{ border: `2px solid ${style.border}` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                      style={{ backgroundColor: style.badgeBg, color: style.badgeText }}
                    >
                      {style.label} · {card.badge}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-extrabold text-[#1A2B3C]">{card.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#5A6E82]">{card.description}</p>
                </div>

                <button
                  type="button"
                  id={`btn-pick-card-${card.id}`}
                  onClick={() =>
                    onDispatch({
                      type: 'PICK_DEVELOPMENT_CARD',
                      payload: { cardId: card.id },
                    })
                  }
                  className="sims-btn-green mt-3 w-full rounded-xl py-2 text-xs font-extrabold"
                >
                  Chọn Thẻ Này ▶
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
