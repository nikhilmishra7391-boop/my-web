import { useState } from 'react';
import { Menu, ShieldCheck, UserCircle2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  onOpenAuth: (mode: 'login' | 'signup' | 'account') => void;
  onOpenAdminDashboard: () => void;
}

const NAV_LINKS = [
  { label: 'Tools', href: '#tools' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Plans', href: '#plans' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Contact', href: '#contact' },
];

export function Header({ onOpenAuth, onOpenAdminDashboard }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isVerifiedAdminEmail, subscriptionStatus } = useAuth();

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-6">
        <BrandLogo />

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-8 text-[14px] font-medium text-[#475569]"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#172554] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-4 rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              {isVerifiedAdminEmail ? (
                <button
                  type="button"
                  onClick={onOpenAdminDashboard}
                  className="px-3.5 py-2 text-[13px] font-semibold text-[#1E40AF] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onOpenAuth('account')}
                className="px-3.5 py-2 text-[13px] font-semibold text-[#172554] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer max-w-[200px]"
              >
                <UserCircle2 className="w-4 h-4 text-[#1E40AF] shrink-0" />
                <span className="truncate">
                  {subscriptionStatus?.isAdmin
                    ? 'Owner'
                    : user.displayName || user.email?.split('@')[0] || 'Account'}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-[14px] font-medium text-[#172554] hover:bg-[#F8FAFC] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-4 py-2 text-[14px] font-semibold text-white bg-[#172554] hover:bg-[#1E40AF] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2"
              >
                Get Started
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#172554] hover:bg-[#F8FAFC] border border-[#E2E8F0] transition-colors cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="md:hidden border-t border-[#E2E8F0] bg-white px-5 py-5 space-y-4">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={handleLinkClick}
                className="py-2.5 px-3 rounded-lg text-[15px] font-medium text-[#172554] hover:bg-[#F8FAFC] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
            {user ? (
              <>
                {isVerifiedAdminEmail ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAdminDashboard();
                    }}
                    className="w-full py-2.5 px-4 text-[14px] font-semibold text-[#1E40AF] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Owner / Admin Dashboard
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('account');
                  }}
                  className="w-full py-2.5 px-4 text-[14px] font-semibold text-[#172554] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserCircle2 className="w-4 h-4 text-[#1E40AF]" />
                  {user.email || 'Your Account'}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('login');
                  }}
                  className="py-2.5 px-4 text-[14px] font-medium text-[#172554] bg-white border border-[#E2E8F0] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth('signup');
                  }}
                  className="py-2.5 px-4 text-[14px] font-semibold text-white bg-[#172554] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
                >
                  Get Started
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
