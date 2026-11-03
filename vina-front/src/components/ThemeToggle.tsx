import React from 'react';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ isDark, onToggle, className = '' }) => {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`relative inline-flex items-center justify-center p-2 rounded-xl transition-all duration-300 cursor-pointer ${
        isDark
          ? 'bg-slate-800/80 text-amber-400 hover:bg-slate-700/80 border border-slate-700 hover:border-amber-500/40 shadow-inner'
          : 'bg-white/90 text-blue-900 hover:bg-slate-100 border border-slate-200 hover:border-amber-500/50 shadow-sm'
      } ${className}`}
      title={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
      aria-label="Basculer le thème clair / sombre"
    >
      <div className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <Sun className="w-4 h-4 transition-transform duration-300 hover:rotate-45 text-[#d4af37]" />
        ) : (
          <Moon className="w-4 h-4 transition-transform duration-300 hover:-rotate-12 text-blue-900" />
        )}
      </div>
    </button>
  );
};
