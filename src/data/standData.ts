import type {
  IngredientDef,
  IngredientId,
  RecipeDef,
  StandStyle,
} from '../types/game';

export interface StandTemplateDef {
  style: StandStyle;
  defaultName: string;
  emoji: string;
  description: string;
  cost: number;
  primaryColor: string;
  secondaryColor: string;
  recommendedIngredients: IngredientId[];
}

export const INGREDIENTS: IngredientDef[] = [
  {
    id: 'bun',
    name: 'Toasted Bun',
    emoji: '🍞',
    costPerPack: 15,
    packSize: 5,
    color: '#e5a95d',
  },
  {
    id: 'patty',
    name: 'Sizzling Patty',
    emoji: '🥩',
    costPerPack: 25,
    packSize: 5,
    color: '#8c4328',
  },
  {
    id: 'cheese',
    name: 'Melty Cheese',
    emoji: '🧀',
    costPerPack: 15,
    packSize: 5,
    color: '#facc15',
  },
  {
    id: 'lettuce',
    name: 'Crisp Lettuce',
    emoji: '🥬',
    costPerPack: 12,
    packSize: 5,
    color: '#4ade80',
  },
  {
    id: 'tomato',
    name: 'Juicy Tomato',
    emoji: '🍅',
    costPerPack: 12,
    packSize: 5,
    color: '#ef4444',
  },
  {
    id: 'fries',
    name: 'Golden Fries',
    emoji: '🍟',
    costPerPack: 20,
    packSize: 5,
    color: '#fbbf24',
  },
  {
    id: 'lemon',
    name: 'Fresh Lemon',
    emoji: '🍋',
    costPerPack: 10,
    packSize: 5,
    color: '#fde047',
  },
  {
    id: 'sugar',
    name: 'Sweet Sugar',
    emoji: '🍬',
    costPerPack: 10,
    packSize: 5,
    color: '#f8fafc',
  },
  {
    id: 'berries',
    name: 'Wild Berries',
    emoji: '🍓',
    costPerPack: 18,
    packSize: 5,
    color: '#ec4899',
  },
  {
    id: 'ice',
    name: 'Crystal Ice',
    emoji: '🧊',
    costPerPack: 10,
    packSize: 5,
    color: '#7dd3fc',
  },
  {
    id: 'dough',
    name: 'Fresh Dough',
    emoji: '🫓',
    costPerPack: 18,
    packSize: 5,
    color: '#f3d5a5',
  },
  {
    id: 'sauce',
    name: 'Zesty Sauce',
    emoji: '🥫',
    costPerPack: 15,
    packSize: 5,
    color: '#dc2626',
  },
  {
    id: 'pepperoni',
    name: 'Pepperoni Slices',
    emoji: '🍕',
    costPerPack: 28,
    packSize: 5,
    color: '#b91c1c',
  },
  {
    id: 'tortilla',
    name: 'Warm Tortilla',
    emoji: '🌮',
    costPerPack: 14,
    packSize: 5,
    color: '#eab308',
  },
  {
    id: 'guac',
    name: 'Creamy Guac',
    emoji: '🥑',
    costPerPack: 24,
    packSize: 5,
    color: '#65a30d',
  },
  {
    id: 'scoop',
    name: 'Vanilla Scoop',
    emoji: '🍨',
    costPerPack: 20,
    packSize: 5,
    color: '#fef3c7',
  },
  {
    id: 'chocolate',
    name: 'Rich Chocolate',
    emoji: '🍫',
    costPerPack: 22,
    packSize: 5,
    color: '#6b3e26',
  },
  {
    id: 'sprinkles',
    name: 'Rainbow Sprinkles',
    emoji: '✨',
    costPerPack: 16,
    packSize: 5,
    color: '#f472b6',
  },
  {
    id: 'paint',
    name: 'Vibrant Paint',
    emoji: '🎨',
    costPerPack: 45,
    packSize: 5,
    color: '#a855f7',
  },
  {
    id: 'gadget',
    name: 'Tech Gadget Kit',
    emoji: '🤖',
    costPerPack: 80,
    packSize: 5,
    color: '#06b6d4',
  },
];

export const INGREDIENT_MAP: Record<IngredientId, IngredientDef> = Object.fromEntries(
  INGREDIENTS.map((item) => [item.id, item])
) as Record<IngredientId, IngredientDef>;

