import React, { useEffect, useMemo, useRef, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import {
  Plus,
  LogOut,
  Check,
  Trash2,
  Edit3,
  ExternalLink,
  X,
  Database
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Article,
  ArticleAutoStatus,
  ArticleCategory,
  ArticleOrigin,
  BAAYAN_IMAGE_PRESETS,
  CATEGORY_META,
  DEFAULT_STATIC_PAGES,
  STARTER_ARTICLES,
  StaticPages,
  UserProfile,
  VERIFICATION_META,
  VerificationStatus,
  clampString,
  formatBengaliDate
} from '../types/baayan';
import { BaayanLogo } from './BaayanLogo';
import { ResilientImage } from './ResilientImage';

interface AdminDashboardViewProps {
  user: User;
  adminVerifiedUntil: number;
  onSessionExpired: () => void;
  onViewPublic: () => void;
}

type AdminTab = 'articles' | 'queue' | 'pages' | 'users';
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;

interface EditorFormState {
  id: string | null;
  title: string;
  category: ArticleCategory;
  verificationStatus: VerificationStatus;
  autoStatus: ArticleAutoStatus;
  imageUrl: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  body: string;
  correctionNote: string;
  origin: ArticleOrigin;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  adminVerifiedUntil,
  onSessionExpired,
  onViewPublic
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('articles');
  const [articles, setArticles] = useState<Article[]>([]);
  const [autoPublish, setAutoPublish] = useState<boolean>(false);
  const [pages, setPages] = useState<StaticPages>(DEFAULT_STATIC_PAGES);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ArticleCategory>('all');
  const [verFilter, setVerFilter] = useState<'all' | VerificationStatus>('all');
  const [pubFilter, setPubFilter] = useState<'all' | ArticleAutoStatus>('all');
  const [originFilter, setOriginFilter] = useState<'all' | ArticleOrigin>('all');

  // Inline delete confirmation ID (avoids window.confirm)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Editor modal state
  const [editorState, setEditorState] = useState<EditorFormState | null>(null);
  const [saving, setSaving] = useState(false);

  // Session timers
  const lastActivityRef = useRef<number>(Date.now());
  const [remainingSessionSec, setRemainingSessionSec] = useState(
    Math.max(0, Math.floor((adminVerifiedUntil - Date.now()) / 1000))
  );
  const [remainingIdleSec, setRemainingIdleSec] = useState(
    Math.floor(INACTIVITY_LIMIT_MS / 1000)
  );

  // Enforce noindex on admin workspace
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  // Session Watchdog (2-hour absolute + 30-minute inactivity)
  useEffect(() => {
    const resetIdle = () => {
      lastActivityRef.current = Date.now();
    };

    const events = ['click', 'keydown', 'mousemove', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetIdle, { passive: true }));

    const timer = window.setInterval(async () => {
      const now = Date.now();
      const absLeft = adminVerifiedUntil - now;
      const idleLeft = INACTIVITY_LIMIT_MS - (now - lastActivityRef.current);

      setRemainingSessionSec(Math.max(0, Math.floor(absLeft / 1000)));
      setRemainingIdleSec(Math.max(0, Math.floor(idleLeft / 1000)));

      if (absLeft <= 0 || idleLeft <= 0) {
        window.clearInterval(timer);
        await signOut(auth);
        onSessionExpired();
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetIdle));
    };
  }, [adminVerifiedUntil, onSessionExpired]);

  // Firestore real-time subscriptions
  useEffect(() => {
    const unsubArticles = onSnapshot(
      collection(db, 'articles'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Article, 'id'>)
        }));
        list.sort((a, b) => (b.fetchedAt || '').localeCompare(a.fetchedAt || ''));
        setArticles(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'articles')
    );

    const unsubAuto = onSnapshot(
      doc(db, 'settings', 'automation'),
      (snap) => {
        if (snap.exists()) {
          setAutoPublish(Boolean(snap.data().autoPublish));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/automation')
    );

    const unsubPages = onSnapshot(
      doc(db, 'settings', 'pages'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StaticPages>;
          setPages({
            about: data.about || DEFAULT_STATIC_PAGES.about,
            correction: data.correction || DEFAULT_STATIC_PAGES.correction,
            automation: data.automation || DEFAULT_STATIC_PAGES.automation,
            source: data.source || DEFAULT_STATIC_PAGES.source
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/pages')
    );

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setUsersList(
          snap.docs.map((d) => ({
            uid: d.id,
            ...(d.data() as Omit<UserProfile, 'uid'>)
          }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );

    return () => {
      unsubArticles();
      unsubAuto();
      unsubPages();
      unsubUsers();
    };
  }, []);

  const flashNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4500);
  };

  const stats = useMemo(() => {
    const published = articles.filter((a) => a.autoStatus === 'published').length;
    const queue = articles.filter((a) => a.origin === 'auto' && a.autoStatus === 'draft').length;
    const autoTotal = articles.filter((a) => a.origin === 'auto').length;
    return { total: articles.length, published, queue, autoTotal };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return articles.filter((art) => {
      if (catFilter !== 'all' && art.category !== catFilter) return false;
      if (verFilter !== 'all' && art.verificationStatus !== verFilter) return false;
      if (pubFilter !== 'all' && art.autoStatus !== pubFilter) return false;
      if (originFilter !== 'all' && art.origin !== originFilter) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.sourceName.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q)
      );
    });
  }, [articles, searchTerm, catFilter, verFilter, pubFilter, originFilter]);

  const queueArticles = useMemo(
    () => articles.filter((a) => a.origin === 'auto' && a.autoStatus === 'draft'),
    [articles]
  );

  const handleToggleAutoPublish = async () => {
    const nextValue = !autoPublish;
    try {
      await setDoc(
        doc(db, 'settings', 'automation'),
        { autoPublish: nextValue, updatedAt: serverTimestamp() },
        { merge: true }
      );
      flashNotice(
        'success',
        nextValue
          ? 'অটো-পাবলিশ চালু হয়েছে (নতুন অটোমেটেড খবর সরাসরি প্রকাশিত হবে)।'
          : 'অটো-পাবলিশ বন্ধ হয়েছে (অটোমেটেড খবর রিভিউ কিউতে জমা হবে)।'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/automation');
    }
  };

  const handleSeedStarterArticles = async () => {
    setSaving(true);
    try {
      for (const item of STARTER_ARTICLES) {
        const ref = doc(db, 'articles', item.id);
        await setDoc(ref, {
          title: item.title,
          summary: item.summary,
          body: item.body,
          category: item.category,
          verificationStatus: item.verificationStatus,
          imageUrl: item.imageUrl,
          origin: item.origin,
          autoStatus: item.autoStatus,
          sourceName: item.sourceName,
          sourceUrl: item.sourceUrl,
          sourceHash: item.sourceHash,
          fetchedAt: item.fetchedAt,
          correctionNote: item.correctionNote || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      flashNotice('success', 'প্রাথমিক ৫টি বয়ান আর্টিকেল ডাটাবেজে যোগ করা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'articles');
    } finally {
      setSaving(false);
    }
  };

  const openEditor = (art?: Article) => {
    if (art) {
      setEditorState({
        id: art.id,
        title: art.title,
        category: art.category,
        verificationStatus: art.verificationStatus,
        autoStatus: art.autoStatus,
        imageUrl: art.imageUrl,
        sourceName: art.sourceName,
        sourceUrl: art.sourceUrl,
        summary: art.summary,
        body: art.body,
        correctionNote: art.correctionNote || '',
        origin: art.origin
      });
    } else {
      setEditorState({
        id: null,
        title: '',
        category: 'tech',
        verificationStatus: 'নিশ্চিত',
        autoStatus: 'published',
        imageUrl: BAAYAN_IMAGE_PRESETS[0].url,
        sourceName: '',
        sourceUrl: 'https://',
        summary: '',
        body: '',
        correctionNote: '',
        origin: 'manual'
      });
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorState) return;
    setSaving(true);

    try {
      const payload = {
        title: clampString(editorState.title, 240),
        summary: clampString(editorState.summary, 600),
        body: clampString(editorState.body, 25000),
        category: editorState.category,
        verificationStatus: editorState.verificationStatus,
        imageUrl: clampString(editorState.imageUrl, 1000),
        autoStatus: editorState.autoStatus,
        sourceName: clampString(editorState.sourceName, 160),
        sourceUrl: clampString(editorState.sourceUrl, 1000),
        correctionNote: clampString(editorState.correctionNote, 600),
        updatedAt: serverTimestamp()
      };

      if (editorState.id) {
        await updateDoc(doc(db, 'articles', editorState.id), payload);
        flashNotice('success', 'আর্টিকেল আপডেট করা হয়েছে।');
      } else {
        const newId = `manual-${Date.now()}`;
        await setDoc(doc(db, 'articles', newId), {
          ...payload,
          origin: 'manual',
          sourceHash: newId,
          fetchedAt: new Date().toISOString(),
          createdAt: serverTimestamp()
        });
        flashNotice('success', 'নতুন আর্টিকেল তৈরি করা হয়েছে।');
      }
      setEditorState(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'articles');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (art: Article) => {
    const nextStatus: ArticleAutoStatus =
      art.autoStatus === 'published' ? 'draft' : 'published';
    try {
      await updateDoc(doc(db, 'articles', art.id), {
        autoStatus: nextStatus,
        updatedAt: serverTimestamp()
      });
      flashNotice(
        'success',
        nextStatus === 'published' ? 'আর্টিকেলটি প্রকাশিত হয়েছে।' : 'আর্টিকেলটি ড্রাফটে সরানো হয়েছে।'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `articles/${art.id}`);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'articles', id));
      setPendingDeleteId(null);
      flashNotice('success', 'আর্টিকেলটি স্থায়ীভাবে মুছে ফেলা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `articles/${id}`);
    }
  };

  const handleSavePages = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'pages'), {
        about: clampString(pages.about, 4000),
        correction: clampString(pages.correction, 4000),
        automation: clampString(pages.automation, 4000),
        source: clampString(pages.source, 4000),
        updatedAt: serverTimestamp()
      });
      flashNotice('success', 'স্ট্যাটিক পেজের তথ্য সংরক্ষণ করা হয়েছে।');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/pages');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onSessionExpired();
  };

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F5FF] text-[#0E0B2B]">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#1B1464] text-white flex flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <BaayanLogo variant="reverse" className="h-8 w-auto" />
        </div>

        {/* Session Timers */}
        <div className="mx-4 mt-4 p-3.5 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1.5">
          <div className="text-[#CFCBFF] truncate">{user.email}</div>
          <div className="flex justify-between text-[#CFCBFF]">
            <span>সেশন মেয়াদ</span>
            <span className="font-mono tabular-nums text-white">
              {formatDuration(remainingSessionSec)}
            </span>
          </div>
          <div className="flex justify-between text-[#CFCBFF]">
            <span>নিষ্ক্রিয় টাইমার</span>
            <span className="font-mono tabular-nums text-[#FFD23F]">
              {formatDuration(remainingIdleSec)}
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav className="p-4 flex lg:flex-col gap-1.5 overflow-x-auto">
          {(
            [
              { key: 'articles', label: 'আর্টিকেল তালিকা', count: stats.total },
              { key: 'queue', label: 'রিভিউ কিউ', count: stats.queue },
              { key: 'pages', label: 'স্ট্যাটিক পেজ' },
              { key: 'users', label: 'ইউজার তালিকা', count: usersList.length }
            ] as { key: AdminTab; label: string; count?: number }[]
          ).map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FFD23F] text-[#0E0B2B]'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="font-mono tabular-nums text-xs opacity-80">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-white/10 space-y-2">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[11px] space-y-1 text-[#CFCBFF]">
            <div className="font-semibold text-white">প্রোডাকশন লিংক</div>
            <a
              href="https://baayan-omega.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="block truncate text-[#FFD23F] hover:underline font-mono"
            >
              baayan-omega.vercel.app
            </a>
            <div className="truncate font-mono text-white/70">/inan1422008admin/login</div>
          </div>
          <button
            type="button"
            onClick={onViewPublic}
            className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>পাবলিক সাইট দেখুন</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2.5 px-3 rounded-xl border border-rose-400/40 text-rose-200 hover:bg-rose-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>সাইন আউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-sm font-medium ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Top Bar */}
        <div className="bg-white border border-[#DAD7F5] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl text-[#0E0B2B]">
              বয়ান অ্যাডমিন ড্যাশবোর্ড
            </h1>
            <p className="text-xs sm:text-sm text-[#55507F]">
              আর্টিকেল পরিচালনা, অটোমেশন রিভিউ ও ট্রাস্ট পেজ নিয়ন্ত্রণ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* settings/automation autoPublish toggle */}
            <div className="flex items-center gap-3 bg-[#F6F5FF] px-4 py-2 rounded-xl border border-[#DAD7F5]">
              <div className="text-xs">
                <div className="font-bold text-[#0E0B2B]">অটো-পাবলিশ</div>
                <div className="text-[#55507F]">
                  {autoPublish ? 'চালু (সরাসরি লাইভ)' : 'বন্ধ (রিভিউ কিউ)'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoPublish}
                onClick={handleToggleAutoPublish}
                className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                  autoPublish ? 'bg-[#34D399]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                    autoPublish ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {articles.length === 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSeedStarterArticles}
                className="px-4 py-2.5 rounded-xl border border-[#1B1464] text-[#1B1464] hover:bg-[#F6F5FF] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>নমুনা নিবন্ধ যোগ করুন</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openEditor()}
              className="px-4 py-2.5 rounded-xl bg-[#1B1464] text-white hover:bg-[#0E0B2B] text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন আর্টিকেল</span>
            </button>
          </div>
        </div>

        {/* Basic Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DAD7F5] rounded-2xl p-4">
            <span className="text-xs text-[#55507F]">মোট আর্টিকেল</span>
            <div className="font-mono tabular-nums font-bold text-3xl text-[#0E0B2B] mt-1">
              {stats.total}
            </div>
          </div>
          <div className="bg-white border border-[#DAD7F5] rounded-2xl p-4">
            <span className="text-xs text-[#55507F]">প্রকাশিত (Published)</span>
            <div className="font-mono tabular-nums font-bold text-3xl text-emerald-700 mt-1">
              {stats.published}
            </div>
          </div>
          <div className="bg-white border border-[#DAD7F5] rounded-2xl p-4">
            <span className="text-xs text-[#55507F]">রিভিউ কিউ (Auto Draft)</span>
            <div className="font-mono tabular-nums font-bold text-3xl text-amber-700 mt-1">
              {stats.queue}
            </div>
          </div>
          <div className="bg-white border border-[#DAD7F5] rounded-2xl p-4">
            <span className="text-xs text-[#55507F]">স্বয়ংক্রিয় (Auto)</span>
            <div className="font-mono tabular-nums font-bold text-3xl text-[#1B1464] mt-1">
              {stats.autoTotal}
            </div>
          </div>
        </div>

        {/* TAB: ARTICLES */}
        {activeTab === 'articles' && (
          <section className="space-y-4">
            <div className="bg-white border border-[#DAD7F5] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="শিরোনাম বা সূত্র খুঁজুন..."
                className="lg:col-span-2 px-3.5 py-2 rounded-xl border border-[#DAD7F5] text-sm focus:outline-none focus:border-[#1B1464]"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'all' | ArticleCategory)}
                className="px-3 py-2 rounded-xl border border-[#DAD7F5] text-sm bg-white"
              >
                <option value="all">সব ক্যাটাগরি</option>
                <option value="tech">টেক</option>
                <option value="ai">এআই</option>
                <option value="biz">বিজনেস</option>
                <option value="sport">স্পোর্টস</option>
                <option value="jobs">চাকরি</option>
              </select>
              <select
                value={verFilter}
                onChange={(e) => setVerFilter(e.target.value as 'all' | VerificationStatus)}
                className="px-3 py-2 rounded-xl border border-[#DAD7F5] text-sm bg-white"
              >
                <option value="all">সব স্ট্যাটাস</option>
                <option value="নিশ্চিত">নিশ্চিত</option>
                <option value="আপডেট চলছে">আপডেট চলছে</option>
                <option value="অনিশ্চিত">অনিশ্চিত</option>
              </select>
              <select
                value={pubFilter}
                onChange={(e) => setPubFilter(e.target.value as 'all' | ArticleAutoStatus)}
                className="px-3 py-2 rounded-xl border border-[#DAD7F5] text-sm bg-white"
              >
                <option value="all">সব প্রকাশ অবস্থা</option>
                <option value="published">প্রকাশিত</option>
                <option value="draft">ড্রাফট</option>
              </select>
              <select
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value as 'all' | ArticleOrigin)}
                className="px-3 py-2 rounded-xl border border-[#DAD7F5] text-sm bg-white"
              >
                <option value="all">সব সোর্স (Manual + Auto)</option>
                <option value="manual">ম্যানুয়াল</option>
                <option value="auto">অটোমেশন</option>
              </select>
            </div>

            <div className="bg-white border border-[#DAD7F5] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F6F5FF] border-b border-[#DAD7F5] text-xs font-semibold text-[#55507F]">
                      <th className="py-3.5 px-4">শিরোনাম ও সূত্র</th>
                      <th className="py-3.5 px-3">ক্যাটাগরি</th>
                      <th className="py-3.5 px-3">যাচাই</th>
                      <th className="py-3.5 px-3">উৎস</th>
                      <th className="py-3.5 px-3">অবস্থা</th>
                      <th className="py-3.5 px-4 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DAD7F5] text-sm">
                    {filteredArticles.map((art) => (
                      <tr key={art.id} className="hover:bg-[#F6F5FF]/50 transition-colors">
                        <td className="py-3 px-4 max-w-md">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 rounded-lg overflow-hidden shrink-0 bg-[#1B1464]">
                              <ResilientImage
                                src={art.imageUrl}
                                alt={art.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="font-display font-bold text-[#0E0B2B] truncate">
                                {art.title}
                              </div>
                              <div className="text-xs text-[#55507F] truncate">
                                সূত্র: {art.sourceName}
                                {art.correctionNote ? ' · সংশোধনী যুক্ত' : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold text-[#1B1464]">
                          {CATEGORY_META[art.category]?.labelBn}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor: VERIFICATION_META[art.verificationStatus]?.dotColor
                              }}
                            />
                            {art.verificationStatus}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs font-mono">
                          {art.origin === 'auto' ? 'auto' : 'manual'}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold">
                          {art.autoStatus === 'published' ? (
                            <span className="text-emerald-700">প্রকাশিত</span>
                          ) : (
                            <span className="text-amber-700">ড্রাফট</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditor(art)}
                            className="px-2.5 py-1 rounded-lg bg-[#1B1464] text-white text-xs font-semibold hover:bg-[#0E0B2B] cursor-pointer"
                          >
                            সম্পাদনা
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(art)}
                            className="px-2.5 py-1 rounded-lg border border-[#DAD7F5] text-xs font-semibold hover:bg-[#FFD23F] cursor-pointer"
                          >
                            {art.autoStatus === 'published' ? 'আনপাবলিশ' : 'পাবলিশ'}
                          </button>
                          {pendingDeleteId === art.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteArticle(art.id)}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                নিশ্চিত মুছুন
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2 py-1 text-xs text-[#55507F] cursor-pointer"
                              >
                                না
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(art.id)}
                              className="px-2.5 py-1 rounded-lg text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                            >
                              মুছুন
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredArticles.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-sm text-[#55507F]">
                          কোনো আর্টিকেল পাওয়া যায়নি।
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB: AUTOMATION REVIEW QUEUE */}
        {activeTab === 'queue' && (
          <section className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <h2 className="font-display font-bold text-lg text-[#0E0B2B]">
                অটোমেটেড ড্রাফট রিভিউ কিউ
              </h2>
              <p className="text-xs text-[#55507F]">
                অটোমেশন স্ক্রিপ্ট থেকে আসা অপ্রকাশিত ড্রাফটগুলো যাচাই করে অনুমোদন বা বাতিল করুন।
              </p>
            </div>

            {queueArticles.length === 0 ? (
              <div className="bg-white border border-[#DAD7F5] rounded-2xl p-10 text-center text-sm text-[#55507F]">
                কিউতে কোনো অপেক্ষমাণ ড্রাফট নেই।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {queueArticles.map((art) => (
                  <div
                    key={art.id}
                    className="bg-white border border-[#DAD7F5] rounded-2xl p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#55507F]">
                        <span className="font-bold text-[#1B1464]">
                          {CATEGORY_META[art.category]?.labelBn} · {art.verificationStatus}
                        </span>
                        <span className="font-mono">{art.sourceHash.slice(0, 12)}</span>
                      </div>
                      <h3 className="font-display font-extrabold text-lg text-[#0E0B2B]">
                        {art.title}
                      </h3>
                      <p className="text-xs text-[#55507F]">{art.summary}</p>
                      <div className="text-xs text-[#55507F]">
                        সূত্র: <strong className="text-[#0E0B2B]">{art.sourceName}</strong> ·{' '}
                        {formatBengaliDate(art.fetchedAt)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#DAD7F5]">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(art)}
                        className="flex-1 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>অনুমোদন ও পাবলিশ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor(art)}
                        className="px-3 py-2 rounded-xl border border-[#DAD7F5] text-xs font-semibold hover:bg-[#F6F5FF] flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>সম্পাদনা</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteArticle(art.id)}
                        className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>বাতিল</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB: STATIC PAGES EDITOR */}
        {activeTab === 'pages' && (
          <form
            onSubmit={handleSavePages}
            className="bg-white border border-[#DAD7F5] rounded-2xl p-6 space-y-5"
          >
            <div>
              <h2 className="font-display font-bold text-xl text-[#0E0B2B]">
                স্ট্যাটিক পেজ ও ট্রাস্ট টেক্সট এডিটর
              </h2>
              <p className="text-xs text-[#55507F]">
                সংরক্ষণ করলে মূল ওয়েবসাইটের ফুটার ও তথ্য মোডালে সাথে সাথে আপডেট হবে।
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold mb-1.5">আমাদের সম্পর্কে</label>
                <textarea
                  rows={4}
                  value={pages.about}
                  onChange={(e) => setPages({ ...pages, about: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm focus:outline-none focus:border-[#1B1464]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">সংশোধন নীতি</label>
                <textarea
                  rows={4}
                  value={pages.correction}
                  onChange={(e) => setPages({ ...pages, correction: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm focus:outline-none focus:border-[#1B1464]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">স্বয়ংক্রিয় প্রযুক্তি নোট</label>
                <textarea
                  rows={4}
                  value={pages.automation}
                  onChange={(e) => setPages({ ...pages, automation: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm focus:outline-none focus:border-[#1B1464]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">সূত্র নীতি</label>
                <textarea
                  rows={4}
                  value={pages.source}
                  onChange={(e) => setPages({ ...pages, source: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm focus:outline-none focus:border-[#1B1464]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#1B1464] text-white text-sm font-semibold hover:bg-[#0E0B2B] transition-colors cursor-pointer"
              >
                {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
              </button>
            </div>
          </form>
        )}

        {/* TAB: READ-ONLY USERS LIST */}
        {activeTab === 'users' && (
          <section className="bg-white border border-[#DAD7F5] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#DAD7F5] flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl text-[#0E0B2B]">
                  রেজিস্টার্ড ইউজার তালিকা
                </h2>
                <p className="text-xs text-[#55507F]">ইউজার অ্যাকাউন্ট ও প্ল্যান (শুধুমাত্র দেখার জন্য)</p>
              </div>
              <span className="text-xs text-[#55507F]">Read-Only</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F5FF] border-b border-[#DAD7F5] text-xs font-semibold text-[#55507F]">
                    <th className="py-3 px-4">নাম</th>
                    <th className="py-3 px-4">ইমেইল</th>
                    <th className="py-3 px-4">প্ল্যান</th>
                    <th className="py-3 px-4">যোগদান</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DAD7F5] text-sm">
                  {usersList.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-3 px-4 font-semibold">{u.name}</td>
                      <td className="py-3 px-4 text-xs font-mono text-[#55507F]">{u.email}</td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#1B1464]">{u.plan}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#55507F]">
                        {u.joined}
                      </td>
                    </tr>
                  ))}
                  {usersList.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-sm text-[#55507F]">
                        এখনো কোনো নিবন্ধিত ইউজার নেই।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* Article Create/Edit Modal */}
      {editorState && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0B2B]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditorState(null);
          }}
        >
          <div className="bg-white border border-[#DAD7F5] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#1B1464] text-white px-6 py-4 flex items-center justify-between z-10">
              <h2 className="font-display font-extrabold text-xl">
                {editorState.id ? 'আর্টিকেল সম্পাদনা' : 'নতুন আর্টিকেল তৈরি'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorState(null)}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-[#FFD23F] hover:text-[#0E0B2B] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">শিরোনাম</label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={editorState.title}
                  onChange={(e) => setEditorState({ ...editorState, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DAD7F5] text-base font-semibold focus:outline-none focus:border-[#1B1464]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">ক্যাটাগরি</label>
                  <select
                    value={editorState.category}
                    onChange={(e) =>
                      setEditorState({
                        ...editorState,
                        category: e.target.value as ArticleCategory
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DAD7F5] text-sm bg-white"
                  >
                    <option value="tech">টেক</option>
                    <option value="ai">এআই</option>
                    <option value="biz">বিজনেস</option>
                    <option value="sport">স্পোর্টস</option>
                    <option value="jobs">চাকরি</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">যাচাই স্ট্যাটাস</label>
                  <select
                    value={editorState.verificationStatus}
                    onChange={(e) =>
                      setEditorState({
                        ...editorState,
                        verificationStatus: e.target.value as VerificationStatus
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DAD7F5] text-sm bg-white"
                  >
                    <option value="নিশ্চিত">নিশ্চিত</option>
                    <option value="আপডেট চলছে">আপডেট চলছে</option>
                    <option value="অনিশ্চিত">অনিশ্চিত</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">প্রকাশ অবস্থা</label>
                  <select
                    value={editorState.autoStatus}
                    onChange={(e) =>
                      setEditorState({
                        ...editorState,
                        autoStatus: e.target.value as ArticleAutoStatus
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DAD7F5] text-sm bg-white"
                  >
                    <option value="published">Published (লাইভ)</option>
                    <option value="draft">Draft (অপ্রকাশিত)</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F6F5FF] border border-[#DAD7F5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold">কভার ছবির পাথ / URL</label>
                  <div className="flex flex-wrap gap-1.5">
                    {BAAYAN_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setEditorState({ ...editorState, imageUrl: preset.url })}
                        className="px-2 py-1 rounded bg-white border border-[#DAD7F5] text-[11px] hover:bg-[#FFD23F] cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  maxLength={1000}
                  value={editorState.imageUrl}
                  onChange={(e) => setEditorState({ ...editorState, imageUrl: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DAD7F5] bg-white text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">মূল সূত্রের নাম</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={editorState.sourceName}
                    onChange={(e) =>
                      setEditorState({ ...editorState, sourceName: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DAD7F5] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">সূত্রের লিংক</label>
                  <input
                    type="url"
                    required
                    maxLength={1000}
                    value={editorState.sourceUrl}
                    onChange={(e) =>
                      setEditorState({ ...editorState, sourceUrl: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DAD7F5] text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">সংক্ষিপ্ত বিবরণ</label>
                <textarea
                  rows={2}
                  required
                  maxLength={600}
                  value={editorState.summary}
                  onChange={(e) => setEditorState({ ...editorState, summary: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">বিস্তারিত খবর</label>
                <textarea
                  rows={5}
                  required
                  maxLength={25000}
                  value={editorState.body}
                  onChange={(e) => setEditorState({ ...editorState, body: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#DAD7F5] text-sm"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <label className="block text-xs font-bold text-amber-900 mb-1">
                  সংশোধনী নোট (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={600}
                  value={editorState.correctionNote}
                  onChange={(e) =>
                    setEditorState({ ...editorState, correctionNote: e.target.value })
                  }
                  placeholder="যদি কোনো তথ্য সংশোধন করা হয় তবে এখানে উল্লেখ করুন"
                  className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DAD7F5]">
                <button
                  type="button"
                  onClick={() => setEditorState(null)}
                  className="px-5 py-2.5 rounded-xl border border-[#DAD7F5] text-sm font-medium text-[#55507F] cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-[#1B1464] text-white text-sm font-semibold hover:bg-[#0E0B2B] cursor-pointer"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
