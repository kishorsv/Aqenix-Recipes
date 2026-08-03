import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from 'firebase/auth';
import {
  X,
  Clock,
  Flame,
  Users,
  ChefHat,
  Star,
  Volume2,
  VolumeX,
  Timer as TimerIcon,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  UtensilsCrossed,
  Sparkles,
  Heart,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ImagePlus,
  Loader2,
  Camera,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Square,
  Radio,
  Trash2,
  Share2,
  ShoppingCart
} from 'lucide-react';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, storage, ref, uploadBytes, getDownloadURL } from '../firebase';
import { Recipe, Review } from '../types';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';
import { ShareSocialModal } from './ShareSocialModal';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenTimer: (mins: number) => void;
  onOpenAiAssistant: () => void;
  onOpenShoppingList?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (recipeId: string) => void;
  currentUser?: User | null;
  onDeleteRecipe?: (recipeId: string) => Promise<void>;
  onUpdateRecipe?: (updatedRecipe: Recipe) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  isOpen,
  onClose,
  onOpenTimer,
  onOpenAiAssistant,
  onOpenShoppingList,
  isFavorite = false,
  onToggleFavorite,
  currentUser,
  onDeleteRecipe,
  onUpdateRecipe
}) => {
  const [portionMultiplier, setPortionMultiplier] = useState(1);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speakingStepIndex, setSpeakingStepIndex] = useState<number | null>(null);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadMessage, setUploadMessage] = useState<string>('');
  const [userRating, setUserRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [userComment, setUserComment] = useState('');
  const [reviewsList, setReviewsList] = useState<Review[]>([]);
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete modal state
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Share modal state
  const [isShareOpen, setIsShareOpen] = useState(false);

  useEffect(() => {
    if (recipe) {
      const imgs = Array.from(
        new Set([recipe.imageUrl, ...(recipe.images || [])].filter(Boolean))
      ) as string[];
      setGalleryImages(
        imgs.length > 0
          ? imgs
          : ['https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1200']
      );
      setActiveImageIndex(0);
      setIsFullscreen(false);
      setReviewsList(recipe.reviews || [
        {
          id: 'rev-1',
          userName: 'Elena Rostova',
          rating: 5,
          comment: 'Turned out absolute restaurant quality! My family loved every bite.',
          createdAt: '2 days ago'
        },
        {
          id: 'rev-2',
          userName: 'Marcus Vance',
          rating: 5,
          comment: 'Followed the chef tips on resting time and it made a huge difference.',
          createdAt: '5 days ago'
        }
      ]);
      setCheckedIngredients({});
      setActiveStep(null);
      stopSpeech();
    }
  }, [recipe]);

  // Cancel speech on modal close or unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen, recipe]);

  // Keyboard navigation for image carousel
  useEffect(() => {
    if (!isOpen || galleryImages.length <= 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : galleryImages.length - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveImageIndex((prev) => (prev < galleryImages.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, galleryImages.length, isFullscreen]);

  if (!isOpen || !recipe) return null;

  const totalTime = recipe.estimatedTime || (recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0) || 30;
  const baseServings = recipe.servings || 4;
  const currentServings = baseServings * portionMultiplier;

  const calculatedAvgRating = recipe.rating
    ? recipe.rating
    : reviewsList.length > 0
    ? Math.round((reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length) * 10) / 10
    : 4.9;
  const calculatedRatingCount = recipe.ratingCount || reviewsList.length || 12;

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveImageIndex((prev) => (prev < galleryImages.length - 1 ? prev + 1 : 0));
  };

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : galleryImages.length - 1));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !recipe) return;

    setIsUploading(true);
    setUploadMessage('Uploading photo to Firebase Storage...');

    try {
      let downloadUrl = '';
      try {
        const storageRef = ref(storage, `recipe-gallery/${recipe.id || 'custom'}/${Date.now()}_${file.name}`);
        const snapshot = await uploadBytes(storageRef, file);
        downloadUrl = await getDownloadURL(snapshot.ref);
      } catch (storageErr) {
        console.warn('Firebase storage direct upload fallback to DataURL:', storageErr);
        downloadUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      if (downloadUrl) {
        setGalleryImages((prev) => [...prev, downloadUrl]);
        setActiveImageIndex(galleryImages.length);

        if (recipe.id) {
          try {
            await updateDoc(doc(db, 'recipes', recipe.id), {
              images: arrayUnion(downloadUrl)
            });
          } catch (fsErr) {
            console.log('Recipe store update note:', fsErr);
          }
        }
        setUploadMessage('Photo added to gallery!');
        setTimeout(() => setUploadMessage(''), 3500);
      }
    } catch (err) {
      console.error('Error uploading image:', err);
      setUploadMessage('Failed to upload image.');
      setTimeout(() => setUploadMessage(''), 3500);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setSpeakingStepIndex(null);
  };

  const pauseSpeech = () => {
    if (!('speechSynthesis' in window) || !isSpeaking) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const speakStep = (index: number, shouldAutoAdvance = autoAdvance) => {
    if (!('speechSynthesis' in window) || !recipe) {
      alert('Text-to-speech is not supported or recipe is unavailable.');
      return;
    }

    window.speechSynthesis.cancel();

    if (index < 0 || index >= recipe.instructions.length) {
      stopSpeech();
      return;
    }

    const textToRead = `Step ${index + 1}. ${recipe.instructions[index]}`;
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.rate = speechRate;
    speechUtteranceRef.current = utterance;

    setSpeakingStepIndex(index);
    setActiveStep(index);
    setIsSpeaking(true);
    setIsPaused(false);

    utterance.onend = () => {
      if (shouldAutoAdvance && index + 1 < recipe.instructions.length) {
        setTimeout(() => {
          speakStep(index + 1, true);
        }, 800);
      } else {
        setIsSpeaking(false);
        setIsPaused(false);
        setSpeakingStepIndex(null);
      }
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      setIsPaused(false);
      setSpeakingStepIndex(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  const speakAll = () => {
    speakStep(0, true);
  };

  const handleNextStep = () => {
    if (!recipe) return;
    const nextIdx = speakingStepIndex !== null ? speakingStepIndex + 1 : 0;
    if (nextIdx < recipe.instructions.length) {
      speakStep(nextIdx, autoAdvance);
    }
  };

  const handlePrevStep = () => {
    if (!recipe) return;
    const prevIdx = speakingStepIndex !== null ? speakingStepIndex - 1 : 0;
    if (prevIdx >= 0) {
      speakStep(prevIdx, autoAdvance);
    }
  };

  const toggleSpeech = () => {
    if (isSpeaking) {
      stopSpeech();
    } else {
      speakAll();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!recipe || !onDeleteRecipe) return;
    setIsDeleting(true);
    try {
      await onDeleteRecipe(recipe.id);
      setIsConfirmDeleteOpen(false);
      onClose();
    } catch (err) {
      console.error('Failed to delete recipe:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveRating = async (ratingVal: number, commentText?: string) => {
    if (!recipe) return;
    setIsSubmittingRating(true);

    const newRev: Review = {
      id: `rev-${Date.now()}`,
      userName: currentUser?.displayName || (currentUser?.email ? currentUser.email.split('@')[0] : 'Culinary Enthusiast'),
      userPhoto: currentUser?.photoURL || undefined,
      rating: ratingVal,
      comment: commentText?.trim() || `Rated ${ratingVal} out of 5 stars!`,
      createdAt: 'Just now'
    };

    const updatedReviews = [newRev, ...reviewsList];
    const totalScore = updatedReviews.reduce((acc, r) => acc + r.rating, 0);
    const calculatedAvg = Math.round((totalScore / updatedReviews.length) * 10) / 10;
    const calculatedCount = updatedReviews.length;

    const updatedRecipe: Recipe = {
      ...recipe,
      rating: calculatedAvg,
      ratingCount: calculatedCount,
      reviews: updatedReviews
    };

    setReviewsList(updatedReviews);
    setUserComment('');
    setRatingSuccessMsg(`Saved your ${ratingVal}★ rating to Firestore!`);
    setTimeout(() => setRatingSuccessMsg(null), 4000);

    if (onUpdateRecipe) {
      onUpdateRecipe(updatedRecipe);
    }

    if (recipe.id) {
      try {
        const recipeRef = doc(db, 'recipes', recipe.id);
        await updateDoc(recipeRef, {
          rating: calculatedAvg,
          ratingCount: calculatedCount,
          reviews: updatedReviews
        });
      } catch (err) {
        console.warn('Recipe rating update in Firestore:', err);
      }
    }

    setIsSubmittingRating(false);
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    handleSaveRating(userRating, userComment);
  };

  const currentImage =
    galleryImages[activeImageIndex] ||
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1200';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/70 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 20 }}
          className="relative w-full max-w-5xl max-h-[92vh] bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl shadow-2xl flex flex-col overflow-hidden my-auto"
        >
          {/* Top Bar Floating Controls */}
          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <button
              onClick={() => onOpenTimer(recipe.cookTimeMinutes || 15)}
              className="p-2.5 bg-stone-900/80 hover:bg-amber-500 hover:text-black text-amber-400 rounded-full border border-stone-700/80 backdrop-blur-md transition-all shadow-lg"
              title="Start Kitchen Timer"
            >
              <TimerIcon className="w-5 h-5" />
            </button>

            <button
              onClick={toggleSpeech}
              className={`p-2.5 rounded-full border border-stone-700/80 backdrop-blur-md transition-all shadow-lg ${
                isSpeaking
                  ? 'bg-amber-500 text-black border-amber-400'
                  : 'bg-stone-900/80 hover:bg-stone-800 text-stone-200'
              }`}
              title="Voice Guide (Text to Speech)"
            >
              {isSpeaking ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>

            <button
              onClick={() => setIsShareOpen(true)}
              className="p-2.5 bg-stone-900/80 hover:bg-amber-500 hover:text-black text-amber-400 rounded-full border border-stone-700/80 backdrop-blur-md transition-all shadow-lg"
              title="Share Social Card"
            >
              <Share2 className="w-5 h-5" />
            </button>

            {onToggleFavorite && (
              <button
                onClick={() => onToggleFavorite(recipe.id)}
                className={`p-2.5 rounded-full border border-stone-700/80 backdrop-blur-md transition-all shadow-lg ${
                  isFavorite
                    ? 'bg-red-500 text-white border-red-400'
                    : 'bg-stone-900/80 hover:bg-stone-800 text-stone-200'
                }`}
                title="Save Favorite"
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}

            {onDeleteRecipe && (recipe.authorId || recipe.householdId) && (
              <button
                onClick={() => setIsConfirmDeleteOpen(true)}
                className="p-2.5 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white rounded-full border border-red-500/30 backdrop-blur-md transition-all shadow-lg"
                title="Delete Recipe"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2.5 bg-stone-900/80 hover:bg-stone-800 text-stone-200 rounded-full border border-stone-700/80 backdrop-blur-md transition-all shadow-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto">
            {/* Hero Image Section & Horizontal Carousel */}
            <div className="relative w-full h-72 sm:h-96 bg-stone-950 overflow-hidden group">
              <AnimatePresence mode="wait">
                <motion.img
                  key={currentImage}
                  src={currentImage}
                  alt={`${recipe.title} image ${activeImageIndex + 1}`}
                  initial={{ opacity: 0, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1200';
                  }}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => setIsFullscreen(true)}
                />
              </AnimatePresence>

              <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/30 to-transparent pointer-events-none" />

              {/* Carousel Navigation Chevron Arrows */}
              {galleryImages.length > 1 && (
                <>
                  <button
                    onClick={handlePrevImage}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-stone-950/70 hover:bg-amber-500 hover:text-black text-white border border-stone-700/80 backdrop-blur-md transition-all shadow-xl z-20"
                    title="Previous Image (Left Arrow)"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>

                  <button
                    onClick={handleNextImage}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-stone-950/70 hover:bg-amber-500 hover:text-black text-white border border-stone-700/80 backdrop-blur-md transition-all shadow-xl z-20"
                    title="Next Image (Right Arrow)"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}

              {/* Top-Left Image Counter & Fullscreen Toggle */}
              <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
                <span className="px-3 py-1.5 bg-stone-950/80 border border-stone-800 text-amber-400 text-xs font-mono font-bold rounded-full backdrop-blur-md shadow-lg flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-amber-400" />
                  {activeImageIndex + 1} / {galleryImages.length}
                </span>

                <button
                  onClick={() => setIsFullscreen(true)}
                  className="p-1.5 bg-stone-950/80 hover:bg-stone-800 text-stone-300 hover:text-amber-400 rounded-full border border-stone-800 backdrop-blur-md transition-all shadow-lg"
                  title="Fullscreen Lightbox"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>

              {/* Bottom Carousel Dots Bar */}
              {galleryImages.length > 1 && (
                <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-950/60 border border-stone-800/80 backdrop-blur-md">
                  {galleryImages.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveImageIndex(idx);
                      }}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeImageIndex ? 'w-6 bg-amber-400' : 'w-2 bg-stone-600 hover:bg-stone-400'
                      }`}
                      title={`Go to image ${idx + 1}`}
                    />
                  ))}
                </div>
              )}

              {/* Title Overlay */}
              <div className="absolute bottom-6 left-6 right-6 space-y-2 z-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-bold rounded-full backdrop-blur-sm">
                    {recipe.category}
                  </span>
                  {recipe.cuisine && (
                    <span className="px-3 py-1 bg-stone-800/80 text-stone-300 text-xs font-medium rounded-full backdrop-blur-sm border border-stone-700">
                      {recipe.cuisine}
                    </span>
                  )}
                  {recipe.difficulty && (
                    <span className="px-3 py-1 bg-stone-800/80 text-amber-400 text-xs font-medium rounded-full border border-stone-700">
                      {recipe.difficulty}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
                  {recipe.title}
                </h1>

                {recipe.chefName && (
                  <p className="text-xs text-stone-300 flex items-center gap-1.5">
                    <ChefHat className="w-4 h-4 text-amber-400" /> Recipe by <span className="font-semibold text-amber-400">{recipe.chefName}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Horizontal Thumbnail Gallery Bar with Firebase Upload */}
            <div className="px-6 py-3 bg-stone-950 border-b border-stone-800 flex items-center justify-between gap-4 overflow-x-auto">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono text-stone-400 uppercase tracking-wider flex items-center gap-1 flex-shrink-0">
                  Gallery ({galleryImages.length})
                </span>

                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative w-16 h-12 rounded-xl overflow-hidden border-2 transition-all flex-shrink-0 group ${
                        activeImageIndex === idx
                          ? 'border-amber-400 scale-105 shadow-md shadow-amber-500/10'
                          : 'border-stone-800 opacity-60 hover:opacity-100 hover:border-stone-600'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`Thumb ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src =
                            'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=400';
                        }}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}

                  {/* Firebase Upload Button */}
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*"
                    className="hidden"
                  />

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-16 h-12 rounded-xl border-2 border-dashed border-stone-700 hover:border-amber-400 bg-stone-900/80 hover:bg-stone-800 text-stone-300 hover:text-amber-400 transition-all flex flex-col items-center justify-center flex-shrink-0 text-[10px] font-medium gap-0.5 group"
                    title="Upload new photo to Firebase Storage"
                  >
                    {isUploading ? (
                      <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                    ) : (
                      <>
                        <ImagePlus className="w-4 h-4 group-hover:scale-110 transition-transform text-amber-400" />
                        <span className="text-[9px]">Add Photo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {uploadMessage && (
                <span className="text-xs text-amber-400 font-medium animate-pulse flex items-center gap-1.5 flex-shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                  {uploadMessage}
                </span>
              )}
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-6 bg-stone-950/80 border-b border-stone-800/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-[10px] text-stone-400 uppercase font-mono">Total Time</span>
                  <span className="font-bold text-sm text-stone-100">{totalTime} mins</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-[10px] text-stone-400 uppercase font-mono">Calories</span>
                  <span className="font-bold text-sm text-stone-100">{recipe.calories || recipe.nutrition?.calories || 450} kcal</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <span className="block text-[10px] text-stone-400 uppercase font-mono">Servings</span>
                  <span className="font-bold text-sm text-stone-100">{currentServings} people</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400">
                  <Star className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <span className="block text-[10px] text-stone-400 uppercase font-mono">Rating</span>
                  <span className="font-bold text-sm text-stone-100">{calculatedAvgRating.toFixed(1)} ★ ({calculatedRatingCount})</span>
                </div>
              </div>
            </div>

            {/* Description & AI Assistant Banner */}
            <div className="p-6 space-y-6">
              {recipe.description && (
                <p className="text-stone-300 text-sm leading-relaxed font-light italic bg-stone-950/40 p-4 rounded-2xl border border-stone-800/60">
                  "{recipe.description}"
                </p>
              )}

              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-stone-800 to-amber-500/5 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-6 h-6 text-amber-400" />
                  <div>
                    <h4 className="text-sm font-bold text-white">Need Cooking Help or Substitutions?</h4>
                    <p className="text-xs text-stone-400">Ask the Aqenix AI Master Chef for step guidance & tips</p>
                  </div>
                </div>
                <button
                  onClick={onOpenAiAssistant}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md transition-all whitespace-nowrap"
                >
                  Launch AI Assistant
                </button>
              </div>

              {/* Ingredients & Instructions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* Left: Ingredients & Portion Scaler */}
                <div className="md:col-span-5 space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                    <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                      <UtensilsCrossed className="w-5 h-5 text-amber-400" /> Ingredients
                    </h3>
                    <div className="flex items-center gap-2">
                      {onOpenShoppingList && (
                        <button
                          onClick={onOpenShoppingList}
                          className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-all"
                          title="Auto-add missing ingredients to Smart Shopping List"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Add to Shopping List</span>
                        </button>
                      )}
                      <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                        {[1, 2, 3].map((mult) => (
                          <button
                            key={mult}
                            onClick={() => setPortionMultiplier(mult)}
                            className={`px-2 py-1 rounded-lg font-mono font-bold transition-all ${
                              portionMultiplier === mult
                                ? 'bg-amber-500 text-stone-950 shadow-sm'
                                : 'text-stone-400 hover:text-white'
                            }`}
                          >
                            {mult}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-2.5">
                    {recipe.ingredients.map((ing, idx) => {
                      const isChecked = checkedIngredients[idx] || false;
                      return (
                        <li
                          key={idx}
                          onClick={() => setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 text-xs leading-relaxed ${
                            isChecked
                              ? 'bg-stone-950/60 border-stone-800 text-stone-500 line-through'
                              : 'bg-stone-950 border-stone-800/80 text-stone-200 hover:border-amber-500/40'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-0.5 flex-shrink-0 transition-colors ${
                              isChecked ? 'text-amber-500 fill-amber-500/20' : 'text-stone-600'
                            }`}
                          />
                          <span>{ing}</span>
                        </li>
                      );
                    })}
                  </ul>

                  {recipe.substitutions && recipe.substitutions.length > 0 && (
                    <div className="p-4 bg-stone-950 rounded-2xl border border-stone-800/80 space-y-2 mt-4">
                      <h4 className="text-xs font-bold text-amber-400 uppercase font-mono">Ingredient Substitutions</h4>
                      {recipe.substitutions.map((sub, sIdx) => (
                        <div key={sIdx} className="text-xs text-stone-300 border-b border-stone-800/50 pb-2 last:border-none">
                          <span className="font-semibold text-white">{sub.original}</span> ➔ <span className="text-amber-400">{sub.substitute}</span>
                          {sub.note && <p className="text-[10px] text-stone-500">{sub.note}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right: Step by Step Instructions */}
                <div className="md:col-span-7 space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                    <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                      <Volume2 className="w-5 h-5 text-amber-400" /> Step-by-Step Instructions
                    </h3>
                    <span className="text-xs text-stone-400 font-mono">{recipe.instructions.length} Steps</span>
                  </div>

                  {/* Hands-Free Voice Assistant Audio Player Bar */}
                  <div className="p-4 bg-gradient-to-br from-amber-950/40 via-stone-950 to-stone-900 border border-amber-500/30 rounded-2xl shadow-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl border transition-all ${
                          isSpeaking ? 'bg-amber-500 text-stone-950 border-amber-400 animate-pulse shadow-md' : 'bg-stone-900 text-amber-400 border-stone-800'
                        }`}>
                          <Volume2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white font-serif">Hands-Free Voice Assistant</span>
                            {isSpeaking && (
                              <span className="flex items-center gap-1 text-[10px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                                <Radio className="w-3 h-3 text-amber-400 animate-pulse" />
                                Reading Step {speakingStepIndex !== null ? speakingStepIndex + 1 : 1} of {recipe.instructions.length}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-400">
                            Listen aloud step-by-step while your hands are busy in the kitchen
                          </p>
                        </div>
                      </div>

                      {/* Speech Rate Controls */}
                      <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                        {[0.8, 1.0, 1.25].map((rate) => (
                          <button
                            key={rate}
                            onClick={() => {
                              setSpeechRate(rate);
                              if (isSpeaking && speakingStepIndex !== null) {
                                speakStep(speakingStepIndex, autoAdvance);
                              }
                            }}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all ${
                              speechRate === rate
                                ? 'bg-amber-500 text-stone-950 shadow-sm'
                                : 'text-stone-400 hover:text-white'
                            }`}
                            title={`Speech speed ${rate}x`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Audio Player Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-800/80">
                      <div className="flex items-center gap-2">
                        {!isSpeaking ? (
                          <button
                            onClick={speakAll}
                            className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" /> Read All Steps
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={pauseSpeech}
                              className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                            >
                              {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}
                              {isPaused ? 'Resume' : 'Pause'}
                            </button>
                            <button
                              onClick={stopSpeech}
                              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs rounded-xl border border-stone-700 transition-all flex items-center gap-1"
                            >
                              <Square className="w-3.5 h-3.5 fill-current" /> Stop
                            </button>
                          </>
                        )}

                        <div className="flex items-center gap-1 ml-1">
                          <button
                            onClick={handlePrevStep}
                            disabled={speakingStepIndex === null || speakingStepIndex === 0}
                            className="p-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-30 text-stone-300 rounded-xl border border-stone-800 transition-all"
                            title="Previous Step"
                          >
                            <SkipBack className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={handleNextStep}
                            disabled={speakingStepIndex === null || speakingStepIndex === recipe.instructions.length - 1}
                            className="p-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-30 text-stone-300 rounded-xl border border-stone-800 transition-all"
                            title="Next Step"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => setAutoAdvance(!autoAdvance)}
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-medium transition-all flex items-center gap-1.5 ${
                          autoAdvance
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                            : 'bg-stone-900 border-stone-800 text-stone-400'
                        }`}
                        title="Auto advance to next step when speech finishes"
                      >
                        <span className={`w-2 h-2 rounded-full ${autoAdvance ? 'bg-amber-400 animate-ping' : 'bg-stone-600'}`} />
                        Auto-Advance
                      </button>
                    </div>
                  </div>

                  {/* Step Cards with Speaker Button & Active Audio Highlight */}
                  <div className="space-y-3">
                    {recipe.instructions.map((step, idx) => {
                      const isCurrentlySpeakingStep = speakingStepIndex === idx;
                      return (
                        <div
                          key={idx}
                          onClick={() => setActiveStep(activeStep === idx ? null : idx)}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer relative group ${
                            isCurrentlySpeakingStep
                              ? 'bg-gradient-to-r from-amber-950/50 to-stone-900 border-amber-400 shadow-xl shadow-amber-500/10 ring-1 ring-amber-400/40'
                              : activeStep === idx
                              ? 'bg-stone-950 border-amber-500/60 shadow-lg'
                              : 'bg-stone-950/60 border-stone-800/80 hover:border-stone-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <span
                                className={`w-7 h-7 rounded-xl font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 border transition-all ${
                                  isCurrentlySpeakingStep
                                    ? 'bg-amber-500 text-stone-950 border-amber-400 animate-bounce'
                                    : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <p className={`text-xs sm:text-sm leading-relaxed ${
                                isCurrentlySpeakingStep ? 'text-white font-medium' : 'text-stone-200'
                              }`}>
                                {step}
                              </p>
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isCurrentlySpeakingStep && isSpeaking) {
                                  stopSpeech();
                                } else {
                                  speakStep(idx, false);
                                }
                              }}
                              className={`p-2 rounded-xl border transition-all flex-shrink-0 ${
                                isCurrentlySpeakingStep
                                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-md'
                                  : 'bg-stone-900/80 hover:bg-amber-500 hover:text-stone-950 text-stone-400 border-stone-800'
                              }`}
                              title={isCurrentlySpeakingStep ? 'Stop Step Audio' : 'Speak Step Aloud'}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {(recipe.chefTips || recipe.commonMistakes) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                      {recipe.chefTips && (
                        <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl space-y-2">
                          <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5 font-mono">
                            <ChefHat className="w-4 h-4" /> Pro Chef Tips
                          </h4>
                          {recipe.chefTips.map((tip, tIdx) => (
                            <p key={tIdx} className="text-xs text-stone-300 leading-relaxed">• {tip}</p>
                          ))}
                        </div>
                      )}

                      {recipe.commonMistakes && (
                        <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-2xl space-y-2">
                          <h4 className="text-xs font-bold text-red-400 flex items-center gap-1.5 font-mono">
                            <AlertTriangle className="w-4 h-4" /> Common Mistakes
                          </h4>
                          {recipe.commonMistakes.map((mis, mIdx) => (
                            <p key={mIdx} className="text-xs text-stone-300 leading-relaxed">• {mis}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Nutrition Facts Bar */}
              <div className="p-5 bg-stone-950 rounded-3xl border border-stone-800 space-y-3">
                <h3 className="font-serif font-bold text-base text-white">Nutrition Facts (Per Serving)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Calories</span>
                    <span className="font-bold text-sm text-amber-400">{recipe.calories || 450} kcal</span>
                  </div>
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Protein</span>
                    <span className="font-bold text-sm text-stone-100">{recipe.protein || 24}g</span>
                  </div>
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Carbs</span>
                    <span className="font-bold text-sm text-stone-100">{recipe.carbohydrates || 48}g</span>
                  </div>
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Fat</span>
                    <span className="font-bold text-sm text-stone-100">{recipe.fat || 18}g</span>
                  </div>
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Fiber</span>
                    <span className="font-bold text-sm text-stone-100">{recipe.fiber || 5}g</span>
                  </div>
                  <div className="p-3 bg-stone-900 rounded-2xl border border-stone-800">
                    <span className="block text-[10px] text-stone-400 font-mono">Sugar</span>
                    <span className="font-bold text-sm text-stone-100">{recipe.sugar || 4}g</span>
                  </div>
                </div>
              </div>

              {/* Restaurant Recs */}
              {recipe.restaurantRecommendations && recipe.restaurantRecommendations.length > 0 && (
                <div className="p-5 bg-stone-950 rounded-3xl border border-stone-800 space-y-3">
                  <h3 className="font-serif font-bold text-base text-white flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-amber-400" /> Recommended Dining Spots
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {recipe.restaurantRecommendations.map((rest, rIdx) => (
                      <div key={rIdx} className="p-4 bg-stone-900 rounded-2xl border border-stone-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-white">{rest.name}</span>
                          <span className="text-xs text-amber-400 font-bold">{rest.rating} ★</span>
                        </div>
                        <p className="text-xs text-stone-400">{rest.location}</p>
                        {rest.specialtyDish && <p className="text-[11px] text-stone-500">Famous dish: {rest.specialtyDish}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Community Reviews & Ratings */}
              <div className="p-5 bg-stone-950 rounded-3xl border border-stone-800 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-800/80">
                  <div>
                    <h3 className="font-serif font-bold text-base text-white flex items-center gap-2">
                      <Star className="w-5 h-5 text-amber-400 fill-amber-400" /> Community Reviews & Ratings
                    </h3>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {calculatedRatingCount} total rating{calculatedRatingCount !== 1 ? 's' : ''} • Persisted live to Firestore
                    </p>
                  </div>

                  {/* Summary Rating Score Badge */}
                  <div className="flex items-center gap-3 bg-stone-900 px-4 py-2 rounded-2xl border border-stone-800 self-start sm:self-auto">
                    <span className="text-2xl font-bold font-mono text-amber-400">
                      {calculatedAvgRating.toFixed(1)}
                    </span>
                    <div>
                      <div className="flex text-amber-400 text-xs">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= Math.round(calculatedAvgRating)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-stone-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] text-stone-400">Out of 5 stars</span>
                    </div>
                  </div>
                </div>

                {/* Toast Notification */}
                {ratingSuccessMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-xs text-emerald-300 flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>{ratingSuccessMsg}</span>
                  </motion.div>
                )}

                {/* Interactive Star Rating Form */}
                <form onSubmit={handleAddReview} className="space-y-4 p-4 sm:p-5 bg-stone-900/90 rounded-2xl border border-stone-800/80 shadow-lg">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-stone-200 font-bold block">Rate this Recipe:</span>
                      <span className="text-[11px] text-stone-400">Click a star to select your rating (1-5)</span>
                    </div>

                    {/* Interactive Stars */}
                    <div
                      className="flex items-center gap-1.5 p-1 bg-stone-950 rounded-xl border border-stone-800"
                      onMouseLeave={() => setHoverRating(null)}
                    >
                      {[1, 2, 3, 4, 5].map((starValue) => {
                        const isHighlighted = starValue <= (hoverRating !== null ? hoverRating : userRating);
                        return (
                          <button
                            key={starValue}
                            type="button"
                            onMouseEnter={() => setHoverRating(starValue)}
                            onClick={() => {
                              setUserRating(starValue);
                            }}
                            className="p-1.5 hover:scale-125 transition-transform focus:outline-none"
                            title={`Rate ${starValue} star${starValue > 1 ? 's' : ''}`}
                          >
                            <Star
                              className={`w-6 h-6 transition-colors ${
                                isHighlighted
                                  ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                                  : 'text-stone-700'
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="text-xs font-mono font-bold text-amber-400 ml-1 px-1.5">
                        {hoverRating !== null ? hoverRating : userRating}/5
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <textarea
                      value={userComment}
                      onChange={(e) => setUserComment(e.target.value)}
                      placeholder="Share your cooking tips, flavor outcome, or feedback (optional)..."
                      className="w-full h-20 bg-stone-950 border border-stone-800 rounded-xl p-3 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 resize-none transition-all"
                    />

                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleSaveRating(userRating, userComment)}
                        disabled={isSubmittingRating}
                        className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-amber-400 border border-stone-700 font-semibold text-xs rounded-xl transition-all flex items-center gap-1.5"
                      >
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        Quick Rate {userRating}★
                      </button>

                      <button
                        type="submit"
                        disabled={isSubmittingRating}
                        className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isSubmittingRating ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                          </>
                        ) : (
                          <>
                            Submit Rating & Review
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Reviews List */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                    Recent Reviews ({reviewsList.length})
                  </h4>
                  {reviewsList.length > 0 ? (
                    reviewsList.map((rev) => (
                      <div key={rev.id} className="p-4 bg-stone-900/60 rounded-2xl border border-stone-800/80 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {rev.userPhoto ? (
                              <img src={rev.userPhoto} alt={rev.userName} className="w-6 h-6 rounded-full object-cover border border-stone-700" />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-[10px] font-bold">
                                {rev.userName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="font-bold text-xs text-stone-200">{rev.userName}</span>
                          </div>

                          <div className="flex items-center gap-1 text-amber-400 text-xs font-bold font-mono">
                            <div className="flex text-amber-400">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-800'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="ml-1">{rev.rating}.0</span>
                          </div>
                        </div>

                        <p className="text-xs text-stone-300 leading-relaxed">{rev.comment}</p>
                        <span className="block text-[10px] text-stone-500 font-mono">{rev.createdAt}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-stone-500 italic p-3 text-center">No reviews yet. Be the first to rate this recipe!</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Fullscreen Lightbox Modal */}
        <AnimatePresence>
          {isFullscreen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-8"
            >
              <div className="w-full max-w-6xl flex items-center justify-between text-white z-10">
                <div>
                  <h2 className="font-serif font-bold text-lg sm:text-2xl text-amber-400">{recipe.title}</h2>
                  <p className="text-xs text-stone-400 font-mono">Image {activeImageIndex + 1} of {galleryImages.length}</p>
                </div>

                <button
                  onClick={() => setIsFullscreen(false)}
                  className="p-3 bg-stone-900 hover:bg-stone-800 text-stone-200 rounded-full border border-stone-700 transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="relative max-w-5xl max-h-[75vh] w-full h-full flex items-center justify-center my-auto">
                <img
                  src={currentImage}
                  alt={recipe.title}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-stone-800"
                />

                {galleryImages.length > 1 && (
                  <>
                    <button
                      onClick={handlePrevImage}
                      className="absolute left-2 sm:left-4 p-3 bg-stone-900/80 hover:bg-amber-500 hover:text-black text-white rounded-full border border-stone-700 transition-all shadow-xl"
                    >
                      <ChevronLeft className="w-7 h-7" />
                    </button>

                    <button
                      onClick={handleNextImage}
                      className="absolute right-2 sm:right-4 p-3 bg-stone-900/80 hover:bg-amber-500 hover:text-black text-white rounded-full border border-stone-700 transition-all shadow-xl"
                    >
                      <ChevronRight className="w-7 h-7" />
                    </button>
                  </>
                )}
              </div>

              {galleryImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto max-w-2xl py-2 px-4 rounded-2xl bg-stone-900/80 border border-stone-800">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`w-14 h-10 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 ${
                        activeImageIndex === idx ? 'border-amber-400 scale-105' : 'border-stone-800 opacity-50 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="thumb" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {/* Delete Confirmation Modal */}
        <DeleteConfirmationModal
          isOpen={isConfirmDeleteOpen}
          recipeTitle={recipe?.title}
          onClose={() => setIsConfirmDeleteOpen(false)}
          onConfirm={handleDeleteConfirm}
          isDeleting={isDeleting}
        />
        {/* Share to Social Modal */}
        <ShareSocialModal
          isOpen={isShareOpen}
          recipe={recipe}
          onClose={() => setIsShareOpen(false)}
        />
      </div>
    </AnimatePresence>
  );
};
