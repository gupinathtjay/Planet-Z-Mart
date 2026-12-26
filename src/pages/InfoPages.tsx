import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { storeApi } from '../services/api';

export const AboutPage: React.FC = () => {
  const { navigate } = useStore();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="space-y-4 border-b border-slate-200 pb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
          About Planet Z Mart
        </p>
        <h1 className="font-display text-4xl font-bold text-[#0B132B]">
          Premium Picks. Elevated Living.
        </h1>
        <p className="text-base text-slate-600 leading-relaxed max-w-3xl">
          Planet Z Mart is a modern lifestyle and technology retail destination built around four
          focused departments: Premium Gadgets, Premium Imported Watches, Premium Laptop
          Backpacks, and Premium HardShell Backpacks.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <img
          src="/src/assets/images/hero_planet_z_1794926560957.jpg"
          alt="Planet Z Mart curated collection"
          referrerPolicy="no-referrer"
          className="rounded-lg border border-slate-200 aspect-[4/3] object-cover"
        />
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0B132B]">
            Intentional Curation Over Clutter
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Instead of overwhelming shoppers with thousands of unvetted items, Planet Z Mart
            maintains a disciplined catalog where every timepiece, audio accessory, power hub,
            and structured carry pack is presented with clear specifications and transparent pricing.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Whether preparing for daily commuting in Dhaka or upgrading your desk architecture, our
            platform emphasizes straightforward checkout, real-time stock accuracy, and dependable
            order tracking.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
          >
            Explore the Collection
          </button>
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'idle' | 'sending' | 'sent' | 'error'; text?: string }>({
    type: 'idle',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'sending' });
    try {
      const res = await storeApi.sendContactMessage({ name, email, subject, message });
      setStatus({ type: 'sent', text: res.message });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1">
          Customer Support
        </p>
        <h1 className="font-display text-4xl font-bold text-[#0B132B]">
          Contact Planet Z Mart
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-[#0B132B] text-white rounded-lg p-8 space-y-6">
          <h2 className="font-display text-2xl font-bold">Direct Support Desk</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Have a question about watch dimensions, laptop compartment sizing, or an active order?
            Reach out using the details below.
          </p>
          <div className="space-y-4 text-sm text-slate-200">
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#D9B64E] mt-1 shrink-0" />
              <span>{settings?.contactPhone || '+880 1700-123456'}</span>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#D9B64E] mt-1 shrink-0" />
              <span>{settings?.contactEmail || 'support@planetzmart.com'}</span>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D9B64E] mt-1 shrink-0" />
              <span>{settings?.contactAddress || 'Banani Road 11, Dhaka 1213'}</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Your Name *
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email Address *
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-subject"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Subject
            </label>
            <input
              id="contact-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Order inquiry, product question, or feedback"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Message *
            </label>
            <textarea
              id="contact-message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
            />
          </div>

          {status.text && (
            <p
              className={`text-xs inline-flex items-center gap-1.5 ${
                status.type === 'sent' ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {status.type === 'sent' && <CheckCircle2 className="w-4 h-4" />}
              <span>{status.text}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={status.type === 'sending'}
            className="px-6 py-3 bg-[#0B132B] hover:bg-[#162244] text-white text-xs font-semibold rounded-md"
          >
            {status.type === 'sending' ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{ type: 'privacy' | 'terms' | 'returns' }> = ({ type }) => {
  const { settings, navigate } = useStore();
  const titles = {
    privacy: 'Privacy Policy',
    terms: 'Terms and Conditions',
    returns: 'Return and Refund Policy',
  };

  const rawText = settings?.policies?.[type] || '';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6">
        <div className="border-b border-slate-200 pb-4 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
            {settings?.storeName || 'Planet Z Mart'} · Store Policy
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B132B]">
            {titles[type]}
          </h1>
        </div>

        {type === 'returns' && (
          <div className="p-4 bg-amber-50 border border-[#C59B27]/40 rounded-md">
            <p className="text-sm font-bold text-[#0B132B]">Coming soon</p>
            <p className="text-xs text-slate-700 mt-1">
              No active return or refund policy is currently offered at this launch stage.
            </p>
          </div>
        )}

        <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {rawText}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Questions? Contact{' '}
            <strong className="text-[#0B132B]">
              {settings?.contactEmail || 'support@planetzmart.com'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="font-semibold text-[#9A6F08] hover:underline"
          >
            Contact Support
          </button>
        </div>
      </div>
    </div>
  );
};
