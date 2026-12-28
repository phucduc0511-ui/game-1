import { DEFAULT_GAME_CONFIG, formatCareerDate } from '@core/index';
import type { RunEndReason, RunState, RunSummary } from '@game-types/index';
import {
  AVATAR_BY_MOOD,
  BACKGROUND_LABELS,
  NICHE_VISUAL_META,
  NicheGlyph,
  PlumbobIcon,
  STUDIO_SCENE_BY_TIER,
  formatCompactNumber,
  resolveEndReasonAvatar,
} from '@ui/components/SimsIcon';

interface EndOfRunScreenProps {
  readonly runState: RunState;
  readonly onCommitAndOpenLegacyShop: () => void;
}

const END_REASON_META: Record<
  RunEndReason,
  { readonly badge: string; readonly title: string; readonly desc: string; readonly accentBg: string }
> = {
  career_completed: {
    badge: '🏆 Huyền Thoại 5 Năm',
    title: 'Hoàn Thành Trọn Vẹn Sự Nghiệp!',
    desc: 'Bạn đã trụ vững suốt 5 năm (60 tháng) thăng trầm và trở thành tượng đài Content Creator truyền cảm hứng.',
    accentBg: '#46B94E',
  },
  retired_early: {
    badge: '🎓 Giải Nghệ & Truyền Nghề',
    title: 'Khép Lại Hành Trình Đúng Lúc!',
    desc: 'Bạn chủ động lui về hậu trường truyền lửa và để lại nền tảng vững chắc cho thế hệ kế tiếp.',
    accentBg: '#1D72C8',
  },
  bankruptcy: {
    badge: '💸 Khép Lại Sớm · Tài Chính',
    title: 'Phá Sản Giữa Đường Khởi Nghiệp',
    desc: 'Chi phí sinh hoạt và đầu tư vượt quá hạn mức chịu nợ. Kinh nghiệm xương máu này sẽ hóa thành Điểm Di Sản!',
    accentBg: '#C95B3C',
  },
  burnout: {
    badge: '🔥 Khép Lại Sớm · Tinh Thần',
    title: 'Kiệt Sức Tinh Thần (Burnout)',
    desc: 'Áp lực công việc và làm clip dồn dập khiến Stress chạm mốc 100. Kiếp sau hãy nhớ nghỉ ngơi và gặp gỡ người thân!',
    accentBg: '#C95B3C',
  },
  health_collapse: {
    badge: '❤️‍🩹 Khép Lại Sớm · Thể Chất',
    title: 'Suy Kiệt Sức Khỏe',
    desc: 'Cơ thể lên tiếng cảnh báo sau chuỗi ngày bào sức liên tục. Sức khỏe luôn là gốc rễ của sáng tạo bền lâu.',
    accentBg: '#C95B3C',
  },
};

