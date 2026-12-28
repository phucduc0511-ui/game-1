import { useState } from 'react';
import { formatCareerDate } from '@core/index';
import type { GameCatalog, NicheId, RunState } from '@game-types/index';
import {
  GRADE_BADGE_STYLE,
  NICHE_VISUAL_META,
  NicheGlyph,
  PlatformBadge,
  formatCompactNumber,
} from '@ui/components/SimsIcon';

interface MonthlyLogFeedProps {
  readonly runState: RunState;
  readonly catalog: GameCatalog;
  readonly onClose: () => void;
}

export function MonthlyLogFeed({ runState, catalog, onClose }: MonthlyLogFeedProps) {
  const [tab, setTab] = useState<'channel' | 'clips' | 'logs'>('channel');
  const { creator } = runState;

  const ytSubs = creator.channel.subscribersByPlatform.youtube;
  const ttSubs = creator.channel.subscribersByPlatform.tiktok;
  const ytTarget =
    catalog.platforms.find((p) => p.id === 'youtube')?.monetizationThreshold ?? 650;
  const ttTarget =
    catalog.platforms.find((p) => p.id === 'tiktok')?.monetizationThreshold ?? 6_500;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#1A2B3C]/45 p-2 backdrop-blur-[2px]">
      <div className="sims-panel animate-sheet-up flex max-h-[88dvh] w-full max-w-[420px] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6EEF6] px-4 py-3">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#1D72C8]">
              Thống Kê Kênh, Clip &amp; Nhật Ký
            </h2>
            <p className="text-[11px] text-[#5A6E82]">
              Tổng View: {formatCompactNumber(creator.channel.totalViews)} · Tổng Thu: $
              {creator.finances.totalRevenue.toLocaleString('vi-VN')}
            </p>
          </div>
          <button
            type="button"
            id="btn-close-log-feed"
            onClick={onClose}
            className="sims-btn-ghost rounded-xl px-2.5 py-1 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-[#E6EEF6] bg-[#F4F7FA] px-3 py-2">
          <button
            type="button"
            id="tab-feed-channel"
            onClick={() => setTab('channel')}
            className={`rounded-xl py-1.5 text-xs font-extrabold ${
              tab === 'channel'
                ? 'bg-[#1D72C8] text-white'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Chỉ Số Kênh
          </button>
          <button
            type="button"
            id="tab-feed-clips"
            onClick={() => setTab('clips')}
            className={`rounded-xl py-1.5 text-xs font-extrabold ${
              tab === 'clips'
                ? 'bg-[#1D72C8] text-white'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Clip ({runState.recentContent.length})
          </button>
          <button
            type="button"
            id="tab-feed-logs"
            onClick={() => setTab('logs')}
            className={`rounded-xl py-1.5 text-xs font-extrabold ${
              tab === 'logs'
                ? 'bg-[#1D72C8] text-white'
                : 'border border-[#DCE4EE] bg-white text-[#5A6E82]'
            }`}
          >
            Nhật Ký
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'channel' && (
            <>
              {/* Monetization Gates */}
              <div className="sims-panel-soft space-y-2.5 p-3">
                <div className="text-xs font-extrabold text-[#1A2B3C]">
                  Tiến Độ Bật Kiếm Tiền (Monetization)
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <PlatformBadge platform="youtube" />
                    <span className="font-bold text-[#1A2B3C]">
                      {ytSubs.toLocaleString('vi-VN')} / {ytTarget.toLocaleString('vi-VN')} Sub{' '}
                      {creator.channel.monetizedPlatforms.youtube && (
                        <strong className="text-[#46B94E]">✓ Đã bật</strong>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E1EAF3]">
                    <div
                      className="h-full rounded-full bg-[#C95B3C]"
                      style={{ width: `${Math.min(100, (ytSubs / ytTarget) * 100)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <PlatformBadge platform="tiktok" />
                    <span className="font-bold text-[#1A2B3C]">
                      {ttSubs.toLocaleString('vi-VN')} / {ttTarget.toLocaleString('vi-VN')} Flw{' '}
                      {creator.channel.monetizedPlatforms.tiktok && (
                        <strong className="text-[#46B94E]">✓ Đã bật</strong>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E1EAF3]">
                    <div
                      className="h-full rounded-full bg-[#2F7D95]"
                      style={{ width: `${Math.min(100, (ttSubs / ttTarget) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Core Fans & Reputation */}
              <div className="grid grid-cols-3 gap-2">
                <div className="sims-panel-soft p-2.5 text-center">
                  <div className="text-[10px] font-bold text-[#5A6E82]">Fan Cứng</div>
                  <div className="mt-0.5 text-sm font-extrabold text-[#2F7D95]">
                    {formatCompactNumber(creator.channel.coreFans)}
                  </div>
                </div>
                <div className="sims-panel-soft p-2.5 text-center">
                  <div className="text-[10px] font-bold text-[#5A6E82]">Uy Tín Nhãn</div>
                  <div className="mt-0.5 text-sm font-extrabold text-[#1D72C8]">
                    {creator.channel.brandReputation}/100
                  </div>
                </div>
                <div className="sims-panel-soft p-2.5 text-center">
                  <div className="text-[10px] font-bold text-[#5A6E82]">Đề Xuất</div>
                  <div className="mt-0.5 text-sm font-extrabold text-[#46B94E]">
                    {creator.channel.algorithmTrust}/100
                  </div>
                </div>
              </div>

              {/* Niche Mastery */}
              <div className="sims-panel-soft p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#1A2B3C]">
                  <span>Độ Thông Thạo Ngành (Mastery)</span>
                  <span className="text-[10px] font-semibold text-[#5A6E82]">
                    &gt;=25 ghép Đa ngành · &gt;=50 tính Di Sản
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {runState.unlockedNiches.map((nicheId: NicheId) => {
                    const val = creator.nicheMastery[nicheId] ?? 0;
                    return (
                      <div
                        key={nicheId}
                        className="flex items-center gap-2 rounded-xl border border-[#DCE4EE] bg-white p-2"
                      >
                        <NicheGlyph niche={nicheId} size={26} />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between text-[11px] font-bold">
                            <span className="truncate">{NICHE_VISUAL_META[nicheId].shortName}</span>
                            <span className="text-[#1D72C8]">{val}</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E6EEF6]">
                            <div
                              className="h-full rounded-full bg-[#46B94E]"
                              style={{ width: `${Math.min(100, val)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Development Cards */}
              {creator.activeDevelopmentCardIds.length > 0 && (
                <div className="sims-panel-soft p-3">
                  <div className="mb-1.5 text-xs font-extrabold text-[#1A2B3C]">
                    Thẻ Phát Triển Đang Sở Hữu ({creator.activeDevelopmentCardIds.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {creator.activeDevelopmentCardIds.map((cardId) => {
                      const def = catalog.developmentCards.find((c) => c.id === cardId);
                      return (
                        <span
                          key={cardId}
                          className="rounded-full border border-[#D89B62] bg-[#FFF8EB] px-2.5 py-0.5 text-[11px] font-bold text-[#9A5B1A]"
                        >
                          ✦ {def?.name ?? cardId}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'clips' &&
            (runState.recentContent.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#5A6E82]">
                Chưa có video nào được xuất bản. Hãy bấm vào Bàn Quay để ra mắt clip đầu tay!
              </p>
            ) : (
              runState.recentContent.map((clip) => {
                const badge = GRADE_BADGE_STYLE[clip.grade];
                return (
                  <div key={clip.id} className="sims-panel-soft flex items-center gap-3 p-3">
                    <div
                      className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border-2 font-extrabold"
                      style={{
                        backgroundColor: badge.bg,
                        color: badge.text,
                        borderColor: badge.border,
                      }}
                    >
                      <span className="text-sm leading-none">{clip.grade}</span>
                      <span className="text-[9px]">{clip.qualityScore}đ</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#1A2B3C]">
                          {NICHE_VISUAL_META[clip.primaryNiche].shortName}
                          {clip.secondaryNiche
                            ? ` + ${NICHE_VISUAL_META[clip.secondaryNiche].shortName}`
                            : ''}
                        </span>
                        <PlatformBadge platform={clip.platform} />
                        {clip.isViral && (
                          <span className="rounded-full bg-[#FCECE7] px-1.5 py-0.5 text-[9px] font-extrabold text-[#C95B3C]">
                            🔥 VIRAL
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] font-semibold text-[#5A6E82]">
                        {formatCompactNumber(clip.views)} view · +
                        {formatCompactNumber(clip.newSubscribers)} sub · +${clip.revenue}
                      </div>
                    </div>
                  </div>
                );
              })
            ))}

          {tab === 'logs' &&
            runState.logs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[#E2EAF3] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <span className="font-extrabold text-[#1D72C8]">
                  [{formatCareerDate(entry.month, entry.day).label}]
                </span>{' '}
                <span className="text-[#1A2B3C]">{entry.message}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
