import React, { useState } from 'react';
import { Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { authApi } from '../services/api';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'login' }) => {
  const { loginUser, navigate, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await authApi.login({ email, password });
        await loginUser(res.token, res.user);
        showToast(`Welcome back, ${res.user.name}.`);
        navigate(res.user.role === 'admin' ? '/admin' : '/account');
      } else {
        const res = await authApi.register({ name, email, phone, password });
        await loginUser(res.token, res.user);
        showToast('Your Planet Z Mart account has been created.');
        navigate('/account');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
        <div className="space-y-1 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
            Planet Z Mart Account
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B132B]">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === 'login'
              ? 'Access your orders, saved addresses, and wishlist.'
              : 'Join Planet Z Mart for faster checkout and order tracking.'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div role="tablist" aria-label="Authentication Mode" className="grid grid-cols-2 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#0B132B] shadow-sm'
                : 'text-slate-600 hover:text-[#0B132B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded transition-colors ${
              mode === 'register'
                ? 'bg-white text-[#0B132B] shadow-sm'
                : 'text-slate-600 hover:text-[#0B132B]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Phone Number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#0B132B] hover:bg-[#162244] text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-colors"
          >
            {mode === 'login' ? <Lock className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </span>
          </button>
        </form>

        {/* Demo Credentials Box for Local Development Only */}
        {import.meta.env.DEV && (
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Demonstration Accounts (Local Development)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('customer@planetzmart.com', 'Customer@123')}
                className="px-3 py-2 text-left border border-slate-200 hover:border-[#0B132B] rounded-md text-xs transition-colors"
              >
                <span className="font-semibold text-[#0B132B] block">Demo Customer</span>
                <span className="text-[11px] text-slate-500">customer@planetzmart.com</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@planetzmart.com', 'Admin@123')}
                className="px-3 py-2 text-left border border-slate-200 hover:border-[#0B132B] rounded-md text-xs transition-colors"
              >
                <span className="font-semibold text-[#0B132B] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#9A6F08]" />
                  Demo Admin
                </span>
                <span className="text-[11px] text-slate-500 block">admin@planetzmart.com</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