export function EndOfRunScreen({
  runState,
  onCommitAndOpenLegacyShop,
}: EndOfRunScreenProps) {
  const fallbackSummary: RunSummary = {
    runNumber: runState.runNumber,
    creatorName: runState.creator.name,
    background: runState.creator.background,
    seed: runState.seed,
    endReason: 'retired_early',
    monthsSurvived: runState.currentMonth,
    peakSubscribers: runState.creator.channel.peakSubscribers,
    coreFans: runState.creator.channel.coreFans,
    totalViews: runState.creator.channel.totalViews,
    totalRevenue: runState.creator.finances.totalRevenue,
    finalCash: runState.creator.finances.cash,
    masteredNiches: [],
    legacyBreakdown: {
      fromSubscribers: 0,
      fromViews: 0,
      fromCoreFans: 0,
      fromMonthsSurvived: 1,
      fromMasteredNiches: 0,
      completionBonus: 0,
      totalAwarded: 5,
    },
  };

  const summary = runState.summary ?? fallbackSummary;
  const reasonMeta = END_REASON_META[summary.endReason];
  const avatarMood = resolveEndReasonAvatar(summary.endReason);
  const careerDate = formatCareerDate(summary.monthsSurvived);

  return (
    <div className="flex min-h-[100dvh] flex-col gap-3.5 bg-[#F4F7FA] px-3.5 pb-6 pt-3.5">
      {/* Hero Banner */}
      <section className="sims-panel overflow-hidden p-0">
        <div className="relative h-36 w-full">
          <img
            src={STUDIO_SCENE_BY_TIER[runState.creator.environmentTier]}
            alt="Phòng quay cuối kiếp"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2B3C]/85 via-[#1A2B3C]/35 to-transparent" />
          <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center gap-3">
            <img
              src={AVATAR_BY_MOOD[avatarMood]}
              alt={summary.creatorName}
              className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white object-cover shadow-md"
            />
            <div className="min-w-0 text-white">
              <span
                className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                style={{ backgroundColor: reasonMeta.accentBg }}
              >
                {reasonMeta.badge}
              </span>
              <h1 className="mt-1 truncate text-base font-extrabold">{reasonMeta.title}</h1>
              <p className="text-[11px] font-semibold text-white/85">
                Kiếp #{summary.runNumber} · {summary.creatorName} ({BACKGROUND_LABELS[summary.background]})
              </p>
            </div>
          </div>
        </div>

        <p className="px-4 py-3 text-xs leading-relaxed text-[#4A5E72]">{reasonMeta.desc}</p>
      </section>

      {/* Career Statistics */}
      <section className="sims-panel p-4">
        <h2 className="border-b border-[#E6EEF6] pb-2 text-xs font-extrabold uppercase tracking-wide text-[#1D72C8]">
          Thống Kê Sự Nghiệp
        </h2>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <StatCard
            label="Thời Gian Gắn Bó"
            value={`${summary.monthsSurvived} Tháng`}
            sub={careerDate.label}
          />
          <StatCard
            label="Đỉnh Cao Subscribers"
            value={formatCompactNumber(summary.peakSubscribers)}
            sub="Tổng YouTube + TikTok"
          />
          <StatCard
            label="Fan Cứng Trung Thành"
            value={formatCompactNumber(summary.coreFans)}
            sub="Cộng đồng cốt lõi"
          />
          <StatCard
            label="Tổng Lượt Xem & Thu"
            value={formatCompactNumber(summary.totalViews)}
            sub={`$${summary.totalRevenue.toLocaleString('vi-VN')}`}
          />
        </div>

        {/* Mastered Niches */}
        <div className="mt-3 border-t border-[#E6EEF6] pt-2.5">
          <div className="text-[11px] font-extrabold text-[#1A2B3C]">
            Ngành Đạt Thông Thạo (&gt;= 50 Mastery): {summary.masteredNiches.length}
          </div>
          {summary.masteredNiches.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {summary.masteredNiches.map((n) => (
                <span
                  key={n}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE0F0] bg-[#F4F7FA] px-2.5 py-1 text-xs font-bold text-[#1A2B3C]"
                >
                  <NicheGlyph niche={n} size={20} />
                  {NICHE_VISUAL_META[n].shortName}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-[#5A6E82]">
              Chưa có ngành nào chạm mốc 50 Mastery trong kiếp này.
            </p>
          )}
        </div>
      </section>

      {/* Legacy Point Breakdown */}
      <section className="sims-panel p-4">
        <div className="flex items-center justify-between border-b border-[#E6EEF6] pb-2">
          <div className="flex items-center gap-2">
            <PlumbobIcon className="h-6 w-6" />
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#2B8A32]">
              Bảng Quy Đổi Điểm Di Sản
            </h2>
          </div>
          <span className="rounded-full bg-[#E9F8EA] px-2.5 py-0.5 text-xs font-extrabold text-[#267A2D]">
            +{summary.legacyBreakdown.totalAwarded} Điểm
          </span>
        </div>

        <dl className="mt-2.5 space-y-1.5 text-xs">
          <BreakdownRow
            label="Từ số tháng trụ vững với nghề"
            val={summary.legacyBreakdown.fromMonthsSurvived}
          />
          <BreakdownRow
            label="Từ đỉnh cao Subscribers đạt được"
            val={summary.legacyBreakdown.fromSubscribers}
          />
          <BreakdownRow
            label="Từ tổng lượt View toàn sự nghiệp"
            val={summary.legacyBreakdown.fromViews}
          />
          <BreakdownRow
            label="Từ cộng đồng Fan cứng trung thành"
            val={summary.legacyBreakdown.fromCoreFans}
          />
          <BreakdownRow
            label="Từ các Ngành đạt thông thạo (>=50)"
            val={summary.legacyBreakdown.fromMasteredNiches}
          />
          <BreakdownRow
            label={`Thưởng cột mốc hoàn thành (Năm ${Math.round(DEFAULT_GAME_CONFIG.careerMilestoneMonths / 12)} / Năm ${DEFAULT_GAME_CONFIG.maxYears ?? Math.round(DEFAULT_GAME_CONFIG.maxCareerMonths / 12)})`}
            val={summary.legacyBreakdown.completionBonus}
          />
          <div className="flex items-center justify-between border-t border-[#DCE4EE] pt-2 text-sm font-extrabold text-[#1A2B3C]">
            <dt>Tổng Điểm Di Sản Nhận Được (Tối thiểu 5)</dt>
            <dd className="text-[#2B8A32]">+{summary.legacyBreakdown.totalAwarded}</dd>
          </div>
        </dl>
      </section>

      <button
        type="button"
        id="btn-commit-run-to-legacy"
        onClick={onCommitAndOpenLegacyShop}
        className="sims-btn-green w-full rounded-2xl py-3.5 text-sm font-extrabold uppercase tracking-wider"
      >
        NHẬN DI SẢN &amp; MỞ CÂY KẾ THỪA ▶
      </button>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  readonly label: string;
  readonly value: string;
  readonly sub: string;
}) {
  return (
    <div className="sims-panel-soft p-2.5">
      <div className="text-[10px] font-bold uppercase text-[#5A6E82]">{label}</div>
      <div className="mt-0.5 text-sm font-extrabold text-[#1A2B3C]">{value}</div>
      <div className="text-[10px] font-semibold text-[#2F7D95]">{sub}</div>
    </div>
  );
}

function BreakdownRow({ label, val }: { readonly label: string; readonly val: number }) {
  return (
    <div className="flex items-center justify-between text-[#4A5E72]">
      <dt>{label}</dt>
      <dd className="font-bold text-[#1A2B3C]">+{val}</dd>
    </div>
  );
}