export const STAND_TEMPLATES: StandTemplateDef[] = [
  {
    style: 'lemonade',
    defaultName: 'Sunny Lemonade Stand',
    emoji: '🍋',
    description: 'Classic neighborhood lemonade stand with icy citrus & berry refreshers!',
    cost: 50,
    primaryColor: '#facc15',
    secondaryColor: '#ffffff',
    recommendedIngredients: ['lemon', 'sugar', 'ice', 'berries'],
  },
  {
    style: 'burger',
    defaultName: 'Sizzling Burger Stand',
    emoji: '🍔',
    description: 'Fire up the stainless grill for juicy cheeseburgers and crispy fries!',
    cost: 75,
    primaryColor: '#ef4444',
    secondaryColor: '#fef08a',
    recommendedIngredients: ['bun', 'patty', 'cheese', 'lettuce', 'tomato', 'fries'],
  },
  {
    style: 'taco',
    defaultName: 'Fiesta Taco Cart',
    emoji: '🌮',
    description: 'Festive street-food cart serving warm tacos topped with fresh guac!',
    cost: 150,
    primaryColor: '#f97316',
    secondaryColor: '#22c55e',
    recommendedIngredients: ['tortilla', 'patty', 'cheese', 'lettuce', 'guac', 'tomato'],
  },
  {
    style: 'icecream',
    defaultName: 'Scoop & Swirl Stand',
    emoji: '🍦',
    description: 'Sweet parlor cart packed with creamy scoops, chocolate & rainbow sprinkles!',
    cost: 250,
    primaryColor: '#f472b6',
    secondaryColor: '#bae6fd',
    recommendedIngredients: ['scoop', 'chocolate', 'sprinkles', 'berries'],
  },
  {
    style: 'pizza',
    defaultName: 'Brick Oven Pizza Stand',
    emoji: '🍕',
    description: 'Wood-fired brick oven serving bubbling cheese & pepperoni pies!',
    cost: 400,
    primaryColor: '#dc2626',
    secondaryColor: '#16a34a',
    recommendedIngredients: ['dough', 'sauce', 'cheese', 'pepperoni', 'tomato'],
  },
  {
    style: 'coffee',
    defaultName: 'Cozy Coffee & Bakery',
    emoji: '☕',
    description: 'Artisan espresso & warm pastry bar loved by morning neighborhood crowds!',
    cost: 600,
    primaryColor: '#78350f',
    secondaryColor: '#fde68a',
    recommendedIngredients: ['sugar', 'ice', 'chocolate', 'dough', 'berries'],
  },
  {
    style: 'art',
    defaultName: 'Pop-Up Art Booth',
    emoji: '🎨',
    description: 'Outdoor gallery easel booth selling vibrant paintings & pop-art posters!',
    cost: 1200,
    primaryColor: '#9333ea',
    secondaryColor: '#f59e0b',
    recommendedIngredients: ['paint', 'gadget', 'sprinkles'],
  },
  {
    style: 'tech',
    defaultName: 'Future Tech Pop-Up',
    emoji: '🤖',
    description: 'Neon-lit gadget counter showcasing custom mini-bots and turbo gizmos!',
    cost: 2500,
    primaryColor: '#06b6d4',
    secondaryColor: '#6366f1',
    recommendedIngredients: ['gadget', 'paint'],
  },
];

export const STAND_TEMPLATE_MAP: Record<StandStyle, StandTemplateDef> = Object.fromEntries(
  STAND_TEMPLATES.map((t) => [t.style, t])
) as Record<StandStyle, StandTemplateDef>;

