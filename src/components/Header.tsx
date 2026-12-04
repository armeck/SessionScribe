import React from 'react';
import { Theme } from '../types';

interface HeaderProps {
  currentView: string;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onLock: () => void;
  isAuthenticated: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onNavigate,
  theme,
  onThemeChange,
  onLock,
  isAuthenticated,
}) => {
  return (
    <header className="site-header no-print">
      <a
        className="brand"
        href="#dashboard"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('dashboard');
        }}
      >
        Session<span>Scribe</span>
        <svg
          className="brand-quill"
          viewBox="0 0 38 26"
          width="36"
          height="25"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Squiggly ink trail being written */}
          <path
            d="M 1.5 22.2 C 3.6 19.2, 5.4 24, 7.8 21.2 C 9.9 18.8, 11.8 23.4, 14.8 20.8"
            strokeWidth="1.6"
            strokeOpacity="0.85"
          />
          {/* Modern pen barrel & tapered writing cone */}
          <path
            d="M 14.8 20.8 L 16.9 15.6 L 29.9 2.6 A 2.2 2.2 0 0 1 33.0 5.7 L 20.0 18.7 Z"
            fill="currentColor"
            fillOpacity="0.14"
            strokeWidth="1.55"
          />
          {/* Solid pen tip point */}
          <path
            d="M 14.8 20.8 L 15.9 18.1 L 17.5 19.7 Z"
            fill="currentColor"
            strokeWidth="0.9"
          />
          {/* Grip cone & cap ring bands */}
          <line x1="16.9" y1="15.6" x2="20.0" y2="18.7" strokeWidth="1.4" />
          <line x1="27.0" y1="5.5" x2="30.1" y2="8.6" strokeWidth="1.4" />
          {/* Modern pocket clip along upper barrel */}
          <path
            d="M 29.0 3.5 L 27.9 2.4 L 22.6 7.7"
            strokeWidth="1.45"
          />
          {/* Clicker cap nub */}
          <line x1="32.4" y1="3.2" x2="34.0" y2="1.6" strokeWidth="1.75" />
        </svg>
      </a>

      {isAuthenticated && (
        <nav aria-label="Main navigation">
          <a
            href="#dashboard"
            className={currentView === 'dashboard' ? 'active-nav' : ''}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('dashboard');
            }}
          >
            Home
          </a>
          <a
            href="#clients"
            className={currentView.startsWith('client') ? 'active-nav' : ''}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('clients');
            }}
          >
            Clients
          </a>
          <a
            href="#snippets"
            className={currentView.startsWith('snippet') ? 'active-nav' : ''}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('snippets');
            }}
          >
            Snippets
          </a>
          <a
            href="#settings"
            className={currentView === 'settings' ? 'active-nav' : ''}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('settings');
            }}
          >
            Admin
          </a>

          <label className="theme-control" htmlFor="theme-choice">
            <span>Theme</span>
            <select
              id="theme-choice"
              aria-label="Color scheme"
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as Theme)}
            >
              <option value="auto">Auto</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>

          <button
            type="button"
            className="link-button"
            onClick={onLock}
            style={{ cursor: 'pointer' }}
          >
            Lock
          </button>
        </nav>
      )}
    </header>
  );
};
