import type { ActiveRandomEvent, BookingOffer, GameAction } from '@game-types/index';

interface EventAndBookingModalProps {
  readonly pendingEvent: ActiveRandomEvent | null;
  readonly pendingBooking: BookingOffer | null;
  readonly onDispatch: (action: GameAction) => void;
}

export function EventAndBookingModal({
  pendingEvent,
  pendingBooking,
  onDispatch,
}: EventAndBookingModalProps) {
  if (pendingEvent) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/50 p-3 backdrop-blur-[2px]">
        <div className="sims-panel animate-sheet-up w-full max-w-[400px] overflow-hidden">
          <div className="border-b border-[#E6EEF6] bg-[#F4F7FA] px-4 py-3">
            <span className="inline-block rounded-full bg-[#EAF3FC] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Sự Kiện Đời Thực &amp; Nghề Nghiệp
            </span>
            <h2 className="mt-1 text-base font-extrabold text-[#1A2B3C]">{pendingEvent.title}</h2>
          </div>

          <div className="space-y-3 p-4">
            <p className="text-xs leading-relaxed text-[#485C70]">{pendingEvent.description}</p>

            <div className="space-y-2 pt-1">
              {pendingEvent.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  id={`btn-event-choice-${choice.id}`}
                  onClick={() =>
                    onDispatch({ type: 'RESOLVE_EVENT', payload: { choiceId: choice.id } })
                  }
                  className="sims-btn-ghost flex w-full flex-col items-start rounded-xl p-3 text-left"
                >
                  <span className="text-xs font-extrabold text-[#1D72C8]">{choice.label}</span>
                  <span className="mt-0.5 text-[11px] text-[#5A6E82]">{choice.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (pendingBooking) {
    const isRisky = pendingBooking.riskTier === 'risky';
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2B3C]/50 p-3 backdrop-blur-[2px]">
        <div className="sims-panel animate-sheet-up w-full max-w-[400px] overflow-hidden">
          <div
            className={`border-b px-4 py-3 ${
              isRisky
                ? 'border-[#F2CEC3] bg-[#FDF1ED]'
                : 'border-[#CEEBD0] bg-[#EFFAF0]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white ${
                  isRisky ? 'bg-[#C95B3C]' : 'bg-[#46B94E]'
                }`}
              >
                {isRisky ? '⚠️ Đề Nghị Booking Mạo Hiểm' : '✓ Đề Nghị Booking Sạch'}
              </span>
              <span className="text-xs font-extrabold text-[#1A2B3C]">
                Hạn Tháng {pendingBooking.expiresAtMonth}
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-extrabold text-[#1A2B3C]">
              {pendingBooking.sponsorName}
            </h2>
            <p className="text-xs font-semibold text-[#5A6E82]">{pendingBooking.title}</p>
          </div>

          <div className="space-y-3 p-4">
            <p className="text-xs leading-relaxed text-[#485C70]">{pendingBooking.description}</p>

            <div className="sims-panel-soft grid grid-cols-2 gap-2 p-3 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#5A6E82]">Cát-xê Tài Trợ</div>
                <div className="text-sm font-extrabold text-[#2B8A32]">
                  +${pendingBooking.payout.toLocaleString('vi-VN')}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#5A6E82]">
                  Kích Thước Trên Bảng Edit
                </div>
                <div className="text-sm font-extrabold text-[#B06C2A]">
                  Khối {pendingBooking.blockWidth}×{pendingBooking.blockHeight}
                </div>
              </div>
            </div>

            {isRisky && (
              <div className="rounded-xl border border-[#EFC5B8] bg-[#FDF2EE] px-3 py-2 text-[11px] font-semibold text-[#A53E21]">
                ⚠️ Cảnh báo: Có <strong>{Math.round(pendingBooking.backlashChance * 100)}%</strong>{' '}
                nguy cơ bị khán giả bóc phốt ({pendingBooking.reputationDeltaOnBacklash} Uy tín, +
                {pendingBooking.stressDeltaOnBacklash} Stress).
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                id="btn-booking-decline"
                onClick={() =>
                  onDispatch({ type: 'RESPOND_BOOKING', payload: { accept: false } })
                }
                className="sims-btn-ghost rounded-xl py-2.5 text-xs font-extrabold text-[#5A6E82]"
              >
                Từ Chối
              </button>
              <button
                type="button"
                id="btn-booking-accept"
                onClick={() =>
                  onDispatch({ type: 'RESPOND_BOOKING', payload: { accept: true } })
                }
                className={`${
                  isRisky ? 'sims-btn-warm' : 'sims-btn-green'
                } rounded-xl py-2.5 text-xs font-extrabold`}
              >
                Nhận Hợp Đồng
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
