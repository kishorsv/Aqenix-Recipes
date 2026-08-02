import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  Sparkles,
  Clock,
  Users,
  Utensils,
  ChefHat,
  Loader2,
  Globe,
  Flame,
  LayoutGrid,
  Smartphone
} from 'lucide-react';
import { toPng, toBlob } from 'html-to-image';
import { Recipe } from '../types';

interface ShareSocialModalProps {
  isOpen: boolean;
  recipe: Recipe | null;
  onClose: () => void;
}

type CardTheme = 'dark-luxe' | 'gourmet-linen' | 'sunset-spice';
type CardFormat = 'square' | 'portrait';

export const ShareSocialModal: React.FC<ShareSocialModalProps> = ({
  isOpen,
  recipe,
  onClose
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<CardTheme>('dark-luxe');
  const [format, setFormat] = useState<CardFormat>('portrait');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen || !recipe) return null;

  const getThemeStyles = () => {
    switch (theme) {
      case 'gourmet-linen':
        return {
          cardBg: 'bg-[#faf8f5] text-stone-900 border-stone-300',
          headerBadge: 'bg-amber-900/10 text-amber-900 border-amber-800/20',
          accentText: 'text-amber-800',
          subText: 'text-stone-600',
          statBg: 'bg-stone-200/60 border-stone-300/80 text-stone-800',
          divider: 'border-stone-300',
          watermarkBg: 'bg-amber-950 text-amber-100'
        };
      case 'sunset-spice':
        return {
          cardBg: 'bg-gradient-to-br from-[#2a080c] via-[#1a0c1a] to-[#0d0914] text-amber-50 border-rose-500/30',
          headerBadge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          accentText: 'text-amber-400',
          subText: 'text-rose-200/80',
          statBg: 'bg-rose-950/40 border-rose-500/20 text-amber-100',
          divider: 'border-rose-900/50',
          watermarkBg: 'bg-rose-950/80 text-rose-200 border-t border-rose-800/40'
        };
      case 'dark-luxe':
      default:
        return {
          cardBg: 'bg-stone-950 text-stone-100 border-amber-500/30',
          headerBadge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
          accentText: 'text-amber-400',
          subText: 'text-stone-400',
          statBg: 'bg-stone-900/90 border-stone-800 text-stone-200',
          divider: 'border-stone-800',
          watermarkBg: 'bg-stone-900 text-stone-300 border-t border-stone-800'
        };
    }
  };

  const themeStyle = getThemeStyles();

  const handleDownloadImage = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    setStatusMessage('Rendering high-res card...');

    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2.5
      });
      const link = document.createElement('a');
      link.download = `${recipe.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-card.png`;
      link.href = dataUrl;
      link.click();
      setStatusMessage('Downloaded successfully!');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      console.error('Failed to export image:', err);
      setStatusMessage('Error exporting image. Try again.');
      setTimeout(() => setStatusMessage(null), 3000);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyImage = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    setStatusMessage('Generating image for clipboard...');

    try {
      const blob = await toBlob(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2
      });

      if (blob && navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([
          new ClipboardItem({ [blob.type]: blob })
        ]);
        setCopiedImage(true);
        setStatusMessage('Image copied to clipboard!');
        setTimeout(() => {
          setCopiedImage(false);
          setStatusMessage(null);
        }, 3000);
      } else {
        // Fallback to text copy if image clipboard write is blocked
        await handleCopyLink();
      }
    } catch (err) {
      console.error('Clipboard write error:', err);
      setStatusMessage('Could not write image to clipboard. Downloading instead...');
      await handleDownloadImage();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNativeShare = async () => {
    if (!cardRef.current) return;
    setIsGenerating(true);
    setStatusMessage('Preparing share sheet...');

    try {
      const blob = await toBlob(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      if (blob && navigator.share) {
        const file = new File([blob], `${recipe.title}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: recipe.title,
            text: `Check out this recipe for ${recipe.title} on Heirloom Recipe Vault!`,
            files: [file]
          });
          setStatusMessage('Shared successfully!');
          setTimeout(() => setStatusMessage(null), 3000);
          setIsGenerating(false);
          return;
        }
      }
      
      // Fallback
      if (navigator.share) {
        await navigator.share({
          title: recipe.title,
          text: `Check out this recipe for ${recipe.title}! Ingredients: ${recipe.ingredients.slice(0, 4).join(', ')}`,
          url: window.location.href
        });
      } else {
        await handleCopyLink();
      }
    } catch (err) {
      console.error('Share error:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLink = async () => {
    const textToCopy = `🍳 ${recipe.title}\n⏱️ ${recipe.cookTimeMinutes} mins | 🍽️ ${recipe.servings} servings\n\nIngredients:\n${recipe.ingredients.map(i => `• ${i}`).join('\n')}\n\nView full recipe on Heirloom Recipe Vault!`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedLink(true);
      setStatusMessage('Recipe summary copied!');
      setTimeout(() => {
        setCopiedLink(false);
        setStatusMessage(null);
      }, 3000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-lg overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-4xl bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
        >
          {/* Header Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-40 p-2 bg-stone-950/80 hover:bg-stone-800 text-stone-400 hover:text-white rounded-full border border-stone-800 transition-all shadow-md"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Left Panel: Controls & Options */}
          <div className="w-full md:w-80 p-5 sm:p-6 bg-stone-950 border-b md:border-b-0 md:border-r border-stone-800 flex flex-col justify-between space-y-6 overflow-y-auto">
            <div className="space-y-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-amber-400" />
                  <h3 className="font-serif font-bold text-lg text-white">Share Card</h3>
                </div>
                <p className="text-xs text-stone-400">
                  Generate a stunning visual recipe card for Instagram, Pinterest, or messaging.
                </p>
              </div>

              {/* Theme Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Theme Palette
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setTheme('dark-luxe')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all flex flex-col items-center gap-1.5 ${
                      theme === 'dark-luxe'
                        ? 'bg-amber-500/10 border-amber-500 text-amber-400 font-bold shadow-md'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-stone-950 border border-amber-500/50" />
                    Dark Luxe
                  </button>

                  <button
                    onClick={() => setTheme('gourmet-linen')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all flex flex-col items-center gap-1.5 ${
                      theme === 'gourmet-linen'
                        ? 'bg-amber-500/10 border-amber-500 text-amber-400 font-bold shadow-md'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-[#faf8f5] border border-stone-400" />
                    Linen
                  </button>

                  <button
                    onClick={() => setTheme('sunset-spice')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all flex flex-col items-center gap-1.5 ${
                      theme === 'sunset-spice'
                        ? 'bg-amber-500/10 border-amber-500 text-amber-400 font-bold shadow-md'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-purple-900 to-rose-600 border border-rose-400" />
                    Sunset
                  </button>
                </div>
              </div>

              {/* Format Switcher */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                  <LayoutGrid className="w-3.5 h-3.5 text-amber-400" /> Card Format
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setFormat('portrait')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all flex items-center justify-center gap-2 ${
                      format === 'portrait'
                        ? 'bg-amber-500/10 border-amber-500 text-amber-400 font-bold'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" /> Story (4:5)
                  </button>
                  <button
                    onClick={() => setFormat('square')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all flex items-center justify-center gap-2 ${
                      format === 'square'
                        ? 'bg-amber-500/10 border-amber-500 text-amber-400 font-bold'
                        : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" /> Square (1:1)
                  </button>
                </div>
              </div>

              {/* Status Message Notification */}
              {statusMessage && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 flex items-center gap-2 animate-fadeIn">
                  <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 animate-spin" />
                  <span>{statusMessage}</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-4 border-t border-stone-800">
              <button
                onClick={handleDownloadImage}
                disabled={isGenerating}
                className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Download Image (PNG)</span>
              </button>

              <button
                onClick={handleCopyImage}
                disabled={isGenerating}
                className="w-full py-2.5 px-4 bg-stone-900 hover:bg-stone-800 text-stone-200 font-semibold text-xs rounded-xl border border-stone-800 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {copiedImage ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedImage ? 'Copied Image!' : 'Copy Image to Clipboard'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleNativeShare}
                  disabled={isGenerating}
                  className="py-2.5 px-3 bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-medium rounded-xl border border-stone-800 transition-all flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5 text-amber-400" /> Share
                </button>
                <button
                  onClick={handleCopyLink}
                  className="py-2.5 px-3 bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-medium rounded-xl border border-stone-800 transition-all flex items-center justify-center gap-1.5"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Globe className="w-3.5 h-3.5 text-amber-400" />}
                  {copiedLink ? 'Copied' : 'Copy Text'}
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Live Card Preview Canvas */}
          <div className="flex-1 p-6 sm:p-8 bg-stone-900/60 overflow-y-auto flex items-center justify-center">
            <div
              ref={cardRef}
              className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden transition-all relative ${themeStyle.cardBg} ${
                format === 'square' ? 'aspect-square' : 'aspect-[4/5]'
              }`}
            >
              {/* Card Container Layout */}
              <div className="p-6 h-full flex flex-col justify-between space-y-4 relative z-10">
                {/* Header Branding Badge */}
                <div className="flex items-center justify-between">
                  <div className={`px-3 py-1 rounded-full border text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5 ${themeStyle.headerBadge}`}>
                    <ChefHat className="w-3.5 h-3.5" />
                    <span>Heirloom Vault</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-mono opacity-80">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    <span>{recipe.category || 'Recipe'}</span>
                  </div>
                </div>

                {/* Main Hero Section: Recipe Image & Title */}
                <div className="space-y-3">
                  {recipe.imageUrl ? (
                    <div className="w-full h-36 sm:h-44 rounded-2xl overflow-hidden border border-black/20 shadow-md relative">
                      <img
                        src={recipe.imageUrl}
                        alt={recipe.title}
                        className="w-full h-full object-cover"
                        crossOrigin="anonymous"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    </div>
                  ) : (
                    <div className="w-full h-28 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                      <Utensils className="w-10 h-10 text-amber-500/60" />
                    </div>
                  )}

                  <div>
                    <h2 className="font-serif font-extrabold text-xl sm:text-2xl leading-snug tracking-tight">
                      {recipe.title}
                    </h2>
                    <p className={`text-xs mt-1 font-sans ${themeStyle.subText}`}>
                      {recipe.cuisine} Cuisine • {recipe.difficulty || 'Medium'}
                    </p>
                  </div>
                </div>

                {/* Core Stats Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className={`p-2.5 rounded-2xl border text-center ${themeStyle.statBg}`}>
                    <Clock className="w-3.5 h-3.5 mx-auto mb-1 text-amber-500" />
                    <span className="block text-[10px] font-medium opacity-70">Cook Time</span>
                    <span className="text-xs font-bold font-mono">{recipe.cookTimeMinutes || 20}m</span>
                  </div>

                  <div className={`p-2.5 rounded-2xl border text-center ${themeStyle.statBg}`}>
                    <Users className="w-3.5 h-3.5 mx-auto mb-1 text-amber-500" />
                    <span className="block text-[10px] font-medium opacity-70">Yield</span>
                    <span className="text-xs font-bold font-mono">{recipe.servings || 4} Servings</span>
                  </div>

                  <div className={`p-2.5 rounded-2xl border text-center ${themeStyle.statBg}`}>
                    <Utensils className="w-3.5 h-3.5 mx-auto mb-1 text-amber-500" />
                    <span className="block text-[10px] font-medium opacity-70">Ingredients</span>
                    <span className="text-xs font-bold font-mono">{recipe.ingredients.length} Items</span>
                  </div>
                </div>

                {/* Featured Ingredients Preview */}
                <div className={`pt-3 border-t space-y-1.5 ${themeStyle.divider}`}>
                  <span className="text-[10px] uppercase tracking-wider font-bold opacity-60">
                    Key Ingredients
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {recipe.ingredients.slice(0, 4).map((ing, i) => (
                      <span
                        key={i}
                        className={`text-[10px] px-2 py-0.5 rounded-md border font-medium ${themeStyle.statBg}`}
                      >
                        {ing}
                      </span>
                    ))}
                    {recipe.ingredients.length > 4 && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-mono ${themeStyle.statBg}`}>
                        +{recipe.ingredients.length - 4} more
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Watermark */}
                <div className={`-mx-6 -mb-6 p-3 text-center text-[10px] font-mono font-medium flex items-center justify-center gap-2 ${themeStyle.watermarkBg}`}>
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Heirloom Recipe Vault • Share & Discover Recipes</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
