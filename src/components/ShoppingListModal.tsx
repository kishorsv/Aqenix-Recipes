import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShoppingBag,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  X,
  Sparkles,
  Check,
  ChefHat,
  Search,
  ShoppingCart,
  LogIn,
  AlertCircle,
  ListPlus
} from 'lucide-react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch
} from 'firebase/firestore';
import { db, auth, signIn, handleFirestoreError, OperationType } from '../firebase';
import { Recipe, ShoppingItem } from '../types';

interface ShoppingListModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: Recipe[];
  initialRecipe?: Recipe | null;
}

export const ShoppingListModal: React.FC<ShoppingListModalProps> = ({
  isOpen,
  onClose,
  recipes,
  initialRecipe
}) => {
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(initialRecipe?.id || '');
  const [newItemName, setNewItemName] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedIngredientNames, setSelectedIngredientNames] = useState<Set<string>>(new Set());
  const [addingSuccess, setAddingSuccess] = useState<string | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [user, setUser] = useState(auth.currentUser);

  // Auth observer
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currUser) => {
      setUser(currUser);
    });
    return () => unsubscribe();
  }, []);

  // Update selected recipe when initialRecipe changes
  useEffect(() => {
    if (initialRecipe) {
      setSelectedRecipeId(initialRecipe.id);
    } else if (recipes.length > 0 && !selectedRecipeId) {
      setSelectedRecipeId(recipes[0].id);
    }
  }, [initialRecipe, recipes]);

  // Subscribe to real-time shopping list in Firestore
  useEffect(() => {
    if (!isOpen) return;

    const currentUid = user?.uid || 'guest_user';
    const q = query(collection(db, 'shoppingList'), where('userId', '==', currentUid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ShoppingItem[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data()
        })) as ShoppingItem[];
        // Sort by createdAt desc
        items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setShoppingItems(items);
      },
      (error) => {
        console.error('Error fetching shopping list:', error);
        handleFirestoreError(error, OperationType.LIST, 'shoppingList');
      }
    );

    return () => unsubscribe();
  }, [isOpen, user]);

  const selectedRecipe = recipes.find((r) => r.id === selectedRecipeId) || initialRecipe || null;

  // Compute missing ingredients vs already in shopping list
  useEffect(() => {
    if (selectedRecipe && selectedRecipe.ingredients) {
      const existingNames = new Set(shoppingItems.map((i) => i.name.toLowerCase().trim()));
      const missing = selectedRecipe.ingredients.filter(
        (ing) => !existingNames.has(ing.toLowerCase().trim())
      );
      setSelectedIngredientNames(new Set(missing));
    } else {
      setSelectedIngredientNames(new Set());
    }
  }, [selectedRecipe, shoppingItems]);

  if (!isOpen) return null;

  const currentUid = user?.uid || 'guest_user';

  // Toggle single ingredient selection for recipe auto-add
  const toggleIngredientSelection = (ing: string) => {
    const next = new Set(selectedIngredientNames);
    if (next.has(ing)) {
      next.delete(ing);
    } else {
      next.add(ing);
    }
    setSelectedIngredientNames(next);
  };

  // Auto add selected missing ingredients to Firestore
  const handleAddMissingIngredients = async () => {
    if (!selectedRecipe || selectedIngredientNames.size === 0) return;
    setLoadingAction(true);

    try {
      const batch = writeBatch(db);
      const ingredientsToAdd = Array.from(selectedIngredientNames);

      for (const ing of ingredientsToAdd) {
        const docRef = doc(collection(db, 'shoppingList'));
        batch.set(docRef, {
          userId: currentUid,
          name: ing,
          recipeTitle: selectedRecipe.title || selectedRecipe.name || 'Recipe Item',
          recipeId: selectedRecipe.id,
          checked: false,
          category: selectedRecipe.category || 'Pantry',
          createdAt: new Date().toISOString()
        });
      }

      await batch.commit();
      setAddingSuccess(`Added ${ingredientsToAdd.length} ingredient(s) to your shopping list!`);
      setTimeout(() => setAddingSuccess(null), 4000);
    } catch (error) {
      console.error('Error adding missing ingredients:', error);
      handleFirestoreError(error, OperationType.CREATE, 'shoppingList');
    } finally {
      setLoadingAction(false);
    }
  };

  // Add a manual custom item
  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    setLoadingAction(true);
    try {
      await addDoc(collection(db, 'shoppingList'), {
        userId: currentUid,
        name: newItemName.trim(),
        recipeTitle: 'Custom Item',
        checked: false,
        createdAt: new Date().toISOString()
      });
      setNewItemName('');
    } catch (error) {
      console.error('Error adding custom item:', error);
      handleFirestoreError(error, OperationType.CREATE, 'shoppingList');
    } finally {
      setLoadingAction(false);
    }
  };

  // Toggle checked status of an item
  const handleToggleChecked = async (item: ShoppingItem) => {
    try {
      const itemRef = doc(db, 'shoppingList', item.id);
      await updateDoc(itemRef, {
        checked: !item.checked
      });
    } catch (error) {
      console.error('Error updating item:', error);
      handleFirestoreError(error, OperationType.UPDATE, `shoppingList/${item.id}`);
    }
  };

  // Delete an item
  const handleDeleteItem = async (itemId: string) => {
    try {
      await deleteDoc(doc(db, 'shoppingList', itemId));
    } catch (error) {
      console.error('Error deleting item:', error);
      handleFirestoreError(error, OperationType.DELETE, `shoppingList/${itemId}`);
    }
  };

  // Clear completed items
  const handleClearCompleted = async () => {
    const completed = shoppingItems.filter((i) => i.checked);
    if (completed.length === 0) return;

    setLoadingAction(true);
    try {
      const batch = writeBatch(db);
      completed.forEach((i) => {
        batch.delete(doc(db, 'shoppingList', i.id));
      });
      await batch.commit();
    } catch (error) {
      console.error('Error clearing completed:', error);
      handleFirestoreError(error, OperationType.DELETE, 'shoppingList');
    } finally {
      setLoadingAction(false);
    }
  };

  const filteredShoppingItems = shoppingItems.filter((item) =>
    item.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    (item.recipeTitle && item.recipeTitle.toLowerCase().includes(searchFilter.toLowerCase()))
  );

  const completedCount = shoppingItems.filter((i) => i.checked).length;
  const progressPercent = shoppingItems.length > 0 ? (completedCount / shoppingItems.length) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-4xl max-h-[90vh] bg-stone-900 border border-stone-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-stone-100"
      >
        {/* Header */}
        <div className="px-6 py-5 bg-stone-950/80 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-inner">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-serif text-stone-100 flex items-center gap-2">
                Smart Recipe Shopping List
              </h2>
              <p className="text-xs text-stone-400">
                Persistent Firestore database sync • Auto-detect missing ingredients
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!user && (
              <button
                onClick={signIn}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold rounded-xl transition-all"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In to Sync
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white bg-stone-800 hover:bg-stone-700 rounded-xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content grid: Left = Recipe Auto-Adder, Right = Firestore Shopping List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Select Recipe & Add Missing Ingredients (5 cols) */}
          <div className="lg:col-span-5 bg-stone-950/50 border border-stone-800/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <ChefHat className="w-4 h-4" /> Recipe Ingredients Extractor
              </span>
            </div>

            {/* Select Recipe Dropdown */}
            <div>
              <label className="block text-xs font-medium text-stone-400 mb-1">
                Select Recipe:
              </label>
              <select
                value={selectedRecipeId}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className="w-full bg-stone-900 border border-stone-800 text-stone-200 text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:border-amber-500"
              >
                <option value="" disabled>-- Select a Recipe --</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title || r.name} ({r.ingredients ? r.ingredients.length : 0} items)
                  </option>
                ))}
              </select>
            </div>

            {selectedRecipe ? (
              <div className="flex-1 flex flex-col gap-3">
                <div className="p-3 bg-stone-900/80 border border-stone-800 rounded-xl">
                  <h4 className="text-sm font-semibold text-stone-200 flex items-center justify-between">
                    <span>{selectedRecipe.title || selectedRecipe.name}</span>
                    <span className="text-[10px] text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded-full font-mono">
                      {selectedRecipe.category}
                    </span>
                  </h4>
                  <p className="text-xs text-stone-400 mt-1">
                    {selectedRecipe.ingredients ? selectedRecipe.ingredients.length : 0} ingredients total
                  </p>
                </div>

                {/* Ingredients checklist */}
                <div className="flex-1 max-h-[220px] overflow-y-auto space-y-1.5 pr-1">
                  {selectedRecipe.ingredients && selectedRecipe.ingredients.length > 0 ? (
                    selectedRecipe.ingredients.map((ing, idx) => {
                      const isAlreadyInList = shoppingItems.some(
                        (i) => i.name.toLowerCase().trim() === ing.toLowerCase().trim()
                      );
                      const isSelected = selectedIngredientNames.has(ing);

                      return (
                        <div
                          key={idx}
                          onClick={() => !isAlreadyInList && toggleIngredientSelection(ing)}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all cursor-pointer ${
                            isAlreadyInList
                              ? 'bg-stone-900/30 border-stone-800/50 text-stone-500 cursor-not-allowed'
                              : isSelected
                              ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                              : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 flex-1 pr-2">
                            {isAlreadyInList ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            ) : isSelected ? (
                              <Check className="w-4 h-4 text-amber-400 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-stone-600 shrink-0" />
                            )}
                            <span className={isAlreadyInList ? 'line-through text-stone-500' : ''}>
                              {ing}
                            </span>
                          </div>

                          {isAlreadyInList ? (
                            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-mono">
                              In List
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-400/80 font-mono">
                              {isSelected ? 'Selected' : 'Missing'}
                            </span>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-stone-500 italic p-2">No ingredients listed for this recipe.</p>
                  )}
                </div>

                {/* Auto Add Button */}
                <button
                  onClick={handleAddMissingIngredients}
                  disabled={selectedIngredientNames.size === 0 || loadingAction}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 text-stone-950 font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
                >
                  <ListPlus className="w-4 h-4" />
                  Auto-Add Missing ({selectedIngredientNames.size}) to Firestore List
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-stone-500">
                <ChefHat className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-xs">Select a recipe above to auto-detect missing ingredients!</p>
              </div>
            )}
          </div>

          {/* Right Column: Live Firestore Shopping List (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            
            {/* Success Alert */}
            {addingSuccess && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {addingSuccess}
              </motion.div>
            )}

            {/* Status bar */}
            <div className="flex items-center justify-between bg-stone-950/80 p-3 rounded-2xl border border-stone-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-stone-200">
                    My Shopping Items ({shoppingItems.length})
                  </span>
                  {user ? (
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono">
                      Firestore Live
                    </span>
                  ) : (
                    <span className="text-[10px] text-stone-400 bg-stone-800 px-2 py-0.5 rounded-full font-mono">
                      Guest Sync
                    </span>
                  )}
                </div>
                {shoppingItems.length > 0 && (
                  <p className="text-xs text-stone-400 mt-0.5">
                    {completedCount} of {shoppingItems.length} checked ({Math.round(progressPercent)}%)
                  </p>
                )}
              </div>

              {completedCount > 0 && (
                <button
                  onClick={handleClearCompleted}
                  disabled={loadingAction}
                  className="text-xs text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded-xl border border-red-500/20 transition-all flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear Done
                </button>
              )}
            </div>

            {/* Progress Bar */}
            {shoppingItems.length > 0 && (
              <div className="w-full bg-stone-950 h-2 rounded-full overflow-hidden border border-stone-800/50">
                <div
                  className="bg-amber-500 h-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            {/* Manual item input */}
            <form onSubmit={handleAddCustomItem} className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Add custom item (e.g. Olive Oil, Garlic, Salt)..."
                  className="w-full bg-stone-950 border border-stone-800 text-stone-100 text-xs rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                disabled={!newItemName.trim() || loadingAction}
                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-1 transition-all"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>

            {/* Search Filter */}
            {shoppingItems.length > 3 && (
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-stone-500" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter shopping items..."
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs rounded-xl pl-8 pr-3 py-2 focus:outline-none focus:border-amber-500"
                />
              </div>
            )}

            {/* Shopping List Items Container */}
            <div className="flex-1 min-h-[250px] max-h-[320px] overflow-y-auto space-y-2 pr-1">
              {filteredShoppingItems.length > 0 ? (
                filteredShoppingItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                      item.checked
                        ? 'bg-stone-950/40 border-stone-800/40 text-stone-500'
                        : 'bg-stone-950 border-stone-800 text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    <div
                      onClick={() => handleToggleChecked(item)}
                      className="flex items-center gap-3 flex-1 cursor-pointer select-none"
                    >
                      {item.checked ? (
                        <CheckCircle2 className="w-5 h-5 text-amber-500 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-stone-600 hover:text-amber-400 shrink-0" />
                      )}
                      <div>
                        <p className={`text-xs font-medium ${item.checked ? 'line-through text-stone-500' : ''}`}>
                          {item.name}
                        </p>
                        {item.recipeTitle && (
                          <span className="text-[10px] text-stone-500 block">
                            From: {item.recipeTitle}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-1.5 text-stone-500 hover:text-red-400 hover:bg-stone-900 rounded-lg transition-colors"
                      title="Delete item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center p-8 border border-dashed border-stone-800 rounded-2xl text-center text-stone-500">
                  <ShoppingBag className="w-8 h-8 mb-2 opacity-40 text-amber-500" />
                  <p className="text-xs font-medium text-stone-400">Your shopping list is empty</p>
                  <p className="text-[11px] mt-1 max-w-xs">
                    Select a recipe on the left and click "Auto-Add Missing" to automatically fill your persistent shopping list!
                  </p>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-stone-950/90 border-t border-stone-800 flex items-center justify-between text-xs text-stone-400">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Items are saved directly in your cloud Firestore database.</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold rounded-xl transition-all"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};
