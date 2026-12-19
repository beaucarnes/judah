export type ToolId = 'shovel' | 'axe' | 'fork' | 'spoon';

export type BusinessId =
  | 'supermarket'
  | 'mining'
  | 'art'
  | 'lumber'
  | 'restaurant'
  | 'construction'
  | 'rocket'
  | 'megacorp';

export type BuildingId =
  | 'shed'
  | 'tool_shop'
  | 'supermarket'
  | 'mining'
  | 'art'
  | 'lumber'
  | 'restaurant'
  | 'construction'
  | 'rocket'
  | 'megacorp'
  | 'office_tower'
  | 'city_hall';

export type Dimension =
  | 'overworld'
  | 'interior'
  | 'skydrop'
  | 'backrooms'
  | 'syndicate_hq';

export type EndingId =
  // 4 Standard / Career Endings
  | 'millionaire'
  | 'billionaire'
  | 'master_painter'
  | 'master_builder'
  // 11 Secret Endings
  | 'trillionaire_ultimate'
  | 'willy_wonka_rocket'
  | 'santa_claus'
  | 'robber'
  | 'elon_musk'
  | 'shadow_syndicate'
  | 'mole_king'
  | 'time_traveler'
  | 'alien_overlord'
  | 'chef_supreme'
  | 'pirate_treasure';

export type SecretPathwayId =
  | 'shed_trapdoor'
  | 'world_edge_drop'
  | 'backrooms_secret_room'
  | 'syndicate_hq_gate'
  | 'alley_glitch_portal'
  | 'ufo_crop_circle'
  | 'kitchen_secret_vault'
  | 'pirate_cove_dock'
  | 'north_pole_chimney'
  | 'bank_heist_alley'
  | 'launchpad_console'
  | 'rooftop_jumppad_chain';

export interface ToolDef {
  id: ToolId;
  name: string;
  emoji: string;
  description: string;
  synergyBusiness: BusinessId;
  baseClickValue: number;
  baseUpgradeCost: number;
  color: string;
}

export interface BusinessDef {
  id: BusinessId;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  baseCost: number;
  baseIncomePerSec: number;
  costMultiplier: number;
  synergyTool?: ToolId;
  buildingId: BuildingId;
  accentColor: string;
  careerEnding?: EndingId;
  careerEndingLevel?: number;
}

export interface CustomBusiness {
  id: string;
  name: string;
  idea: string;
  emoji: string;
  level: number;
  baseIncomePerSec: number;
  totalFundingReceived: number;
  createdAt: number;
}

export type ShopCategory = 'upgrade' | 'helper' | 'defense' | 'secret';

export interface ShopItemDef {
  id: string;
  name: string;
  emoji: string;
  category: ShopCategory;
  description: string;
  cost: number;
  clickMultiplier?: number;
  passiveMultiplier?: number;
  flatPassiveBonus?: number;
  defensePower?: number;
  speedBonus?: number;
  secretClue?: string;
}

export interface CEODef {
  id: string;
  name: string;
  title: string;
  emoji: string;
  shirtColor: string;
  personality: string;
  greeting: string;
  minWealth: number;
  fundingMultiplier: number;
  baseFunding: number;
  cooldownSec: number;
  pitches: {
    label: string;
    style: 'bold' | 'smart' | 'creative';
    successMultiplier: number;
    response: string;
  }[];
}

export interface EndingDef {
  id: EndingId;
  title: string;
  subtitle: string;
  emoji: string;
  category: 'career' | 'secret';
  clue: string;
  badgeColor: string;
}

export interface SecretPathwayDef {
  id: SecretPathwayId;
  name: string;
  emoji: string;
  hint: string;
  rewardCash: number;
}

export type StandStyle =
  | 'burger'
  | 'lemonade'
  | 'pizza'
  | 'taco'
  | 'icecream'
  | 'coffee'
  | 'art'
  | 'tech';

export type IngredientId =
  | 'bun'
  | 'patty'
  | 'cheese'
  | 'lettuce'
  | 'tomato'
  | 'fries'
  | 'lemon'
  | 'sugar'
  | 'berries'
  | 'ice'
  | 'dough'
  | 'sauce'
  | 'pepperoni'
  | 'tortilla'
  | 'guac'
  | 'scoop'
  | 'chocolate'
  | 'sprinkles'
  | 'paint'
  | 'gadget';

export interface IngredientDef {
  id: IngredientId;
  name: string;
  emoji: string;
  costPerPack: number; // buys 5 units
  packSize: number;
  color: string;
}

export interface RecipeDef {
  id: string;
  standStyle: StandStyle;
  name: string;
  emoji: string;
  ingredients: IngredientId[];
  baseReward: number;
}

export interface PlacedStand {
  id: string;
  name: string;
  style: StandStyle;
  emoji: string;
  x: number;
  z: number;
  rotationY: number;
  level: number;
  rating: number; // 1.0 to 5.0 stars
  ordersServed: number;
  registerCash: number;
  createdAt: number;
  customBusinessId?: string;
}

export interface CustomerOrder {
  id: string;
  standId: string;
  customerName: string;
  recipeId: string;
  itemName: string;
  emoji: string;
  requiredIngredients: IngredientId[];
  reward: number;
  patienceSec: number;
  maxPatienceSec: number;
}

export interface SyndicateState {
  threatLevel: number; // 0 to 5
  defeatedCount: number;
  takenOver: boolean;
  activeAlert: boolean;
  lastAmbushTime: number;
}

export interface GameState {
  version: number;
  money: number;
  lifetimeEarnings: number;
  totalClicks: number;
  comboCount: number;
  comboMultiplier: number;
  activeTool: ToolId;
  toolLevels: Record<ToolId, number>; // 1 to 10
  businessLevels: Record<BusinessId, number>; // 0 = not owned yet
  customBusinesses: CustomBusiness[];
  purchasedItems: string[];
  unlockedEndings: EndingId[];
  discoveredPathways: SecretPathwayId[];
  ceoCooldowns: Record<string, number>; // timestamp ms when available again
  syndicate: SyndicateState;
  hasGoldenTicket: boolean;
  backroomsEscapes: number;
  buildingsVisited: BuildingId[];
  placedStands: PlacedStand[];
  ingredients: Record<IngredientId, number>;
  totalOrdersServed: number;
  soundEnabled: boolean;
  playTimeSec: number;
  lastSavedAt: number;
}

export interface WorldInteractable {
  id: string;
  type:
    | 'enter_building'
    | 'exit_building'
    | 'work_spot'
    | 'npc_ceo'
    | 'npc_shop'
    | 'npc_manager'
    | 'npc_registry'
    | 'secret_pathway'
    | 'golden_ticket'
    | 'backrooms_exit'
    | 'syndicate_core'
    | 'cash_crate'
    | 'serve_customer'
    | 'stand_register'
    | 'stand_restock';
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  buildingId?: BuildingId;
  toolId?: ToolId;
  ceoId?: string;
  businessId?: BusinessId;
  pathwayId?: SecretPathwayId;
  endingId?: EndingId;
  standId?: string;
  orderId?: string;
}

export interface PlayerTransform {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  speed: number;
  isGrounded: boolean;
  isSprinting: boolean;
}
