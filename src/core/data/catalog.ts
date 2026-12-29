import type { GameCatalog } from '@game-types/index';
import { DEFAULT_GAME_CONFIG } from '../config';
import { FIXED_EDIT_BLOCKS, POLYOMINO_TEMPLATES } from './blocks';
import { DEVELOPMENT_CARDS, FILMING_INCIDENTS, RANDOM_EVENTS } from './cardsAndEvents';
import { COSMETIC_CATALOG } from './cosmetics';
import { FILMING_SESSIONS } from './filmingSessions';
import { BACKGROUNDS, SOCIAL_ACTIONS } from './lifeSim';
import { MEALS } from './meals';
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
  meals: MEALS,
  filmingIncidents: FILMING_INCIDENTS,
  polyominoTemplates: POLYOMINO_TEMPLATES,
  filmingSessions: FILMING_SESSIONS,
  cosmeticCatalog: COSMETIC_CATALOG,
};
