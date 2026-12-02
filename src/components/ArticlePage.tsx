import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  Article,
  CATEGORY_META,
  VERIFICATION_META,
  formatBengaliDate,
  isSafeHttpUrl
} from '../types/baayan';
import { BaayanLogo } from './BaayanLogo';
import { ResilientImage } from './ResilientImage';

interface ArticlePageProps {
  id: string;
}

type LoadState = 'loading' | 'ready' | 'missing';

export const ArticlePage: React.FC<ArticlePageProps> = ({ id }) => {
  const [article, setArticle] = useState<Article | null>(null);
  const [state, setState] = useState<LoadState>('loading');

  useEffect(() => {
    let cancelled = false;
    setState('loading');

    getDoc(doc(db, 'articles', id))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setState('missing');
          return;
        }
        const data = { id: snap.id, ...(snap.data() as Omit<Article, 'id'>) };
        setArticle(data);
        setState('ready');
        document.title = `${data.title} — বয়ান (BAAYAN)`;
      })
      .catch(() => {
        // Unpublished or missing articles are denied by security rules
        if (!cancelled) setState('missing');
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const meta = article ? CATEGORY_META[article.category] : null;
  const verification = article ? VERIFICATION_META[article.verificationStatus] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5FF] text-[#0E0B2B]">
      <header className="bg-[#1B1464] text-white border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" aria-label="বয়ান হোম" className="shrink-0">
            <BaayanLogo variant="reverse" className="h-9 w-auto" />
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-white/90 hover:text-[#FFD23F] transition-colors"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            সব খবর
          </a>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {state === 'loading' && (
          <p className="text-center text-[#55507F] py-24">খবর লোড হচ্ছে…</p>
        )}

        {state === 'missing' && (
          <div className="text-center py-24">
            <h1 className="text-2xl font-bold mb-3">খবরটি পাওয়া যায়নি</h1>
            <p className="text-[#55507F] mb-6">
              লিংকটি ভুল হতে পারে, অথবা খবরটি এখন আর প্রকাশিত নেই।
            </p>
            <a
              href="/"
              className="inline-block bg-[#1B1464] text-white font-medium px-6 py-3 rounded-lg hover:bg-[#0E0B2B] transition-colors"
            >
              সব খবর দেখুন
            </a>
          </div>
        )}

        {state === 'ready' && article && meta && verification && (
          <article className="bg-white border border-[#DAD7F5] rounded-2xl overflow-hidden">
            <div className="aspect-[16/9] w-full bg-[#1B1464] overflow-hidden">
              <ResilientImage src={article.imageUrl} alt={article.title} accent={meta.accent} />
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#55507F] mb-4">
                <span
                  className="px-3 py-1 rounded-full font-semibold text-[#0E0B2B]"
                  style={{ backgroundColor: meta.accent }}
                >
                  {meta.labelBn}
                </span>
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: verification.dotColor }}
                  />
                  <span style={{ color: verification.textColor }}>{article.verificationStatus}</span>
                </span>
                <span>{formatBengaliDate(article.fetchedAt)}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight mb-4">
                {article.title}
              </h1>

              {article.correctionNote && article.correctionNote.trim() !== '' && (
                <div className="border-l-4 border-[#FBBF24] bg-[#FFF8E1] px-4 py-3 mb-5 text-sm">
                  <b>সংশোধন:</b> {article.correctionNote}
                </div>
              )}

              <p className="text-lg text-[#2A2554] leading-relaxed mb-5">{article.summary}</p>

              <div className="text-base leading-relaxed whitespace-pre-line text-[#0E0B2B]">
                {article.body}
              </div>

              <p className="mt-6 text-sm text-[#55507F]">
                যাচাই স্ট্যাটাস ({article.verificationStatus}): {verification.description}
              </p>

              <div className="mt-6 pt-5 border-t border-[#DAD7F5] text-sm text-[#55507F]">
                সূত্র:{' '}
                {isSafeHttpUrl(article.sourceUrl) ? (
                  <a
                    href={article.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#1B1464] hover:underline"
                  >
                    {article.sourceName}
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="font-semibold">{article.sourceName}</span>
                )}
              </div>
            </div>
          </article>
        )}
      </main>
    </div>
  );
};
