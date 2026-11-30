import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { Lock, ShieldCheck } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { BaayanLogo } from './BaayanLogo';

interface AdminLoginViewProps {
  onVerifiedAdmin: (user: User, adminVerifiedUntil: number) => void;
  onRedirectHome: () => void;
}

const SESSION_DURATION_MS = 2 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 15 * 60 * 1000;

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onVerifiedAdmin,
  onRedirectHome
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const checkingRef = useRef(false);

  // Enforce noindex, nofollow on the secret admin route
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const verifyAdminWithRules = useCallback(
    async (user: User) => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        // Firestore rules enforce email_verified == true and admin identity
        await getDocFromServer(doc(db, 'settings', 'admin_gate'));
        onVerifiedAdmin(user, Date.now() + SESSION_DURATION_MS);
      } catch {
        // Non-admin user reached the route -> sign out and redirect home
        await signOut(auth);
        onRedirectHome();
      } finally {
        checkingRef.current = false;
      }
    },
    [onRedirectHome, onVerifiedAdmin]
  );

  // Check if user already has a valid signed-in session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser && !loading) {
        void verifyAdminWithRules(currentUser);
      }
    });
    return () => unsub();
  }, [loading, verifyAdminWithRules]);

  const handleGoogleSignIn = async () => {
    setErrorMessage('');

    const now = Date.now();
    if (cooldownUntil > now) {
      const mins = Math.ceil((cooldownUntil - now) / 60000);
      setErrorMessage(`অতিরিক্ত ব্যর্থ চেষ্টার কারণে লগইন সাময়িকভাবে বন্ধ আছে। ${mins} মিনিট পর চেষ্টা করুন।`);
      return;
    }

    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      await verifyAdminWithRules(cred.user);
    } catch {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= MAX_ATTEMPTS) {
        setCooldownUntil(Date.now() + COOLDOWN_MS);
        setFailedAttempts(0);
        setErrorMessage('অতিরিক্ত ব্যর্থ চেষ্টার কারণে ১৫ মিনিটের কুলডাউন সক্রিয় হয়েছে।');
      } else {
        setErrorMessage('প্রবেশ সফল হয়নি। অনুগ্রহ করে অনুমোদিত অ্যাকাউন্ট দিয়ে চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5FF] text-[#0E0B2B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#DAD7F5] rounded-2xl overflow-hidden">
        <div className="bg-[#1B1464] text-white p-6 space-y-3">
          <div className="flex items-center justify-between">
            <BaayanLogo variant="reverse" className="h-8 w-auto" />
            <Lock className="w-5 h-5 text-[#FFD23F]" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-2xl">অ্যাডমিন প্রবেশ</h1>
            <p className="text-xs text-[#CFCBFF]">
              বয়ান কন্ট্রোল প্যানেল · অনুমোদিত গুগল অ্যাকাউন্ট যাচাই
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-3.5 rounded-xl bg-[#F6F5FF] border border-[#DAD7F5] text-xs text-[#1B1464] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              শুধুমাত্র অনুমোদিত অ্যাডমিন অ্যাকাউন্ট দিয়ে প্রবেশ করা যাবে। অন্য কোনো অ্যাকাউন্ট দিয়ে চেষ্টা করলে স্বয়ংক্রিয়ভাবে সাইন আউট করা হবে।
            </p>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 rounded-xl bg-[#1B1464] text-white text-sm font-semibold hover:bg-[#0E0B2B] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'যাচাই করা হচ্ছে...' : 'Google দিয়ে অ্যাডমিন সাইন ইন করুন'}
          </button>
        </div>
      </div>
    </div>
  );
};
