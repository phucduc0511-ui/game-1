import type { GameCatalog } from '@game-types/index';
import { DEFAULT_GAME_CONFIG } from '../config';
import { FIXED_EDIT_BLOCKS } from './blocks';
import { DEVELOPMENT_CARDS, RANDOM_EVENTS } from './cardsAndEvents';
import { BACKGROUNDS, SOCIAL_ACTIONS } from './lifeSim';
import { META_UPGRADES } from './metaUpgrades';
import { NICHES, TALENTS } from './niches';
import { PLATFORMS } from './platforms';
import { COURSES, ENVIRONMENTS, EQUIPMENT, SUPPLY_OPTIONS } from './upgrades';

/** Full static catalog exposed to the UI through `getCatalog()`. */
export const GAME_CATALOG: GameCatalog = {
  config: DEFAULT_GAME_CONFIG,
  backgrounds: BACKGROUNDS,
  platforms: PLATFORMS,
  niches: NICHES,
  talents: TALENTS,
  supplyOptions: SUPPLY_OPTIONS,
  courses: COURSES,
  equipment: EQUIPMENT,
  environments: ENVIRONMENTS,
  socialActions: SOCIAL_ACTIONS,
  fixedEditBlocks: FIXED_EDIT_BLOCKS,
  developmentCards: DEVELOPMENT_CARDS,
  events: RANDOM_EVENTS,
  metaUpgrades: META_UPGRADES,
};
