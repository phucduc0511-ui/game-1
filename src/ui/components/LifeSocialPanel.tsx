import {
  BALANCE,
  REST_OPTIONS,
  SIDE_GIG,
  getFamilyLoanAmount,
} from '@core/index';
import type {
  GameAction,
  GameCatalog,
  RelationshipId,
  RunState,
} from '@game-types/index';
import { RELATIONSHIP_LABELS } from '@ui/components/SimsIcon';

interface LifeSocialPanelProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onDispatch: (action: GameAction) => void;
  readonly onClose: () => void;
}

export function LifeSocialPanel({
  runState,
  catalog,
  onDispatch,
  onClose,
}: LifeSocialPanelProps) {
  const { creator, currentMonth, actionPointsRemaining } = runState;
  const canRetire = currentMonth >= catalog.config.minRetireMonth;
  const isMilestoneReached = currentMonth >= catalog.config.careerMilestoneMonths;
  const canStudentQuitEarly = currentMonth >= BALANCE.life.studentEarlyQuitMonth;
  const basicRest = REST_OPTIONS.find((r) => r.id === 'basic_rest') ?? REST_OPTIONS[0]!;
  const wellnessRest = REST_OPTIONS.find((r) => r.id === 'wellness_day') ?? REST_OPTIONS[1]!;
  const nextFamilyLoanAmount = getFamilyLoanAmount(creator.finances.familyLoansUsed);

  const employmentBadge =
    creator.employmentStatus === 'student'
      ? {
          title: 'Sinh viên Đại học (Đang đi học)',
          desc: `Tốn 1 AP học tập mỗi tháng, tự tốt nghiệp sau Tháng 36. Đang được giảm 25% học phí Kỹ năng.`,
        }
      : creator.employmentStatus === 'office_worker'
        ? {
            title: 'Nhân viên Văn phòng (8 tiếng/ngày)',
            desc: `Nhận lương cứng +$${creator.finances.monthlySalary}/tháng nhưng chiếm 1 AP & +6 Stress/tháng.`,
          }
        : {
            title: 'Content Creator Toàn Thời Gian (Full-time)',
            desc: 'Sở hữu trọn vẹn 3 AP mỗi tháng để tự do sản xuất nội dung và phát triển kênh.',
          };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/45 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[88dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Đời Sống, Công Việc &amp; Quan Hệ Xã Hội
            </h2>
            <p className="text-[11px] text-[#5A6E82]">
              Còn {actionPointsRemaining} AP khả dụng trong tháng này
            </p>
          </div>
          <button
            type="button"
            id="btn-close-life-panel"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {/* 1. Career / Day Job Status */}
          <section className="sims-panel-soft p-3">
            <div className="text-xs font-extrabold text-[#1A2B3C]">{employmentBadge.title}</div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#5A6E82]">
              {employmentBadge.desc}
            </p>
            {creator.employmentStatus !== 'full_time_creator' && (
              <button
                type="button"
                id="btn-quit-day-job"
                disabled={creator.employmentStatus === 'student' && !canStudentQuitEarly}
                onClick={() => onDispatch({ type: 'QUIT_DAY_JOB' })}
                className="sims-btn-blue mt-2.5 w-full rounded-xl py-2 text-xs font-extrabold"
              >
                {creator.employmentStatus === 'student'
                  ? canStudentQuitEarly
                    ? 'Bảo lưu / Nghỉ sớm sang Creator Full-time (0 AP)'
                    : `🔒 Bảo lưu sang Full-time (Mở từ Tháng ${BALANCE.life.studentEarlyQuitMonth})`
                  : 'Nộp đơn Nghỉ việc sang Creator Full-time (0 AP)'}
              </button>
            )}
          </section>

          {/* 2. Rest & Side Gig Quick Actions */}
          <section className="space-y-2">
            <div className="text-xs font-extrabold text-[#1A2B3C]">
              Chăm Sóc Sức Khỏe &amp; Làm Thêm
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                id="btn-rest-basic"
                disabled={actionPointsRemaining < basicRest.apCost}
                onClick={() =>
                  onDispatch({ type: 'REST', payload: { option: 'basic_rest' } })
                }
                className="sims-btn-ghost flex flex-col items-start rounded-xl p-2.5 text-left"
              >
                <span className="text-xs font-extrabold text-[#1D72C8]">🛏️ Ngủ Bù Ở Trọ</span>
                <span className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
                  {basicRest.apCost} AP · Miễn phí · Hồi Energy &amp; giảm Stress
                </span>
              </button>

              <button
                type="button"
                id="btn-rest-wellness"
                disabled={
                  actionPointsRemaining < wellnessRest.apCost ||
                  creator.finances.cash < wellnessRest.cashCost
                }
                onClick={() =>
                  onDispatch({ type: 'REST', payload: { option: 'wellness_day' } })
                }
                className="sims-btn-ghost flex flex-col items-start rounded-xl p-2.5 text-left"
              >
                <span className="text-xs font-extrabold text-[#46B94E]">🌿 Ngày Chữa Lành</span>
                <span className="mt-0.5 text-[10px] font-semibold text-[#5A6E82]">
                  {wellnessRest.apCost} AP · ${wellnessRest.cashCost} · Hồi mạnh Sức khỏe &amp; Tinh thần
                </span>
              </button>
            </div>

            <button
              type="button"
              id="btn-side-gig"
              disabled={actionPointsRemaining < SIDE_GIG.apCost}
              onClick={() => onDispatch({ type: 'SIDE_GIG' })}
              className="sims-btn-warm flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-extrabold"
            >
              <span>💼 {SIDE_GIG.label} ({SIDE_GIG.apCost} AP)</span>
              <span>+${SIDE_GIG.payout} Tiền mặt</span>
            </button>
          </section>

          {/* 3. Three Relationships (Hearts) */}
          <section className="space-y-2.5">
            <div className="text-xs font-extrabold text-[#1A2B3C]">
              3 Mối Quan Hệ Xã Hội (0–100)
            </div>
            {(['family', 'friends', 'partner_collab'] as ReadonlyArray<RelationshipId>).map(
              (relId) => {
                const meta = RELATIONSHIP_LABELS[relId];
                const score = creator.relationships[relId];
                const actionDef = catalog.socialActions.find((a) => a.relationship === relId);
                return (
                  <div key={relId} className="sims-panel-soft p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1A2B3C]">
                        ♥ {meta.name}
                      </span>
                      <span
                        className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold border border-[#DCE4EE]"
                        style={{ color: meta.color }}
                      >
                        {score}/100
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E3ECF5]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${score}%`, backgroundColor: meta.color }}
                      />
                    </div>
                    <p className="mt-1 text-[10px] font-medium text-[#5A6E82]">{meta.perkHint}</p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        id={`btn-socialize-${relId}`}
                        disabled={
                          actionPointsRemaining < (actionDef?.apCost ?? 1) ||
                          creator.finances.cash < (actionDef?.cashCost ?? 0)
                        }
                        onClick={() =>
                          onDispatch({ type: 'SOCIALIZE', payload: { relationship: relId } })
                        }
                        className="sims-btn-blue flex-1 rounded-xl px-3 py-1.5 text-[11px] font-bold"
                      >
                        {actionDef?.label ?? 'Dành thời gian'} ({actionDef?.apCost ?? 1} AP · $
                        {actionDef?.cashCost ?? 0})
                      </button>

                      {relId === 'family' && (
                        <button
                          type="button"
                          id="btn-borrow-family"
                          disabled={score < BALANCE.life.familySupportThreshold}
                          onClick={() => onDispatch({ type: 'BORROW_FROM_FAMILY' })}
                          className="sims-btn-green rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
                          title={`Yêu cầu Gia đình >= ${BALANCE.life.familySupportThreshold}`}
                        >
                          Mượn Vốn (+${nextFamilyLoanAmount})
                        </button>
                      )}
                    </div>
                  </div>
                );
              },
            )}
          </section>

          {/* 4. Voluntary Retirement */}
          <section className="border-t border-[#E6EEF6] pt-3">
            <button
              type="button"
              id="btn-retire-run"
              disabled={!canRetire}
              onClick={() => onDispatch({ type: 'RETIRE_RUN' })}
              className="sims-btn-ghost w-full rounded-xl py-2.5 text-xs font-extrabold text-[#2F7D95]"
            >
              {isMilestoneReached
                ? '🏆 Giải Nghệ & Truyền Nghề (Đã mở Thưởng Lớn Mốc 5 Năm!)'
                : canRetire
                  ? '🎓 Giải Nghệ & Truyền Nghề Sớm (Tổng kết Điểm Di Sản)'
                  : `🔒 Giải Nghệ & Truyền Nghề (Mở từ Tháng ${catalog.config.minRetireMonth})`}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
