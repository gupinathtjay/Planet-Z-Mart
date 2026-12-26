import React, { useEffect, useMemo, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { authApi, ordersApi } from '../services/api';
import { ProductCard } from '../components/ProductCard';
import { formatBDT, getOrderStatusLabel } from '../utils/commerce';
import type { Order } from '../types/store';

type AccountTab = 'profile' | 'orders' | 'addresses' | 'wishlist';

export const AccountPage: React.FC = () => {
  const {
    user,
    addresses,
    products,
    wishlistIds,
    currentPath,
    navigate,
    logoutUser,
    refreshAccount,
    showToast,
  } = useStore();

  const initialTab = useMemo(() => {
    const idx = currentPath.indexOf('?');
    const tab = idx >= 0 ? new URLSearchParams(currentPath.slice(idx)).get('tab') : null;
    if (tab === 'orders' || tab === 'addresses' || tab === 'wishlist' || tab === 'profile') {
      return tab;
    }
    return user ? 'orders' : 'wishlist';
  }, [currentPath, user]);

  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [addrLabel, setAddrLabel] = useState('');
  const [addrRecipient, setAddrRecipient] = useState(user?.name || '');
  const [addrPhone, setAddrPhone] = useState(user?.phone || '');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('Dhaka');
  const [addrPostal, setAddrPostal] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phone);
      setAddrRecipient(user.name);
      setAddrPhone(user.phone);
      setLoadingOrders(true);
      ordersApi
        .myOrders()
        .then((res) => setOrders(res.orders))
        .catch(() => {})
        .finally(() => setLoadingOrders(false));
    }
  }, [user]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.updateProfile({
        name: profileName,
        phone: profilePhone,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      await refreshAccount();
      setCurrentPassword('');
      setNewPassword('');
      showToast('Profile updated successfully.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.addAddress({
        label: addrLabel || 'Home',
        recipientName: addrRecipient,
        phone: addrPhone,
        streetAddress: addrStreet,
        city: addrCity,
        postalCode: addrPostal,
        isDefault: addresses.length === 0,
      });
      await refreshAccount();
      setAddrLabel('');
      setAddrStreet('');
      setAddrPostal('');
      showToast('Delivery address saved.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await authApi.deleteAddress(id);
      await refreshAccount();
      showToast('Address removed.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  if (!user && activeTab !== 'wishlist') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B132B]">
          Customer Account
        </h1>
        <p className="text-sm text-slate-600">
          Sign in or register to view your order history, manage saved addresses, and update your profile.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-6 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
          >
            Sign In / Register
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wishlist')}
            className="px-6 py-2.5 border border-slate-300 text-[#0B132B] text-xs font-semibold rounded-md"
          >
            View Saved Wishlist ({wishlistProducts.length})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
            {user ? 'Customer Portal' : 'Saved Items'}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B132B]">
            {user ? `Welcome, ${user.name}` : 'Your Wishlist'}
          </h1>
          {user && <p className="text-xs text-slate-500 mt-1">{user.email}</p>}
        </div>

        <div className="flex items-center gap-3">
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 bg-[#C59B27] text-[#070C1A] text-xs font-bold rounded-md"
            >
              Open Admin Dashboard
            </button>
          )}
          {user ? (
            <button
              type="button"
              onClick={logoutUser}
              className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {user && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'orders'
                  ? 'bg-[#0B132B] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Order History ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('addresses')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'addresses'
                  ? 'bg-[#0B132B] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Addresses ({addresses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[#0B132B] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Profile Settings
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('wishlist')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
            activeTab === 'wishlist'
              ? 'bg-[#0B132B] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Wishlist ({wishlistProducts.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'orders' && user && (
        <div className="space-y-4">
          {loadingOrders ? (
            <p className="text-sm text-slate-500">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
              <Package className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600">You have not placed any orders yet.</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Explore Products
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#0B132B]">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-slate-500">
                      Placed {new Date(order.createdAt).toLocaleDateString()} ·{' '}
                      {order.paymentMethod.replace('_', ' ').toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs font-semibold text-[#9A6F08]">
                        {getOrderStatusLabel(order.orderStatus)}
                      </p>
                      <p className="text-sm font-bold text-[#0B132B] tabular-nums">
                        {formatBDT(order.totalAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/track-order?id=${order.orderNumber}`)}
                      className="px-3.5 py-2 border border-slate-300 rounded-md text-xs font-semibold text-[#0B132B] hover:bg-slate-50"
                    >
                      Track
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${idx}`}
                      className="py-2 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-700 font-medium">
                        {item.productName} × {item.quantity}
                      </span>
                      <span className="font-mono tabular-nums text-[#0B132B]">
                        {formatBDT(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'addresses' && user && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            {addresses.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
                No saved delivery addresses yet.
              </div>
            ) : (
              addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#9A6F08]" />
                      <span className="font-bold text-[#0B132B]">{addr.label}</span>
                    </div>
                    <p className="text-slate-700 font-medium">{addr.recipientName}</p>
                    <p className="text-slate-600 text-xs">{addr.streetAddress}</p>
                    <p className="text-slate-600 text-xs">
                      {addr.city} {addr.postalCode} · {addr.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label={`Delete ${addr.label}`}
                    className="p-2 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>Add Delivery Address</span>
            </h2>
            <input
              type="text"
              aria-label="Address label"
              placeholder="Label (e.g. Home, Office)"
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <input
              type="text"
              required
              aria-label="Recipient name"
              placeholder="Recipient Name"
              value={addrRecipient}
              onChange={(e) => setAddrRecipient(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <input
              type="tel"
              required
              aria-label="Delivery phone number"
              placeholder="Phone Number"
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <input
              type="text"
              required
              aria-label="Street or area address"
              placeholder="Street / Area Address"
              value={addrStreet}
              onChange={(e) => setAddrStreet(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                aria-label="City"
                placeholder="City"
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
              />
              <input
                type="text"
                aria-label="Postal code"
                placeholder="Postal Code"
                value={addrPostal}
                onChange={(e) => setAddrPostal(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
            >
              Save Address
            </button>
          </form>
        </div>
      )}

      {activeTab === 'profile' && user && (
        <form
          onSubmit={handleProfileSave}
          className="max-w-lg bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2">
            <UserIcon className="w-4 h-4" />
            <span>Profile &amp; Password</span>
          </h2>
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <p className="text-xs font-semibold text-slate-600">
              Change Password (Leave blank to keep current password)
            </p>
            <input
              type="password"
              aria-label="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
            />
            <input
              type="password"
              aria-label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 chars)"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
          >
            Save Changes
          </button>
        </form>
      )}

      {activeTab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
              <p className="text-sm text-slate-600">Your wishlist is currently empty.</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Explore Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {wishlistProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