export const RECIPES: RecipeDef[] = [
  // Burger Stand (3)
  {
    id: 'burger_classic',
    standStyle: 'burger',
    name: 'Classic Cheeseburger',
    emoji: '🍔',
    ingredients: ['bun', 'patty', 'cheese'],
    baseReward: 65,
  },
  {
    id: 'burger_deluxe',
    standStyle: 'burger',
    name: 'Deluxe Garden Burger',
    emoji: '🍔',
    ingredients: ['bun', 'patty', 'cheese', 'lettuce', 'tomato'],
    baseReward: 110,
  },
  {
    id: 'burger_combo',
    standStyle: 'burger',
    name: 'Burger & Fries Combo',
    emoji: '🍟',
    ingredients: ['bun', 'patty', 'cheese', 'fries'],
    baseReward: 95,
  },

  // Lemonade Stand (3)
  {
    id: 'lemonade_fresh',
    standStyle: 'lemonade',
    name: 'Fresh Lemonade',
    emoji: '🍋',
    ingredients: ['lemon', 'sugar', 'ice'],
    baseReward: 45,
  },
  {
    id: 'lemonade_berry',
    standStyle: 'lemonade',
    name: 'Berry Blast Lemonade',
    emoji: '🍓',
    ingredients: ['lemon', 'berries', 'ice'],
    baseReward: 65,
  },
  {
    id: 'lemonade_sweet_fizz',
    standStyle: 'lemonade',
    name: 'Sweet Pink Fizz',
    emoji: '🥤',
    ingredients: ['lemon', 'sugar', 'berries', 'ice'],
    baseReward: 85,
  },

  // Pizza Stand (3)
  {
    id: 'pizza_cheese',
    standStyle: 'pizza',
    name: 'Cheese Pizza',
    emoji: '🧀',
    ingredients: ['dough', 'sauce', 'cheese'],
    baseReward: 150,
  },
  {
    id: 'pizza_pepperoni',
    standStyle: 'pizza',
    name: 'Pepperoni Feast',
    emoji: '🍕',
    ingredients: ['dough', 'sauce', 'cheese', 'pepperoni'],
    baseReward: 210,
  },
  {
    id: 'pizza_margherita',
    standStyle: 'pizza',
    name: 'Garden Tomato Pie',
    emoji: '🍅',
    ingredients: ['dough', 'sauce', 'cheese', 'tomato'],
    baseReward: 185,
  },

  // Taco Cart (3)
  {
    id: 'taco_classic',
    standStyle: 'taco',
    name: 'Classic Taco',
    emoji: '🌮',
    ingredients: ['tortilla', 'patty', 'cheese', 'lettuce'],
    baseReward: 90,
  },
  {
    id: 'taco_supreme',
    standStyle: 'taco',
    name: 'Supreme Guac Taco',
    emoji: '🥑',
    ingredients: ['tortilla', 'patty', 'cheese', 'guac', 'tomato'],
    baseReward: 135,
  },
  {
    id: 'taco_loaded_queso',
    standStyle: 'taco',
    name: 'Cheesy Guac Crunch',
    emoji: '🧀',
    ingredients: ['tortilla', 'cheese', 'guac'],
    baseReward: 80,
  },

  // Ice Cream Stand (3)
  {
    id: 'icecream_choco_cone',
    standStyle: 'icecream',
    name: 'Chocolate Cone',
    emoji: '🍦',
    ingredients: ['scoop', 'chocolate'],
    baseReward: 95,
  },
  {
    id: 'icecream_rainbow_sundae',
    standStyle: 'icecream',
    name: 'Rainbow Sprinkle Sundae',
    emoji: '🍨',
    ingredients: ['scoop', 'chocolate', 'sprinkles', 'berries'],
    baseReward: 165,
  },
  {
    id: 'icecream_berry_swirl',
    standStyle: 'icecream',
    name: 'Berry Sprinkle Cup',
    emoji: '🍓',
    ingredients: ['scoop', 'berries', 'sprinkles'],
    baseReward: 125,
  },

  // Coffee & Bakery (3)
  {
    id: 'coffee_sweet_latte',
    standStyle: 'coffee',
    name: 'Sweet Latte',
    emoji: '☕',
    ingredients: ['sugar', 'ice', 'chocolate'],
    baseReward: 195,
  },
  {
    id: 'coffee_berry_danish',
    standStyle: 'coffee',
    name: 'Berry Danish',
    emoji: '🥐',
    ingredients: ['dough', 'sugar', 'berries'],
    baseReward: 225,
  },
  {
    id: 'coffee_mocha_pastry',
    standStyle: 'coffee',
    name: 'Choco Mocha Box',
    emoji: '🍫',
    ingredients: ['dough', 'chocolate', 'sugar'],
    baseReward: 245,
  },

  // Art Booth (3)
  {
    id: 'art_masterpiece',
    standStyle: 'art',
    name: 'Masterpiece Canvas',
    emoji: '🎨',
    ingredients: ['paint', 'paint'],
    baseReward: 380,
  },
  {
    id: 'art_pop_poster',
    standStyle: 'art',
    name: 'Pop-Art Poster',
    emoji: '🖼️',
    ingredients: ['paint', 'gadget'],
    baseReward: 460,
  },
  {
    id: 'art_glitter_print',
    standStyle: 'art',
    name: 'Sparkle Studio Print',
    emoji: '✨',
    ingredients: ['paint', 'sprinkles'],
    baseReward: 340,
  },

  // Tech Pop-Up (3)
  {
    id: 'tech_mini_bot',
    standStyle: 'tech',
    name: 'Mini Bot Kit',
    emoji: '🤖',
    ingredients: ['gadget', 'paint'],
    baseReward: 680,
  },
  {
    id: 'tech_turbo_gadget',
    standStyle: 'tech',
    name: 'Turbo Gadget',
    emoji: '⚡',
    ingredients: ['gadget', 'gadget'],
    baseReward: 850,
  },
  {
    id: 'tech_holo_bot',
    standStyle: 'tech',
    name: 'Custom Holo-Bot',
    emoji: '🛸',
    ingredients: ['gadget', 'gadget', 'paint'],
    baseReward: 1100,
  },
];

export const RECIPE_MAP: Record<string, RecipeDef> = Object.fromEntries(
  RECIPES.map((r) => [r.id, r])
);

export function getRecipesForStand(style: StandStyle): RecipeDef[] {
  return RECIPES.filter((r) => r.standStyle === style);
}

export const CUSTOMER_NAMES: string[] = [
  'Maya',
  'Leo',
  'Sam',
  'Chloe',
  'Noah',
  'Zoe',
  'Ben',
  'Ava',
  'Lucas',
  'Mia',
  'Eli',
  'Ruby',
  'Owen',
  'Lily',
  'Max',
  'Nora',
  'Jack',
  'Ella',
  'Kai',
  'Hana',
  'Finn',
  'Aria',
  'Jude',
  'Cleo',
];
