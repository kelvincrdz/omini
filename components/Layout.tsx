import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpenIcon, PlusIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex h-full bg-gray-900 text-white">
      {/* Sidebar for Desktop / Bottom Bar for Mobile */}
      <nav className="
        w-full h-16 fixed bottom-0 left-0 bg-gray-950 border-t border-gray-800 z-50 flex justify-around items-center
        md:relative md:w-20 md:h-full md:flex-col md:justify-start md:pt-8 md:border-t-0 md:border-r md:gap-8
      ">
        <div className="hidden md:flex items-center justify-center w-12 h-12 bg-brand-600 rounded-xl mb-4 shadow-lg shadow-brand-500/20">
            <span className="font-bold text-xl">O</span>
        </div>

        <NavItem to="/" icon={<BookOpenIcon className="w-6 h-6" />} label="Library" />
        <NavItem to="/import" icon={<PlusIcon className="w-6 h-6" />} label="Add" />
        
        <div className="md:mt-auto md:mb-8">
            <NavItem to="/settings" icon={<Cog6ToothIcon className="w-6 h-6" />} label="Settings" />
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden h-full pb-16 md:pb-0">
        {children}
      </main>
    </div>
  );
};

const NavItem: React.FC<{ to: string; icon: React.ReactNode; label: string }> = ({ to, icon, label }) => (
  <NavLink
    to={to}
    className={({ isActive }) => `
      flex flex-col md:flex-row items-center justify-center p-2 rounded-lg transition-colors
      ${isActive ? 'text-brand-500 bg-gray-800/50' : 'text-gray-400 hover:text-gray-200'}
    `}
  >
    {icon}
    <span className="text-[10px] md:hidden mt-1">{label}</span>
  </NavLink>
);