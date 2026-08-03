import { Timestamp } from 'firebase/firestore';

export type Category = 
  | "Breakfast" | "Lunch" | "Dinner" | "Snacks" | "Desserts" | "Cakes" | "Cookies"
  | "Pasta" | "Pizza" | "Burgers" | "Sandwiches" | "Salads" | "Soups" | "Rice"
  | "Biryani" | "Indian" | "South Indian" | "North Indian" | "Chinese" | "Italian"
  | "Mexican" | "Japanese" | "Korean" | "Thai" | "Mediterranean" | "American"
  | "Vegan" | "Vegetarian" | "Keto" | "High Protein" | "Low Carb" | "Gluten Free"
  | "Dairy Free" | "Healthy" | "Kids Recipes" | "Street Food" | "Seafood" | "Chicken"
  | "Mutton" | "Beef" | "Egg Recipes" | "Drinks" | "Smoothies" | "Coffee" | "Tea"
  | "Juices" | "Mocktails" | "Festival Specials" | "Christmas" | "Diwali" | "Ramadan"
  | "Summer Recipes" | "Winter Recipes" | "Quick 10-Minute Meals" | "One Pot Meals" | "Other" | string;

export interface NutritionInfo {
  calories: number;
  protein: number;       // grams
  carbohydrates: number; // grams
  fat: number;           // grams
  fiber?: number;        // grams
  sugar?: number;        // grams
}

export interface Review {
  id: string;
  userName: string;
  userPhoto?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface IngredientQuantity {
  name: string;
  amount: number | string;
  unit?: string;
  category?: string; // e.g. Produce, Dairy, Meat, Pantry
}

export interface RestaurantRec {
  name: string;
  location: string;
  rating: number;
  mapUrl?: string;
  specialtyDish?: string;
}

export interface Substitution {
  original: string;
  substitute: string;
  note?: string;
}

export interface Recipe {
  id: string;
  title: string;
  name?: string;
  description?: string;
  imageUrl?: string;
  images?: string[];
  cuisine?: string;
  category: Category;
  categories?: string[];
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  prepTimeMinutes?: number;
  cookTimeMinutes?: number;
  estimatedTime?: number; // Total time in minutes
  servings?: number;
  nutrition?: NutritionInfo;
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  fiber?: number;
  sugar?: number;
  ingredients: string[];
  ingredientQuantities?: IngredientQuantity[];
  instructions: string[];
  videoUrl?: string;
  chefTips?: string[];
  commonMistakes?: string[];
  allergens?: string[];
  dietaryTags?: string[];
  rating?: number;
  ratingCount?: number;
  reviews?: Review[];
  authorId?: string;
  chefName?: string;
  householdId?: string;
  sourceUrl?: string;
  createdAt?: Timestamp | Date | any;
  isStock?: boolean;
  similarRecipeIds?: string[];
  restaurantRecommendations?: RestaurantRec[];
  substitutions?: Substitution[];
  estimatedCost?: string;
  seasonalAvailability?: string;
  trendingScore?: number;
  popularityScore?: number;
}

export interface Household {
  id?: string;
  name: string;
  ownerId: string;
  members: { [userId: string]: 'admin' | 'member' | 'viewer' };
  createdAt?: Timestamp;
  isStock?: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  favorites?: string[];
  recentlyViewed?: string[];
  savedMealPlans?: MealPlan[];
}

export interface MealPlanDay {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  breakfast?: Recipe;
  lunch?: Recipe;
  dinner?: Recipe;
  snack?: Recipe;
}

export interface MealPlan {
  id: string;
  weekTitle: string;
  days: MealPlanDay[];
  createdAt: string;
}

export interface ShoppingItem {
  id: string;
  userId: string;
  name: string;
  recipeTitle?: string;
  recipeId?: string;
  checked: boolean;
  category?: string;
  createdAt: string;
}

export type SupportedLanguage = 'en' | 'hi' | 'es' | 'fr' | 'it' | 'ja' | 'zh' | 'ar';

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  imageUrl?: string;
  recipeSuggestions?: Partial<Recipe>[];
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

