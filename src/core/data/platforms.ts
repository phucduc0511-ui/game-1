import type { PlatformDefinition, PlatformId } from '@game-types/index';

/**
 * TikTok & YouTube with Sprint 2A tuned monetization gates (~35% lower than Sprint 1
 * so players naturally unlock monetization within Year 1 of the 5-year career cap).
 */
export const PLATFORMS: ReadonlyArray<PlatformDefinition> = [
  {
    id: 'tiktok',
    name: 'TikTok',
    description: 'Video ngắn, dễ viral, bật Quỹ nhà sáng tạo khi đạt 6.500 Followers.',
    monetizationThreshold: 6_500,
    baseRpm: 6,
    viralBaseChance: 0.12,
    evergreenFactor: 0.1,
    editingWeight: 0.25,
    charismaWeight: 0.45,
    seoWeight: 0.3,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    description: 'Video dài, RPM cao & doanh thu thụ động bền; bật kiếm tiền khi đạt 650 Subscribers.',
    monetizationThreshold: 650,
    baseRpm: 25,
    viralBaseChance: 0.05,
    evergreenFactor: 0.6,
    editingWeight: 0.45,
    charismaWeight: 0.25,
    seoWeight: 0.3,
  },
];

const PLATFORM_BY_ID = new Map<PlatformId, PlatformDefinition>(PLATFORMS.map((p) => [p.id, p]));

export function getPlatform(id: PlatformId): PlatformDefinition {
  const platform = PLATFORM_BY_ID.get(id);
  if (!platform) throw new Error(`Unknown platform: ${id}`);
  return platform;
}
