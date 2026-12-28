import { describe, expect, it } from 'vitest';
import { GAME_CATALOG } from '../data/catalog';
import { FIXED_EDIT_BLOCKS, SCENE_SHAPES } from '../data/blocks';
import { CARD_EFFECTS, DEVELOPMENT_CARDS, RANDOM_EVENTS, STUDIO_INCIDENTS } from '../data/cardsAndEvents';
import { BACKGROUNDS, BOOKING_TEMPLATES, REST_OPTIONS, SOCIAL_ACTIONS } from '../data/lifeSim';
import { META_UPGRADES } from '../data/metaUpgrades';
import { NICHES, TALENTS, TREND_TOPICS } from '../data/niches';
import { PLATFORMS } from '../data/platforms';
import { COURSES, ENVIRONMENTS, EQUIPMENT, SUPPLY_OPTIONS } from '../data/upgrades';

function expectUniqueIds(ids: ReadonlyArray<string>): void {
  expect(new Set(ids).size).toBe(ids.length);
}

describe('Sprint 1 static catalog', () => {
  it('has 8 niches: 4 base + 4 unlockable, and 5 talents', () => {
    expect(NICHES).toHaveLength(8);
    expect(NICHES.filter((n) => n.unlockedByDefault).map((n) => n.id)).toEqual([
      'gaming',
      'mukbang',
      'travel',
      'review',
    ]);
    expect(TALENTS).toHaveLength(5);
    expectUniqueIds(NICHES.map((n) => n.id));
    for (const niche of NICHES) {
      expect(TREND_TOPICS[niche.id].length).toBeGreaterThan(0);
      expect(niche.favoredTalents.length).toBeGreaterThan(0);
    }
  });

  it('defines platform monetization gates (YouTube 650, TikTok 6.500)', () => {
    const byId = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));
    expect(byId.youtube?.monetizationThreshold).toBe(650);
    expect(byId.tiktok?.monetizationThreshold).toBe(6_500);
  });

  it('has 3 backgrounds, 3 social actions and 2 rest options', () => {
    expect(BACKGROUNDS.map((b) => b.id)).toEqual(['student', 'office_worker', 'freelancer']);
    const student = BACKGROUNDS.find((b) => b.id === 'student');
    expect(student?.graduationMonth).toBe(36);
    expect(student?.courseCostMultiplier).toBe(0.75);
    expect(BACKGROUNDS.find((b) => b.id === 'office_worker')?.monthlyStressDelta).toBe(6);
    expect(BACKGROUNDS.find((b) => b.id === 'freelancer')?.reservedApPerMonth).toBe(0);
    expect(SOCIAL_ACTIONS.map((s) => s.relationship).sort()).toEqual(['family', 'friends', 'partner_collab']);
    expect(REST_OPTIONS.map((r) => r.id)).toEqual(['basic_rest', 'wellness_day']);
  });

  it('has both clean and risky booking templates with valid block sizes', () => {
    expect(BOOKING_TEMPLATES.some((b) => b.riskTier === 'clean')).toBe(true);
    expect(BOOKING_TEMPLATES.some((b) => b.riskTier === 'risky')).toBe(true);
    expectUniqueIds(BOOKING_TEMPLATES.map((b) => b.templateId));
    for (const b of BOOKING_TEMPLATES) {
      expect([1, 2]).toContain(b.blockHeight);
      expect(b.blockWidth).toBe(2);
      if (b.riskTier === 'risky') expect(b.backlashChance).toBeGreaterThan(0);
      else expect(b.backlashChance).toBe(0);
    }
  });

  it('has 8 courses, 16 equipment entries, 3 supplies and 4 environments', () => {
    expect(COURSES).toHaveLength(8);
    expectUniqueIds(COURSES.map((c) => c.id));
    expect(EQUIPMENT).toHaveLength(16);
    expect(SUPPLY_OPTIONS.map((s) => s.tier)).toEqual(['budget', 'standard', 'premium']);
    expect(ENVIRONMENTS.map((e) => e.tier)).toEqual([0, 1, 2, 3]);
    for (let i = 1; i < ENVIRONMENTS.length; i += 1) {
      expect(ENVIRONMENTS[i]!.monthlyUpkeep).toBeGreaterThan(ENVIRONMENTS[i - 1]!.monthlyUpkeep);
      expect(ENVIRONMENTS[i]!.qualityCap).toBeGreaterThan(ENVIRONMENTS[i - 1]!.qualityCap);
    }
  });

  it('has fixed edit blocks and scene shapes with normalized shapes', () => {
    expect(FIXED_EDIT_BLOCKS.length).toBeGreaterThanOrEqual(6);
    expectUniqueIds(FIXED_EDIT_BLOCKS.map((b) => b.id));
    expect(FIXED_EDIT_BLOCKS.some((b) => b.minEditingSkill === 0)).toBe(true);
    for (const shape of [...FIXED_EDIT_BLOCKS.map((b) => b.shape), ...SCENE_SHAPES.map((s) => s.shape)]) {
      expect(Math.min(...shape.map((c) => c.row))).toBe(0);
      expect(Math.min(...shape.map((c) => c.col))).toBe(0);
    }
  });

  it('has 12 development cards (each with an effect entry), 12 events and 10 incidents', () => {
    expect(DEVELOPMENT_CARDS).toHaveLength(12);
    expectUniqueIds(DEVELOPMENT_CARDS.map((c) => c.id));
    for (const card of DEVELOPMENT_CARDS) expect(CARD_EFFECTS[card.id]).toBeDefined();
    expect(RANDOM_EVENTS).toHaveLength(12);
    expectUniqueIds(RANDOM_EVENTS.map((e) => e.id));
    for (const event of RANDOM_EVENTS) {
      expect(event.choices.length).toBeGreaterThanOrEqual(2);
      expectUniqueIds(event.choices.map((c) => c.id));
    }
    expect(STUDIO_INCIDENTS).toHaveLength(10);
    for (const incident of STUDIO_INCIDENTS) {
      expect(incident.options).toHaveLength(3);
      expectUniqueIds(incident.options.map((o) => o.id));
    }
  });

  it('has 12 meta upgrades: 8 starter bonuses + 4 niche unlocks', () => {
    expect(META_UPGRADES).toHaveLength(12);
    expect(META_UPGRADES.filter((u) => u.category === 'starter_bonus')).toHaveLength(8);
    const unlocks = META_UPGRADES.filter((u) => u.category === 'niche_unlock');
    expect(unlocks.map((u) => u.unlocksNiche).sort()).toEqual(['cooking', 'education', 'lifestyle', 'podcast']);
    for (const u of unlocks) expect(u.maxLevel).toBe(1);
  });

  it('GAME_CATALOG wires every static list', () => {
    expect(GAME_CATALOG.niches).toBe(NICHES);
    expect(GAME_CATALOG.developmentCards).toHaveLength(12);
    expect(GAME_CATALOG.metaUpgrades).toHaveLength(12);
    expect(GAME_CATALOG.config.maxCareerMonths).toBe(60);
    expect(GAME_CATALOG.config.maxYears).toBe(5);
    expect(GAME_CATALOG.config.daysPerMonth).toBe(28);
    expect(GAME_CATALOG.meals?.length).toBeGreaterThanOrEqual(5);
    expect(GAME_CATALOG.filmingIncidents?.length).toBeGreaterThanOrEqual(10);
    expect(GAME_CATALOG.polyominoTemplates?.length).toBeGreaterThanOrEqual(15);
  });
});
