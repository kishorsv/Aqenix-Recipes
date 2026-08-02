import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Timer, Play, Pause, RotateCcw, X, Volume2, BellRing } from 'lucide-react';

interface CookingTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMinutes?: number;
  recipeTitle?: string;
}

export const CookingTimerModal: React.FC<CookingTimerModalProps> = ({
  isOpen,
  onClose,
  defaultMinutes = 5,
  recipeTitle
}) => {
  const [secondsLeft, setSecondsLeft] = useState(defaultMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [initialDuration, setInitialDuration] = useState(defaultMinutes * 60);

  useEffect(() => {
    setSecondsLeft(defaultMinutes * 60);
    setInitialDuration(defaultMinutes * 60);
    setIsRunning(false);
  }, [defaultMinutes, isOpen]);

  useEffect(() => {
    let interval: any = null;
    if (isRunning && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0 && isRunning) {
      setIsRunning(false);
      // Play timer alarm sound
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 1.2);
      } catch (e) {
        console.log('Audio playback not supported');
      }
    }
    return () => clearInterval(interval);
  }, [isRunning, secondsLeft]);

  if (!isOpen) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const progressPercent = initialDuration > 0 ? ((initialDuration - secondsLeft) / initialDuration) * 100 : 0;

  const setTimerPreset = (mins: number) => {
    setIsRunning(false);
    setSecondsLeft(mins * 60);
    setInitialDuration(mins * 60);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 15 }}
          className="relative w-full max-w-md bg-stone-900 border border-stone-800 text-stone-100 rounded-3xl p-6 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-stone-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-white">Kitchen Timer</h3>
                {recipeTitle && <p className="text-xs text-stone-400 truncate max-w-[220px]">{recipeTitle}</p>}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-white rounded-full hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Timer Display Circle */}
          <div className="py-8 flex flex-col items-center justify-center relative">
            <div className="relative w-48 h-48 rounded-full border-4 border-stone-800 flex items-center justify-center bg-stone-950/80 shadow-inner">
              {/* Circular Progress Indicator */}
              <svg className="absolute inset-0 w-full h-full -rotate-90">
                <circle
                  cx="96"
                  cy="96"
                  r="90"
                  fill="transparent"
                  stroke="rgba(245, 158, 11, 0.2)"
                  strokeWidth="6"
                />
                <circle
                  cx="96"
                  cy="96"
                  r="90"
                  fill="transparent"
                  stroke="#F59E0B"
                  strokeWidth="6"
                  strokeDasharray={565}
                  strokeDashoffset={565 - (565 * progressPercent) / 100}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              </svg>

              <div className="text-center z-10">
                <div className="text-5xl font-mono font-bold tracking-tight text-white">
                  {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                </div>
                {secondsLeft === 0 && (
                  <motion.div
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ repeat: Infinity, duration: 0.8 }}
                    className="flex items-center gap-1 text-amber-400 text-xs font-semibold mt-2"
                  >
                    <BellRing className="w-4 h-4 animate-bounce" /> Time's Up Chef!
                  </motion.div>
                )}
              </div>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap justify-center gap-2 mt-6">
              {[1, 3, 5, 10, 15, 30].map((m) => (
                <button
                  key={m}
                  onClick={() => setTimerPreset(m)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    initialDuration === m * 60
                      ? 'bg-amber-500 text-black font-bold shadow-md'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4 pt-4 border-t border-stone-800">
            <button
              onClick={() => {
                setIsRunning(false);
                setSecondsLeft(initialDuration);
              }}
              className="p-3 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-2xl transition-colors flex items-center justify-center"
              title="Reset"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              onClick={() => setIsRunning(!isRunning)}
              className="flex-1 py-3.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2"
            >
              {isRunning ? (
                <>
                  <Pause className="w-5 h-5 fill-current" /> Pause Timer
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" /> Start Timer
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
