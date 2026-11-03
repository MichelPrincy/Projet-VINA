import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateLanding: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isDark,
  onToggleTheme,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateLanding,
}) => {
  return (
    <header
      className={`vina-topbar sticky top-0 z-50 backdrop-blur-md border-b transition-colors ${
        isDark
          ? 'bg-slate-950/90 border-slate-800/80 text-white'
          : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <button
          onClick={onNavigateLanding}
          className="flex items-center gap-3 cursor-pointer focus-visible:outline-none"
        >
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-600 text-white font-extrabold text-lg shadow-xs">
            V
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-vina-text">
              vina
            </span>
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Pro IA
            </span>
          </div>
        </button>

        {/* Center navigation links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium">
          <a
            href="#presentation"
            className="text-slate-600 hover:text-blue-600 dark:text-vina-body dark:hover:text-white transition-colors"
          >
            Présentation
          </a>
          <a
            href="#phases"
            className="text-slate-600 hover:text-blue-600 dark:text-vina-body dark:hover:text-white transition-colors"
          >
            Phases & Kanban
          </a>
          <a
            href="#evaluation"
            className="text-slate-600 hover:text-blue-600 dark:text-vina-body dark:hover:text-white transition-colors"
          >
            Évaluation IA
          </a>
          <a
            href="#tableaux"
            className="text-slate-600 hover:text-blue-600 dark:text-vina-body dark:hover:text-white transition-colors"
          >
            Tableaux de bord
          </a>
        </nav>

        {/* Right side controls */}
        <div className="flex items-center gap-3">
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

          <button
            onClick={onNavigateLogin}
            className="px-3.5 py-2 text-sm font-semibold rounded-lg text-slate-700 hover:text-slate-900 dark:text-vina-body dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Se connecter
          </button>

          <button
            onClick={onNavigateRegister}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <span>Commencer</span>
            <ArrowRight className="w-4 h-4 text-amber-300" />
          </button>
        </div>
      </div>
    </header>
  );
};

