import { useState, useEffect, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { CinematicBackground } from './components/CinematicBackground';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  setDoc,
  getDoc,
  getDocs
} from 'firebase/firestore';
import { auth, db, signIn, logOut, handleFirestoreError, OperationType } from './firebase';
import { Recipe, Household, Category, SupportedLanguage } from './types';
import { extractRecipeFromUrl, generateRecipe, generateRecipeImage } from './services/geminiService';
import { ALL_CATEGORIES, FEATURED_CHEFS, getScalableRecipes } from './data/recipesDatabase';
import { getTranslation } from './lib/translations';
import { CookingTimerModal } from './components/CookingTimerModal';
import { AICookingAssistant } from './components/AICookingAssistant';
import { MealPlannerModal } from './components/MealPlannerModal';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { DeleteConfirmationModal } from './components/DeleteConfirmationModal';
import { ShareSocialModal } from './components/ShareSocialModal';
import { ShoppingListModal } from './components/ShoppingListModal';

import { 
  Plus, 
  Search, 
  Filter, 
  LogOut, 
  Users, 
  Star, 
  ChefHat, 
  X, 
  Loader2,
  Trash2,
  Edit2,
  Clock,
  Utensils,
  Sparkles,
  Printer,
  ShoppingCart,
  Check,
  Calendar,
  Timer as TimerIcon,
  Globe,
  Flame,
  Heart,
  Mic,
  MicOff,
  Bookmark,
  ChevronRight,
  TrendingUp,
  Share2,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Error Boundary Component
interface Props {
  children?: ReactNode;
}
interface State {
  hasError: boolean;
  error: Error | null;
}
class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center text-red-400 mb-4">
            <Utensils className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-white mb-2">Aqenix Platform Notice</h1>
          <p className="text-stone-400 text-sm max-w-md mb-6">
            An internal interface state reset occurred. Please reload to refresh the platform.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-sm transition-all"
          >
            Reload Kitchen
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<SupportedLanguage>('en');

  // Household state
  const [households, setHouseholds] = useState<Household[]>([]);
  const [selectedHousehold, setSelectedHousehold] = useState<Household | null>(null);
  const [userRecipes, setUserRecipes] = useState<Recipe[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [maxCaloriesFilter, setMaxCaloriesFilter] = useState<number>(0);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');

  // Voice Search state
  const [isListeningSearch, setIsListeningSearch] = useState(false);
  const [voiceSearchError, setVoiceSearchError] = useState<string | null>(null);
  const [activeSpeechRec, setActiveSpeechRec] = useState<any>(null);

  // Modals & Interactive Views
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(15);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const [isMealPlannerOpen, setIsMealPlannerOpen] = useState(false);
  const [isShoppingListOpen, setIsShoppingListOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [isHouseholdModalOpen, setIsHouseholdModalOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Add/Gen Recipe Form
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<Category>('Dinner');
  const [formIngredients, setFormIngredients] = useState('');
  const [formInstructions, setFormInstructions] = useState('');
  const [aiDetails, setAiDetails] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Delete Recipe state
  const [recipeToDelete, setRecipeToDelete] = useState<Recipe | null>(null);
  const [isDeletingRecipe, setIsDeletingRecipe] = useState(false);

  // Share Recipe state
  const [recipeToShare, setRecipeToShare] = useState<Recipe | null>(null);

  const handleDeleteRecipe = async (recipeId: string) => {
    if (!recipeId) return;
    setIsDeletingRecipe(true);
    try {
      await deleteDoc(doc(db, 'recipes', recipeId));
      if (viewingRecipe?.id === recipeId) {
        setViewingRecipe(null);
      }
      setRecipeToDelete(null);
    } catch (err) {
      console.error('Failed to delete recipe:', err);
      handleFirestoreError(err, OperationType.DELETE, `recipes/${recipeId}`);
    } finally {
      setIsDeletingRecipe(false);
    }
  };

  const t = (key: string) => getTranslation(lang, key);

  // Sync Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Fetch User Households
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'households'), where(`members.${user.uid}`, 'in', ['admin', 'member', 'viewer']));
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const h = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Household));
        setHouseholds(h);
        if (h.length > 0) {
          if (!selectedHousehold || !h.some(item => item.id === selectedHousehold.id)) {
            setSelectedHousehold(h[0]);
          }
        } else {
          // Auto-create default household if none exists for user
          try {
            const defaultName = `${user.displayName ? user.displayName.split(' ')[0] : 'My'}'s Kitchen`;
            const docRef = await addDoc(collection(db, 'households'), {
              name: defaultName,
              ownerId: user.uid,
              members: {
                [user.uid]: 'admin'
              },
              createdAt: serverTimestamp()
            });
            setSelectedHousehold({
              id: docRef.id,
              name: defaultName,
              ownerId: user.uid,
              members: { [user.uid]: 'admin' }
            });
          } catch (err) {
            console.error('Failed to auto-create household:', err);
          }
        }
      },
      (error) => {
        console.error('Households query error:', error);
        // Fall back gracefully if permission error occurs or network glitch
      }
    );
    return () => unsubscribe();
  }, [user]);

  // Fetch User Recipes
  useEffect(() => {
    if (!user || !selectedHousehold) return;
    const q = query(collection(db, 'recipes'), where('householdId', '==', selectedHousehold.id));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setUserRecipes(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Recipe)));
      },
      (error) => {
        console.error('Recipes query error:', error);
      }
    );
    return () => unsubscribe();
  }, [user, selectedHousehold]);

  // Combined Scalable Recipes Database
  const displayedRecipes = useMemo(() => {
    const fetched = getScalableRecipes(selectedCategory, searchQuery, {
      maxCalories: maxCaloriesFilter,
      difficulty: difficultyFilter
    });
    // Merge user recipes at top
    return [...userRecipes, ...fetched];
  }, [selectedCategory, searchQuery, maxCaloriesFilter, difficultyFilter, userRecipes]);

  const toggleFavorite = (recipeId: string) => {
    setFavorites(prev => prev.includes(recipeId) ? prev.filter(id => id !== recipeId) : [...prev, recipeId]);
  };

  const langToLocaleMap: Record<string, string> = {
    en: 'en-US',
    hi: 'hi-IN',
    es: 'es-ES',
    fr: 'fr-FR',
    it: 'it-IT',
    ja: 'ja-JP',
    zh: 'zh-CN',
    ar: 'ar-SA'
  };

  const handleVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceSearchError('Voice search is not supported in this browser. Please type in the search bar.');
      setTimeout(() => setVoiceSearchError(null), 4000);
      return;
    }

    if (isListeningSearch && activeSpeechRec) {
      try {
        activeSpeechRec.stop();
      } catch (e) {
        console.error(e);
      }
      setIsListeningSearch(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = langToLocaleMap[lang] || 'en-US';

      recognition.onstart = () => {
        setIsListeningSearch(true);
        setVoiceSearchError(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
        setSearchQuery(transcript);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListeningSearch(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceSearchError('🔒 Microphone blocked by browser. Click the lock/site settings icon in your browser address bar to Allow Microphone, or open the app in a new tab.');
        } else if (event.error !== 'no-speech') {
          setVoiceSearchError('Speech recognition failed. Please try speaking again.');
        }
        setTimeout(() => setVoiceSearchError(null), 8000);
      };

      recognition.onend = () => {
        setIsListeningSearch(false);
      };

      setActiveSpeechRec(recognition);
      recognition.start();
    } catch (err) {
      console.error('Error starting speech recognition:', err);
      setIsListeningSearch(false);
      setVoiceSearchError('Could not start microphone. Please type your search.');
      setTimeout(() => setVoiceSearchError(null), 4000);
    }
  };

  const handleAddManualRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedHousehold) return;
    setIsProcessing(true);
    try {
      const img = await generateRecipeImage(formTitle, formCategory);
      await addDoc(collection(db, 'recipes'), {
        title: formTitle,
        category: formCategory,
        ingredients: formIngredients.split('\n').filter(Boolean),
        instructions: formInstructions.split('\n').filter(Boolean),
        imageUrl: img || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
        authorId: user.uid,
        householdId: selectedHousehold.id,
        createdAt: serverTimestamp()
      });
      setIsAddModalOpen(false);
      setFormTitle('');
      setFormIngredients('');
      setFormInstructions('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateAiRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedHousehold) return;
    setIsProcessing(true);
    try {
      const res = await generateRecipe(formCategory, aiDetails);
      const img = await generateRecipeImage(res.title, formCategory);
      await addDoc(collection(db, 'recipes'), {
        title: res.title,
        category: formCategory,
        ingredients: res.ingredients,
        instructions: res.instructions,
        estimatedTime: res.estimatedTime || 30,
        imageUrl: img || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
        authorId: user.uid,
        householdId: selectedHousehold.id,
        createdAt: serverTimestamp()
      });
      setIsGenerateModalOpen(false);
      setAiDetails('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-950 text-stone-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
      </div>
    );
  }

  // Auth Guard Screen
  if (!user) {
    return (
      <div className="relative min-h-screen w-full flex flex-col items-center justify-center p-6 bg-stone-950 font-serif select-none overflow-hidden">
        <CinematicBackground />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="relative z-10 max-w-md w-full bg-stone-900/80 backdrop-blur-2xl border border-stone-800 shadow-2xl rounded-3xl p-8 sm:p-12 text-center space-y-8"
        >
          <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shadow-md">
            <ChefHat className="w-8 h-8 text-amber-400" />
          </div>

          <div className="space-y-3">
            <span className="inline-block text-[10px] font-sans font-bold uppercase tracking-[0.25em] text-amber-400">
              Aqenix • Recipe Platform
            </span>
            <h1 className="text-4xl font-bold text-white tracking-tight">Aqenix</h1>
            <p className="text-stone-400 text-sm font-sans font-light max-w-xs mx-auto leading-relaxed">
              Explore 10,000+ recipes, AI nutrition analysis, and personalized meal planning.
            </p>
          </div>

          <button
            onClick={signIn}
            className="w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-sans font-bold text-sm tracking-wide shadow-lg transition-all flex items-center justify-center gap-3"
          >
            Sign in with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-stone-950 text-stone-100 font-sans selection:bg-amber-500 selection:text-black">
        {/* Navigation Header */}
        <header className="sticky top-0 z-40 bg-stone-950/90 backdrop-blur-xl border-b border-stone-800/80 px-4 sm:px-8 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500 rounded-2xl flex items-center justify-center text-stone-950 shadow-lg">
                <ChefHat className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-serif font-bold tracking-tight text-white hidden sm:block">
                Aqenix
              </h1>
            </div>

            {/* Quick Feature Buttons */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => setIsMealPlannerOpen(true)}
                className="px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-medium text-stone-200 flex items-center gap-1.5 transition-colors"
              >
                <Calendar className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">{t('mealPlanner')}</span>
              </button>

              <button
                onClick={() => setIsShoppingListOpen(true)}
                className="px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-medium text-stone-200 flex items-center gap-1.5 transition-colors"
                title="Smart Recipe Shopping List"
              >
                <ShoppingCart className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">Shopping List</span>
              </button>

              <button
                onClick={() => {
                  setTimerMinutes(15);
                  setIsTimerOpen(true);
                }}
                className="px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-medium text-stone-200 flex items-center gap-1.5 transition-colors"
              >
                <TimerIcon className="w-4 h-4 text-amber-400" />
                <span className="hidden md:inline">{t('cookingTimer')}</span>
              </button>

              <button
                onClick={() => setIsAiAssistantOpen(true)}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t('aiChefBtn')}</span>
              </button>

              {/* Multi Language Dropdown */}
              <div className="relative flex items-center bg-stone-900 border border-stone-800 rounded-xl px-2 py-1">
                <Globe className="w-4 h-4 text-stone-400 mr-1" />
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as SupportedLanguage)}
                  className="bg-transparent text-xs text-stone-200 focus:outline-none uppercase font-mono font-bold cursor-pointer"
                >
                  <option value="en" className="bg-stone-900">EN</option>
                  <option value="hi" className="bg-stone-900">HI</option>
                  <option value="es" className="bg-stone-900">ES</option>
                  <option value="fr" className="bg-stone-900">FR</option>
                  <option value="it" className="bg-stone-900">IT</option>
                  <option value="ja" className="bg-stone-900">JA</option>
                  <option value="zh" className="bg-stone-900">ZH</option>
                  <option value="ar" className="bg-stone-900">AR</option>
                </select>
              </div>

              {/* User Profile & Logout */}
              <button
                onClick={logOut}
                className="p-2 text-stone-400 hover:text-white hover:bg-stone-900 rounded-xl transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative px-4 sm:px-8 py-10 max-w-7xl mx-auto space-y-6">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="px-3.5 py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold uppercase tracking-widest rounded-full inline-block">
              10,000+ World Recipes & AI Platform
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif font-bold text-white tracking-tight">
              What do you want to cook today?
            </h2>
          </div>

          {/* Search Bar with AI & Voice */}
          <div className="relative max-w-3xl mx-auto flex flex-col gap-2">
            <div className="relative flex items-center">
              <Search className="absolute left-4 w-5 h-5 text-stone-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className={`w-full bg-stone-900/90 border text-stone-100 text-sm rounded-2xl pl-12 pr-24 py-4 focus:outline-none shadow-xl transition-all ${
                  isListeningSearch
                    ? 'border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-stone-800 focus:border-amber-500'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-12 p-1.5 text-stone-400 hover:text-white"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleVoiceSearch}
                className={`absolute right-3 p-2.5 rounded-xl transition-all ${
                  isListeningSearch
                    ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/30'
                    : 'bg-stone-800 hover:bg-amber-500 hover:text-black text-stone-300'
                }`}
                title={isListeningSearch ? 'Listening... Click to stop' : 'Voice Search'}
              >
                {isListeningSearch ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {/* Voice Listening Status / Error */}
            <AnimatePresence>
              {isListeningSearch && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="px-4 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 flex items-center justify-between shadow-md"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                    <strong className="font-semibold">Voice Search active:</strong> Speak a recipe name, ingredient or category...
                  </span>
                  <button
                    onClick={handleVoiceSearch}
                    className="text-stone-400 hover:text-white font-mono text-[10px] uppercase underline"
                  >
                    Stop
                  </button>
                </motion.div>
              )}

              {voiceSearchError && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-300"
                >
                  {voiceSearchError}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Row: Create / AI Generator / Filters */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setIsShoppingListOpen(true)}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg transition-all"
            >
              <ShoppingCart className="w-4 h-4" /> Smart Shopping List
            </button>

            <button
              onClick={() => setIsGenerateModalOpen(true)}
              className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-bold text-stone-200 flex items-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4 text-amber-400" /> {t('generateAiRecipe')}
            </button>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 rounded-xl text-xs font-bold text-stone-200 flex items-center gap-2 transition-all"
            >
              <Plus className="w-4 h-4 text-amber-400" /> Add Custom Recipe
            </button>
          </div>
        </section>

        {/* 56+ Categories Horizontal Scrollbar */}
        <section className="px-4 sm:px-8 border-y border-stone-800/80 bg-stone-950/60 py-4 max-w-7xl mx-auto overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 min-w-max">
            {ALL_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-amber-500 text-stone-950 shadow-md scale-105'
                      : 'bg-stone-900/80 text-stone-400 hover:text-white hover:bg-stone-800 border border-stone-800/60'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Content Area */}
        <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-12">
          {/* Featured Chefs Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-xl text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" /> {t('featuredChefs')}
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {FEATURED_CHEFS.map((chef, idx) => (
                <div key={idx} className="bg-stone-900/60 border border-stone-800 rounded-2xl p-4 text-center space-y-2 hover:border-amber-500/40 transition-all">
                  <img 
                    src={chef.image} 
                    alt={chef.name} 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&q=80&w=400';
                    }}
                    className="w-16 h-16 rounded-full object-cover mx-auto border-2 border-amber-500/30" 
                  />
                  <h4 className="font-bold text-xs text-stone-100 truncate">{chef.name}</h4>
                  <p className="text-[10px] text-stone-400 line-clamp-1">{chef.role}</p>
                  <span className="inline-block text-[10px] text-amber-400 font-bold">{chef.rating} ★ ({chef.recipesCount} recipes)</span>
                </div>
              ))}
            </div>
          </section>

          {/* Recipes Grid */}
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-2xl text-white">
                  {selectedCategory === 'All' ? 'Explore All Recipes' : `${selectedCategory} Recipes`}
                </h3>
                <p className="text-xs text-stone-400">Showing {displayedRecipes.length} curated recipes</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {displayedRecipes.map((recipe) => (
                <motion.div
                  key={recipe.id}
                  whileHover={{ y: -4 }}
                  className="bg-stone-900/80 border border-stone-800 hover:border-amber-500/40 rounded-3xl overflow-hidden shadow-xl flex flex-col justify-between transition-all cursor-pointer group"
                  onClick={() => setViewingRecipe(recipe)}
                >
                  <div className="relative h-48 bg-stone-950 overflow-hidden">
                    <img
                      src={recipe.imageUrl || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1200'}
                      alt={recipe.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1200';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-transparent to-transparent opacity-80" />

                    <span className="absolute top-3 left-3 px-2.5 py-1 bg-stone-950/80 backdrop-blur-md text-amber-400 text-[10px] font-bold rounded-full border border-stone-800">
                      {recipe.category}
                    </span>

                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setRecipeToShare(recipe);
                        }}
                        className="p-2 bg-stone-950/80 backdrop-blur-md text-amber-400 hover:text-stone-950 rounded-full border border-stone-800 hover:bg-amber-500 transition-colors"
                        title="Share Social Card"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      {((user && recipe.authorId === user.uid) || userRecipes.some(r => r.id === recipe.id)) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRecipeToDelete(recipe);
                          }}
                          className="p-2 bg-stone-950/80 backdrop-blur-md text-red-400 hover:text-white rounded-full border border-stone-800 hover:bg-red-500 transition-colors"
                          title="Delete Recipe"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(recipe.id);
                        }}
                        className="p-2 bg-stone-950/80 backdrop-blur-md text-white rounded-full border border-stone-800 hover:bg-red-500 transition-colors"
                        title="Save Favorite"
                      >
                        <Heart className={`w-4 h-4 ${favorites.includes(recipe.id) ? 'fill-red-500 text-red-500' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-serif font-bold text-base text-stone-100 group-hover:text-amber-400 transition-colors line-clamp-1">
                        {recipe.title}
                      </h4>
                      <p className="text-xs text-stone-400 line-clamp-2 mt-1 font-light">
                        {recipe.description || recipe.ingredients.join(', ')}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-stone-800/80 flex items-center justify-between text-xs text-stone-400">
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        {recipe.estimatedTime || 30}m
                      </span>

                      <span className="flex items-center gap-1 font-mono">
                        <Flame className="w-3.5 h-3.5 text-amber-400" />
                        {recipe.calories || 450} kcal
                      </span>

                      <span className="font-bold text-amber-400 flex items-center gap-1 font-mono text-xs">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>
                          {recipe.rating
                            ? Number(recipe.rating).toFixed(1)
                            : recipe.reviews && recipe.reviews.length > 0
                            ? (recipe.reviews.reduce((acc, r) => acc + r.rating, 0) / recipe.reviews.length).toFixed(1)
                            : '4.9'}
                        </span>
                        <span className="text-[10px] text-stone-500 font-normal">
                          ({recipe.ratingCount || recipe.reviews?.length || 12})
                        </span>
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>
        </main>

        {/* Modals */}
        <RecipeDetailModal
          recipe={viewingRecipe}
          isOpen={!!viewingRecipe}
          onClose={() => setViewingRecipe(null)}
          onOpenTimer={(mins) => {
            setTimerMinutes(mins);
            setIsTimerOpen(true);
          }}
          onOpenAiAssistant={() => setIsAiAssistantOpen(true)}
          onOpenShoppingList={() => setIsShoppingListOpen(true)}
          isFavorite={viewingRecipe ? favorites.includes(viewingRecipe.id) : false}
          onToggleFavorite={toggleFavorite}
          currentUser={user}
          onDeleteRecipe={handleDeleteRecipe}
          onUpdateRecipe={(updated) => {
            setViewingRecipe(updated);
            setUserRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
        />

        <ShoppingListModal
          isOpen={isShoppingListOpen}
          onClose={() => setIsShoppingListOpen(false)}
          recipes={displayedRecipes}
          initialRecipe={viewingRecipe}
        />

        <CookingTimerModal
          isOpen={isTimerOpen}
          onClose={() => setIsTimerOpen(false)}
          defaultMinutes={timerMinutes}
          recipeTitle={viewingRecipe?.title}
        />

        <AICookingAssistant
          currentRecipe={viewingRecipe}
          isOpen={isAiAssistantOpen}
          onClose={() => setIsAiAssistantOpen(false)}
        />

        <MealPlannerModal
          isOpen={isMealPlannerOpen}
          onClose={() => setIsMealPlannerOpen(false)}
          availableRecipes={displayedRecipes}
        />

        {/* Add Manual Recipe Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="w-full max-w-md bg-stone-900 border border-stone-800 p-6 rounded-3xl space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-serif font-bold text-lg text-white">Add Custom Recipe</h3>
                <button onClick={() => setIsAddModalOpen(false)}><X className="w-5 h-5 text-stone-400" /></button>
              </div>
              <form onSubmit={handleAddManualRecipe} className="space-y-3">
                <input
                  type="text"
                  placeholder="Recipe Title"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                />
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as Category)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                >
                  {ALL_CATEGORIES.filter(c => c !== 'All').map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  placeholder="Ingredients (one per line)"
                  value={formIngredients}
                  onChange={(e) => setFormIngredients(e.target.value)}
                  className="w-full h-24 bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                />
                <textarea
                  placeholder="Instructions (one step per line)"
                  value={formInstructions}
                  onChange={(e) => setFormInstructions(e.target.value)}
                  className="w-full h-24 bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                />
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs"
                >
                  {isProcessing ? 'Saving Recipe...' : 'Save Recipe'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Generate AI Recipe Modal */}
        {isGenerateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="w-full max-w-md bg-stone-900 border border-stone-800 p-6 rounded-3xl space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" /> AI Recipe Generator
                </h3>
                <button onClick={() => setIsGenerateModalOpen(false)}><X className="w-5 h-5 text-stone-400" /></button>
              </div>
              <form onSubmit={handleGenerateAiRecipe} className="space-y-3">
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as Category)}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                >
                  {ALL_CATEGORIES.filter(c => c !== 'All').map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  placeholder="Describe desired ingredients, flavor profiles, or dietary needs (e.g. Keto chicken dish with garlic butter)"
                  value={aiDetails}
                  onChange={(e) => setAiDetails(e.target.value)}
                  className="w-full h-28 bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-100"
                />
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs flex items-center justify-center gap-2"
                >
                  {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Generate Recipe'}
                </button>
              </form>
            </div>
          </div>
        )}
        {/* Delete Recipe Confirmation Modal */}
        <DeleteConfirmationModal
          isOpen={!!recipeToDelete}
          recipeTitle={recipeToDelete?.title}
          onClose={() => setRecipeToDelete(null)}
          onConfirm={() => recipeToDelete && handleDeleteRecipe(recipeToDelete.id)}
          isDeleting={isDeletingRecipe}
        />
        {/* Share Social Card Modal */}
        <ShareSocialModal
          isOpen={!!recipeToShare}
          recipe={recipeToShare}
          onClose={() => setRecipeToShare(null)}
        />
      </div>
    </ErrorBoundary>
  );
}

export default App;
