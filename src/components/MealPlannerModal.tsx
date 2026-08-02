import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Plus, X, Sparkles, ShoppingBag, Utensils, Check } from 'lucide-react';
import { Recipe, MealPlan, MealPlanDay } from '../types';

interface MealPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableRecipes: Recipe[];
  onGenerateShoppingList?: (ingredients: string[]) => void;
}

const DAYS: MealPlanDay['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const MealPlannerModal: React.FC<MealPlannerModalProps> = ({
  isOpen,
  onClose,
  availableRecipes,
  onGenerateShoppingList
}) => {
  const [activePlan, setActivePlan] = useState<Record<string, Record<string, Recipe>>>({});
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleAutoFillWeeklyPlan = () => {
    const newPlan: Record<string, Record<string, Recipe>> = {};
    DAYS.forEach((day, index) => {
      newPlan[day] = {
        breakfast: availableRecipes[(index * 4) % availableRecipes.length] || availableRecipes[0],
        lunch: availableRecipes[(index * 4 + 1) % availableRecipes.length] || availableRecipes[0],
        dinner: availableRecipes[(index * 4 + 2) % availableRecipes.length] || availableRecipes[0],
        snack: availableRecipes[(index * 4 + 3) % availableRecipes.length] || availableRecipes[0]
      };
    });
    setActivePlan(newPlan);
  };

  const handleCreateGroceryList = () => {
    const allIngredients: string[] = [];
    Object.values(activePlan).forEach((dayMeals) => {
      Object.values(dayMeals).forEach((recipe) => {
        if (recipe && recipe.ingredients) {
          allIngredients.push(...recipe.ingredients);
        }
      });
    });

    if (allIngredients.length === 0) {
      alert('Please fill out some meals first or click "Auto-Generate Weekly Plan"!');
      return;
    }

    if (onGenerateShoppingList) {
      onGenerateShoppingList(Array.from(new Set(allIngredients)));
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-4xl max-h-[90vh] bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 bg-stone-950 border-b border-stone-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-white">Aqenix Weekly Meal Planner</h3>
                <p className="text-xs text-stone-400">Plan your week & generate 1-click grocery shopping lists</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-full hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Toolbar */}
          <div className="p-4 bg-stone-950/60 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={handleAutoFillWeeklyPlan}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" /> AI Auto-Fill Balanced Plan
            </button>

            <button
              onClick={handleCreateGroceryList}
              className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold rounded-xl border border-stone-700 transition-all flex items-center gap-2"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" /> Shopping List Generated!
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4 text-amber-400" /> Generate Weekly Grocery List
                </>
              )}
            </button>
          </div>

          {/* Days Grid */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {DAYS.map((day) => {
              const meals = activePlan[day] || {};
              return (
                <div key={day} className="bg-stone-950/80 border border-stone-800/80 rounded-2xl p-4">
                  <h4 className="font-serif font-bold text-amber-400 text-sm mb-3 uppercase tracking-wider">
                    {day}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((mealType) => {
                      const recipe = meals[mealType];
                      return (
                        <div
                          key={mealType}
                          className="bg-stone-900 border border-stone-800/80 rounded-xl p-3 flex flex-col justify-between min-h-[90px]"
                        >
                          <div className="flex items-center justify-between text-[10px] uppercase font-mono text-stone-500 mb-1">
                            <span>{mealType}</span>
                            {recipe && <span className="text-amber-400 font-bold">{recipe.calories || 400} kcal</span>}
                          </div>

                          {recipe ? (
                            <div>
                              <p className="text-xs font-semibold text-stone-200 truncate">{recipe.title}</p>
                              <p className="text-[10px] text-stone-400">{recipe.category}</p>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                const randomRec = availableRecipes[Math.floor(Math.random() * availableRecipes.length)];
                                setActivePlan((prev) => ({
                                  ...prev,
                                  [day]: {
                                    ...(prev[day] || {}),
                                    [mealType]: randomRec
                                  }
                                }));
                              }}
                              className="text-xs text-stone-500 hover:text-amber-400 flex items-center gap-1 my-auto"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add Meal
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
