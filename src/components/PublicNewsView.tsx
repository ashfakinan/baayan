import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { Search, X, ExternalLink, ArrowRight } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Article,
  ArticleCategory,
  CATEGORY_META,
  DEFAULT_STATIC_PAGES,
  StaticPages,
  VERIFICATION_META,
  formatBengaliDate,
  isSafeHttpUrl
} from '../types/baayan';
import { BaayanLogo } from './BaayanLogo';
import { ResilientImage } from './ResilientImage';

type CategoryFilter = 'all' | ArticleCategory;
type StaticPageKey = keyof StaticPages;

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: 'সব' },
  { key: 'tech', label: 'টেক' },
  { key: 'ai', label: 'এআই' },
  { key: 'biz', label: 'বিজনেস' },
  { key: 'sport', label: 'স্পোর্টস' },
  { key: 'jobs', label: 'চাকরি' }
];

const STATIC_PAGE_TITLES: Record<StaticPageKey, string> = {
  about: 'আমাদের সম্পর্কে',
  correction: 'সংশোধন নীতি',
  automation: 'স্বয়ংক্রিয় প্রযুক্তি সংক্রান্ত নোট',
  source: 'সূত্র নীতি'
};

export const PublicNewsView: React.FC = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<StaticPages>(DEFAULT_STATIC_PAGES);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [activeStaticModal, setActiveStaticModal] = useState<StaticPageKey | null>(null);

  const todayFormatted = useMemo(
    () => new Intl.DateTimeFormat('bn-BD', { dateStyle: 'full' }).format(new Date()),
    []
  );

  useEffect(() => {
    const articlesQuery = query(
      collection(db, 'articles'),
      where('autoStatus', '==', 'published')
    );

    const unsubArticles = onSnapshot(
      articlesQuery,
      (snapshot) => {
        const items: Article[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Article, 'id'>)
        }));
        items.sort((a, b) => (b.fetchedAt || '').localeCompare(a.fetchedAt || ''));
        setArticles(items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'articles');
      }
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
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/pages');
      }
    );

    return () => {
      unsubArticles();
      unsubPages();
    };
  }, []);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((art) => {
      if (categoryFilter !== 'all' && art.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.sourceName.toLowerCase().includes(q)
      );
    });
  }, [articles, categoryFilter, searchQuery]);

  const leadArticle = filteredArticles[0] || null;
  const secondarySpotlights = filteredArticles.slice(1, 3);
  const recentGridArticles = filteredArticles.slice(3, 9);
  const archiveListArticles = filteredArticles.slice(3);

  const resetFilters = () => {
    setCategoryFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5FF] text-[#0E0B2B]">
      {/* Top Editorial Utility Strip */}
      <div className="bg-[#0E0B2B] text-[#CFCBFF] text-xs py-2 px-4 sm:px-6 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <span className="truncate">
            বাংলাদেশ ও বিশ্বের খবর ·{' '}
            <span className="text-[#FFD23F] font-medium">তথ্য আগে, মতামত নয়</span>
          </span>
          <span className="hidden sm:inline whitespace-nowrap shrink-0 text-white/80">
            {todayFormatted}
          </span>
        </div>
      </div>

      {/* 3-Zone Top Navigation Header */}
      <header className="bg-[#1B1464] text-white sticky top-0 z-40 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={resetFilters}
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFD23F] rounded"
            aria-label="বয়ান হোম"
          >
            <BaayanLogo variant="reverse" className="h-9 w-auto" />
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="বিষয়ভিত্তিক খবর">
            {CATEGORY_TABS.map((tab) => {
              const active = categoryFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategoryFilter(tab.key)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FFD23F] border-[#FFD23F]'
                      : 'text-white/85 border-transparent hover:text-white hover:border-white/40'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="খবর খুঁজুন"
              className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveStaticModal('about')}
              className="px-4 py-2 rounded-lg bg-[#FFD23F] text-[#0E0B2B] text-xs sm:text-sm font-semibold hover:brightness-105 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              আমাদের সম্পর্কে
            </button>
          </div>
        </div>

        {/* Mobile Category Navigation Row */}
        <div className="md:hidden border-t border-white/10 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategoryFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'bg-[#FFD23F] text-[#0E0B2B]' : 'text-white/85 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Expandable Search Drawer */}
        {searchOpen && (
          <div className="border-t border-white/10 bg-[#140E52] px-4 sm:px-6 py-3">
            <div className="max-w-7xl mx-auto flex items-center gap-3">
              <Search className="w-4 h-4 text-[#CFCBFF] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="শিরোনাম, বিবরণ বা সূত্র দিয়ে খুঁজুন..."
                className="w-full bg-transparent text-white placeholder-[#CFCBFF]/70 text-sm focus:outline-none"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-[#FFD23F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  মুছুন
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex-1 space-y-10">
        {/* Briefing Strip (from ChatGPT prototype + Brand Kit Signal Yellow) */}
        <div className="bg-[#FFD23F] text-[#0E0B2B] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="bg-[#1B1464] text-white text-xs font-bold px-2.5 py-1 rounded">
              সংক্ষেপ
            </span>
            <p className="text-sm font-semibold">
              এক নজরে আজকের গুরুত্বপূর্ণ টেক, এআই ও বিজনেস খবর — মূল সূত্র ও যাচাই স্ট্যাটাসসহ।
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#34D399]" />
              নিশ্চিত
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              আপডেট চলছে
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F43F5E]" />
              অনিশ্চিত
            </span>
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div className="lg:col-span-7 h-96 bg-white border border-[#DAD7F5] rounded-2xl" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-44 bg-white border border-[#DAD7F5] rounded-2xl" />
              <div className="h-44 bg-white border border-[#DAD7F5] rounded-2xl" />
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredArticles.length === 0 && (
          <section className="bg-white border border-[#DAD7F5] rounded-2xl p-12 text-center space-y-3">
            <h2 className="font-display font-extrabold text-2xl text-[#1B1464]">
              এখনো কোনো প্রকাশিত খবর নেই
            </h2>
            <p className="text-sm text-[#55507F] max-w-md mx-auto">
              {categoryFilter !== 'all' || searchQuery
                ? 'এই ক্যাটাগরি বা সার্চে কোনো খবর পাওয়া যায়নি। ফিল্টার পরিবর্তন করে দেখুন।'
                : 'নতুন খবর প্রকাশিত হলে এখানে দেখা যাবে।'}
            </p>
            {(categoryFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-lg bg-[#1B1464] text-white text-sm font-semibold hover:bg-[#0E0B2B] transition-colors cursor-pointer"
              >
                সব খবর দেখুন
              </button>
            )}
          </section>
        )}

        {/* Tier 1: Hero Lead Story + 2 Secondary Spotlights */}
        {!loading && leadArticle && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Lead Story */}
            <article
              onClick={() => setSelectedArticle(leadArticle)}
              className="lg:col-span-7 bg-[#1B1464] text-white rounded-2xl overflow-hidden border border-[#DAD7F5] flex flex-col justify-between cursor-pointer group"
            >
              <div className="relative h-64 sm:h-80 overflow-hidden bg-[#0E0B2B]">
                <ResilientImage
                  src={leadArticle.imageUrl}
                  alt={leadArticle.title}
                  accent={CATEGORY_META[leadArticle.category]?.accent}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1B1464] via-[#1B1464]/30 to-transparent" />
              </div>

              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  {/* Unboxed Metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#CFCBFF]">
                    <span
                      className="font-bold uppercase tracking-wide"
                      style={{ color: CATEGORY_META[leadArticle.category]?.accent }}
                    >
                      {CATEGORY_META[leadArticle.category]?.labelBn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor: VERIFICATION_META[leadArticle.verificationStatus]?.dotColor
                        }}
                      />
                      {leadArticle.verificationStatus}
                    </span>
                    {leadArticle.origin === 'auto' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FFD23F]">স্বয়ংক্রিয় সংকলন</span>
                      </>
                    )}
                    {leadArticle.correctionNote && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300 font-semibold">সংশোধিত</span>
                      </>
                    )}
                  </div>

                  <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight text-white group-hover:text-[#FFD23F] transition-colors">
                    {leadArticle.title}
                  </h1>
                  <p className="text-sm sm:text-base text-[#CFCBFF] line-clamp-2 max-w-2xl">
                    {leadArticle.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CFCBFF]">
                  <span>
                    সূত্র: <strong className="text-white">{leadArticle.sourceName}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#FFD23F] font-semibold">
                    বিস্তারিত পড়ুন <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </article>

            {/* Secondary Spotlights */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              {secondarySpotlights.map((art) => {
                const cat = CATEGORY_META[art.category] || CATEGORY_META.tech;
                const ver = VERIFICATION_META[art.verificationStatus];
                return (
                  <article
                    key={art.id}
                    onClick={() => setSelectedArticle(art)}
                    className="flex-1 bg-white border border-[#DAD7F5] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 cursor-pointer hover:border-[#1B1464]/50 transition-colors group"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#55507F]">
                        <span className="font-bold" style={{ color: '#1B1464' }}>
                          {cat.labelBn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E0B2B]">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: ver?.dotColor }}
                          />
                          {art.verificationStatus}
                        </span>
                        {art.origin === 'auto' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>স্বয়ংক্রিয়</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0E0B2B] leading-snug group-hover:text-[#1B1464] transition-colors">
                        {art.title}
                      </h2>
                      <p className="text-sm text-[#55507F] line-clamp-2">{art.summary}</p>
                    </div>

                    <div className="pt-3 border-t border-[#DAD7F5] flex items-center justify-between text-xs text-[#55507F]">
                      <span className="truncate">
                        সূত্র: <strong className="text-[#0E0B2B]">{art.sourceName}</strong>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] shrink-0">
                        {formatBengaliDate(art.fetchedAt)}
                      </span>
                    </div>
                  </article>
                );
              })}

              {secondarySpotlights.length === 0 && (
                <div className="flex-1 bg-white border border-[#DAD7F5] rounded-2xl p-6 flex flex-col justify-center">
                  <p className="font-display font-bold text-lg text-[#1B1464] mb-1">
                    বয়ান সম্পাদকীয় মানদণ্ড
                  </p>
                  <p className="text-sm text-[#55507F]">{pages.source}</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tier 2: Recent News Grid */}
        {!loading && recentGridArticles.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-baseline justify-between border-b-2 border-[#1B1464] pb-2.5">
              <h2 className="font-display font-extrabold text-2xl text-[#1B1464]">
                {categoryFilter === 'all'
                  ? 'সাম্প্রতিক খবর'
                  : `${CATEGORY_META[categoryFilter].labelBn} বিষয়ক খবর`}
              </h2>
              <span className="text-xs text-[#55507F]">সর্বশেষ যাচাইকৃত আপডেট</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentGridArticles.map((art) => {
                const cat = CATEGORY_META[art.category] || CATEGORY_META.tech;
                const ver = VERIFICATION_META[art.verificationStatus];
                return (
                  <article
                    key={art.id}
                    onClick={() => setSelectedArticle(art)}
                    className="bg-white border border-[#DAD7F5] rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:border-[#1B1464]/50 transition-colors group"
                  >
                    <div className="aspect-[16/10] bg-[#1B1464] overflow-hidden">
                      <ResilientImage
                        src={art.imageUrl}
                        alt={art.title}
                        accent={cat.accent}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#55507F]">
                          <span className="font-bold text-[#1B1464]">{cat.labelBn}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E0B2B]">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: ver?.dotColor }}
                            />
                            {art.verificationStatus}
                          </span>
                          {art.origin === 'auto' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>স্বয়ংক্রিয়</span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display font-extrabold text-xl text-[#0E0B2B] leading-snug group-hover:text-[#1B1464] transition-colors">
                          {art.title}
                        </h3>
                        <p className="text-sm text-[#55507F] line-clamp-2">{art.summary}</p>
                      </div>

                      <div className="pt-3 border-t border-[#DAD7F5] flex items-center justify-between gap-2 text-xs text-[#55507F]">
                        <span className="truncate">
                          সূত্র: <strong className="text-[#0E0B2B]">{art.sourceName}</strong>
                        </span>
                        {art.correctionNote && (
                          <span className="text-amber-700 font-semibold shrink-0">সংশোধিত</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Tier 3: Editorial Archive List + Topics Directory (from ChatGPT prototype) */}
        {!loading && filteredArticles.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-8 space-y-4">
              <div className="border-b-2 border-[#1B1464] pb-2.5 flex items-baseline justify-between">
                <h2 className="font-display font-extrabold text-2xl text-[#1B1464]">আরও খবর</h2>
                <span className="text-xs text-[#55507F] tabular-nums">
                  মোট {filteredArticles.length}টি প্রতিবেদন
                </span>
              </div>

              <div className="bg-white border border-[#DAD7F5] rounded-2xl divide-y divide-[#DAD7F5]">
                {(archiveListArticles.length > 0 ? archiveListArticles : filteredArticles).map(
                  (art) => {
                    const cat = CATEGORY_META[art.category] || CATEGORY_META.tech;
                    const ver = VERIFICATION_META[art.verificationStatus];
                    return (
                      <article
                        key={`list-${art.id}`}
                        onClick={() => setSelectedArticle(art)}
                        className="p-4 sm:p-5 flex items-start gap-4 cursor-pointer hover:bg-[#F6F5FF]/70 transition-colors group"
                      >
                        <div className="w-24 h-20 sm:w-28 sm:h-20 rounded-xl overflow-hidden shrink-0 bg-[#1B1464]">
                          <ResilientImage
                            src={art.imageUrl}
                            alt={art.title}
                            accent={cat.accent}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#55507F]">
                            <span className="font-bold text-[#1B1464]">{cat.labelBn}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E0B2B]">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: ver?.dotColor }}
                              />
                              {art.verificationStatus}
                            </span>
                            {art.origin === 'auto' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>স্বয়ংক্রিয়</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display font-extrabold text-lg text-[#0E0B2B] leading-snug group-hover:text-[#1B1464] transition-colors">
                            {art.title}
                          </h3>
                          <p className="text-xs text-[#55507F] truncate">
                            সূত্র: {art.sourceName} · {formatBengaliDate(art.fetchedAt)}
                          </p>
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            </section>

            {/* Topics Directory Sidebar */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="border-b-2 border-[#1B1464] pb-2.5">
                <h2 className="font-display font-extrabold text-2xl text-[#1B1464]">বিষয়</h2>
              </div>

              <div className="bg-[#1B1464] text-white rounded-2xl p-6 space-y-4">
                <h3 className="font-display font-bold text-xl text-[#FFD23F]">ক্যাটাগরি</h3>
                <div className="divide-y divide-white/15">
                  {(['tech', 'ai', 'biz', 'sport', 'jobs'] as ArticleCategory[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategoryFilter(key)}
                      className="w-full py-3 flex items-center justify-between text-sm font-medium hover:text-[#FFD23F] transition-colors cursor-pointer"
                    >
                      <span>{CATEGORY_META[key].labelBn}</span>
                      <span className="text-[#CFCBFF]">›</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#CFCBFF] leading-relaxed pt-2 border-t border-white/15">
                  {pages.automation}
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Footer with Trust Policies (never links to secret admin route) */}
      <footer className="bg-[#1B1464] text-white mt-16 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <BaayanLogo variant="reverse" className="h-9 w-auto" />
              <p className="text-sm text-[#CFCBFF] leading-relaxed">{pages.about}</p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-base text-[#FFD23F]">সংশোধন নীতি</h3>
              <p className="text-xs text-[#CFCBFF] leading-relaxed">{pages.correction}</p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-base text-[#FFD23F]">
                স্বয়ংক্রিয় প্রযুক্তি নোট
              </h3>
              <p className="text-xs text-[#CFCBFF] leading-relaxed">{pages.automation}</p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display font-bold text-base text-[#FFD23F]">সূত্র নীতি</h3>
              <p className="text-xs text-[#CFCBFF] leading-relaxed">{pages.source}</p>
            </div>
          </div>

          <div className="pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-[#CFCBFF]">
            <p>© ২০২৬ বয়ান (BAAYAN) — তথ্য আগে, মতামত নয়।</p>
            <div className="flex items-center gap-5">
              {(['about', 'correction', 'automation', 'source'] as StaticPageKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveStaticModal(key)}
                  className="hover:text-[#FFD23F] transition-colors cursor-pointer"
                >
                  {STATIC_PAGE_TITLES[key]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0B2B]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedArticle(null);
          }}
        >
          <div className="bg-white border border-[#DAD7F5] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-[#DAD7F5] px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#55507F]">
                <span className="font-bold text-[#1B1464]">
                  {CATEGORY_META[selectedArticle.category]?.labelBn}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E0B2B]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor:
                        VERIFICATION_META[selectedArticle.verificationStatus]?.dotColor
                    }}
                  />
                  {selectedArticle.verificationStatus}
                </span>
                {selectedArticle.origin === 'auto' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>স্বয়ংক্রিয় সংকলন</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="বন্ধ করুন"
                className="w-10 h-10 rounded-lg bg-[#F6F5FF] hover:bg-[#FFD23F] text-[#0E0B2B] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#0E0B2B] leading-tight">
                {selectedArticle.title}
              </h1>

              {selectedArticle.correctionNote && selectedArticle.correctionNote.trim() !== '' && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
                  <strong className="block font-display text-base mb-1">সংশোধনী নোট</strong>
                  <p>{selectedArticle.correctionNote}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F6F5FF] border border-[#DAD7F5] text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#55507F]">মূল সূত্র:</span>
                  {isSafeHttpUrl(selectedArticle.sourceUrl) ? (
                    <a
                      href={selectedArticle.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#1B1464] underline inline-flex items-center gap-1"
                    >
                      {selectedArticle.sourceName}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="font-semibold text-[#1B1464]">
                      {selectedArticle.sourceName}
                    </span>
                  )}
                </div>
                <span className="font-mono tabular-nums text-xs text-[#55507F]">
                  {formatBengaliDate(selectedArticle.fetchedAt)}
                </span>
              </div>

              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-[#DAD7F5] bg-[#1B1464]">
                <ResilientImage
                  src={selectedArticle.imageUrl}
                  alt={selectedArticle.title}
                  accent={CATEGORY_META[selectedArticle.category]?.accent}
                  className="w-full h-full object-cover"
                />
              </div>

              <p className="text-lg font-semibold text-[#0E0B2B] leading-relaxed max-w-prose">
                {selectedArticle.summary}
              </p>

              <div className="text-base text-[#27234B] leading-relaxed whitespace-pre-line max-w-prose">
                {selectedArticle.body}
              </div>

              <div className="pt-4 border-t border-[#DAD7F5] text-xs text-[#55507F]">
                যাচাই স্ট্যাটাস ({selectedArticle.verificationStatus}):{' '}
                {VERIFICATION_META[selectedArticle.verificationStatus]?.description}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Static Trust Page Modal */}
      {activeStaticModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0E0B2B]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveStaticModal(null);
          }}
        >
          <div className="bg-white border border-[#DAD7F5] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DAD7F5] pb-3">
              <h3 className="font-display font-extrabold text-xl text-[#1B1464]">
                {STATIC_PAGE_TITLES[activeStaticModal]}
              </h3>
              <button
                type="button"
                onClick={() => setActiveStaticModal(null)}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-lg bg-[#F6F5FF] hover:bg-[#FFD23F] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#27234B] leading-relaxed whitespace-pre-line">
              {pages[activeStaticModal]}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
