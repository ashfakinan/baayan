export type ArticleCategory = 'tech' | 'ai' | 'biz' | 'sport' | 'jobs';
export type VerificationStatus = 'নিশ্চিত' | 'আপডেট চলছে' | 'অনিশ্চিত';
export type ArticleOrigin = 'manual' | 'auto';
export type ArticleAutoStatus = 'published' | 'draft';

export interface Article {
  id: string;
  title: string;
  summary: string;
  body: string;
  category: ArticleCategory;
  verificationStatus: VerificationStatus;
  imageUrl: string;
  origin: ArticleOrigin;
  autoStatus: ArticleAutoStatus;
  sourceName: string;
  sourceUrl: string;
  sourceHash: string;
  fetchedAt: string;
  correctionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaticPages {
  about: string;
  correction: string;
  automation: string;
  source: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  plan: 'Free' | 'Student Plus' | 'Pro Reader';
  joined: string;
}

export const CATEGORY_META: Record<
  ArticleCategory,
  { labelBn: string; labelEn: string; accent: string }
> = {
  tech: { labelBn: 'টেক', labelEn: 'Tech', accent: '#22D3EE' },
  ai: { labelBn: 'এআই', labelEn: 'AI', accent: '#A78BFA' },
  biz: { labelBn: 'বিজনেস', labelEn: 'Business', accent: '#FB923C' },
  sport: { labelBn: 'স্পোর্টস', labelEn: 'Sports', accent: '#34D399' },
  jobs: { labelBn: 'চাকরি', labelEn: 'Jobs', accent: '#F43F5E' }
};

export const VERIFICATION_META: Record<
  VerificationStatus,
  { dotColor: string; textColor: string; description: string }
> = {
  নিশ্চিত: {
    dotColor: '#34D399',
    textColor: '#0F766E',
    description: 'একাধিক নির্ভরযোগ্য সূত্রে তথ্য নিশ্চিত।'
  },
  'আপডেট চলছে': {
    dotColor: '#FBBF24',
    textColor: '#B45309',
    description: 'একটি সূত্র বা ঘটনা এখনো চলমান।'
  },
  অনিশ্চিত: {
    dotColor: '#F43F5E',
    textColor: '#BE123C',
    description: 'সূত্র এখনো পুরোপুরি যাচাইকৃত নয়।'
  }
};

export const DEFAULT_STATIC_PAGES: StaticPages = {
  about:
    'বয়ান তরুণ বাংলাদেশিদের জন্য একটি বাংলা সংবাদ প্ল্যাটফর্ম। আমরা টেক, এআই, বিজনেস ও স্পোর্টসের খবর সহজ ভাষায় জানাই। আমাদের কাজ তথ্য পৌঁছে দেওয়া, কী ভাবতে হবে তা বলে দেওয়া নয়।',
  correction:
    'ভুল ধরা পড়লে আমরা দ্রুত সংশোধন করি এবং খবরে সংশোধনের কথা উল্লেখ করি। ভুল জানাতে যোগাযোগ করুন।',
  automation:
    'বয়ানের খবর স্বয়ংক্রিয় প্রযুক্তির সাহায্যে সংকলিত ও সাজানো হয়। প্রতিটি খবরে মূল সূত্রের নাম দেওয়া থাকে।',
  source:
    'আমরা প্রতিষ্ঠিত ও পরিচিত সূত্র থেকে খবর নিই। সূত্র অস্পষ্ট হলে খবরে "অনিশ্চিত" লেবেল থাকে।'
};

export const BAAYAN_IMAGE_PRESETS = [
  {
    label: 'চিপ ও হার্ডওয়্যার (Tech)',
    url: '/src/assets/images/baayan_hero_tech_1796039564934.jpg'
  },
  {
    label: 'এআই ও ডেভেলপার (AI)',
    url: '/src/assets/images/baayan_ai_research_1796039565094.jpg'
  },
  {
    label: 'ফিনটেক ও অর্থনীতি (Business)',
    url: '/src/assets/images/baayan_fintech_biz_1796039566513.jpg'
  },
  {
    label: 'ক্রীড়াঙ্গন (Sports)',
    url: '/src/assets/images/baayan_sports_analytics_1796039566160.jpg'
  },
  {
    label: 'ক্লাউড ও সার্ভার (Infra)',
    url: '/src/assets/images/baayan_cyber_infra_1796039566987.jpg'
  }
] as const;

export const STARTER_ARTICLES: Omit<Article, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'starter-chip-architecture-2026',
    title: 'নতুন ৩-ন্যানোমিটার চিপ ও অন-ডিভাইস এআই নিয়ে প্রযুক্তি খাতে বড় পরিবর্তন',
    summary:
      'ইন্টারনেট সংযোগ ছাড়াই স্মার্টফোন ও ল্যাপটপে এআই কাজ চালানোর জন্য নতুন প্রসেসর আর্কিটেকচার উন্মুক্ত করা হয়েছে।',
    body:
      'ব্যবহারকারীর তথ্যের গোপনীয়তা বজায় রেখে ডিভাইসের ভেতরেই এআই প্রক্রিয়াকরণ সম্পন্ন করার ওপর জোর দিচ্ছে চিপ নির্মাতা প্রতিষ্ঠানগুলো। নতুন ৩-ন্যানোমিটার নিউরাল ইঞ্জিন আগের তুলনায় কম বিদ্যুৎ খরচে দ্রুতগতির হিসাব সম্পন্ন করতে পারে।\n\nশিল্প বিশ্লেষকদের প্রকাশিত প্রতিবেদন অনুযায়ী, আগামী বছরের মাঝামাঝি থেকে মধ্যম বাজেটের স্মার্টফোনেও এই অন-ডিভাইস সক্ষমতা যুক্ত হতে শুরু করবে।',
    category: 'tech',
    verificationStatus: 'নিশ্চিত',
    imageUrl: '/src/assets/images/baayan_hero_tech_1796039564934.jpg',
    origin: 'manual',
    autoStatus: 'published',
    sourceName: 'প্রযুক্তি হার্ডওয়্যার ব্রিফিং',
    sourceUrl: 'https://example.com/baayan/chip-architecture-2026',
    sourceHash: 'starter-chip-2026',
    fetchedAt: '2026-11-30T08:00:00.000Z',
    correctionNote: ''
  },
  {
    id: 'starter-bangla-ai-model-2026',
    title: 'নতুন এআই মডেল চালু, ডেভেলপারদের জন্য এপিআই খরচ কমল অর্ধেক',
    summary:
      'বাংলা ভাষা ও কোড জেনারেশনে উন্নত দক্ষতাসম্পন্ন নতুন মডেলটি স্টার্টআপ ও তরুণ প্রকৌশলীদের জন্য উন্মুক্ত করা হয়েছে।',
    body:
      'সফটওয়্যার নির্মাতাদের জন্য নতুন প্রজন্মের মাল্টিমোডাল এআই মডেল উন্মুক্ত হয়েছে, যেখানে প্রতি মিলিয়ন টোকেনের খরচ ৫০ শতাংশ কমানো হয়েছে।\n\nবেঞ্চমার্ক পরীক্ষায় দেখা গেছে, বাংলা প্রম্পট বোঝা ও গাণিতিক যুক্তি বিশ্লেষণে মডেলটি আগের সংস্করণের তুলনায় উল্লেখযোগ্যভাবে নির্ভুল ফলাফল দিচ্ছে।',
    category: 'ai',
    verificationStatus: 'নিশ্চিত',
    imageUrl: '/src/assets/images/baayan_ai_research_1796039565094.jpg',
    origin: 'auto',
    autoStatus: 'published',
    sourceName: 'এআই রিসার্চ বুলেটিন',
    sourceUrl: 'https://example.com/baayan/bangla-ai-cost-drop',
    sourceHash: 'starter-ai-2026',
    fetchedAt: '2026-11-30T09:15:00.000Z',
    correctionNote: ''
  },
  {
    id: 'starter-fintech-growth-2026',
    title: 'ডিজিটাল পেমেন্ট ও ফিনটেক খাতে নতুন বিনিয়োগের আলোচনা চলছে',
    summary:
      'দক্ষিণ এশিয়ার ডিজিটাল অর্থনীতির প্রবৃদ্ধির সাথে তাল মিলিয়ে দেশীয় কয়েকটি পেমেন্ট প্ল্যাটফর্ম নতুন তহবিল নিয়ে আলোচনা করছে।',
    body:
      'ক্ষুদ্র ও মাঝারি উদ্যোক্তাদের জন্য সহজ ঋণ ও তাৎক্ষণিক ডিজিটাল লেনদেন সুবিধা বাড়াতে দেশীয় ফিনটেক প্রতিষ্ঠানগুলোতে আন্তর্জাতিক বিনিয়োগকারীদের আগ্রহ বেড়েছে।\n\nচুক্তির চূড়ান্ত অঙ্ক এখনো আনুষ্ঠানিকভাবে ঘোষণা করা হয়নি; নিয়ন্ত্রক সংস্থার অনুমোদনের পর বিস্তারিত প্রকাশ করা হবে।',
    category: 'biz',
    verificationStatus: 'আপডেট চলছে',
    imageUrl: '/src/assets/images/baayan_fintech_biz_1796039566513.jpg',
    origin: 'auto',
    autoStatus: 'published',
    sourceName: 'আর্থিক বাজার পর্যবেক্ষণ',
    sourceUrl: 'https://example.com/baayan/fintech-investment',
    sourceHash: 'starter-biz-2026',
    fetchedAt: '2026-11-30T07:30:00.000Z',
    correctionNote: ''
  },
  {
    id: 'starter-sports-analytics-2026',
    title: 'আন্তর্জাতিক ফুটবলে ম্যাচ বিশ্লেষণ ও ফিটনেস ট্র্যাকিংয়ে ডেটা প্রযুক্তির প্রসার',
    summary:
      'খেলোয়াড়ের গতিবিধি ও চোটের ঝুঁকি আগাম শনাক্ত করতে রিয়েল-টাইম সেন্সর ও কম্পিউটার ভিশন ব্যবহার বাড়ছে।',
    body:
      'আধুনিক ক্রীড়াঙ্গনে কেবল মাঠের পারফরম্যান্সই নয়, ম্যাচ-পরবর্তী ডেটা বিশ্লেষণ এখন কৌশল নির্ধারণের বড় অংশ। আয়োজক ও ক্লাবগুলোর প্রকাশিত তথ্য অনুযায়ী, অপটিক্যাল ট্র্যাকিং ক্যামেরার মাধ্যমে প্রতি সেকেন্ডে খেলোয়াড়দের অবস্থান বিশ্লেষণ করা হচ্ছে।',
    category: 'sport',
    verificationStatus: 'নিশ্চিত',
    imageUrl: '/src/assets/images/baayan_sports_analytics_1796039566160.jpg',
    origin: 'manual',
    autoStatus: 'published',
    sourceName: 'ক্রীড়া প্রযুক্তি প্রতিবেদন',
    sourceUrl: 'https://example.com/baayan/sports-data-tracking',
    sourceHash: 'starter-sport-2026',
    fetchedAt: '2026-11-30T06:45:00.000Z',
    correctionNote: ''
  },
  {
    id: 'starter-cloud-infra-2026',
    title: 'আঞ্চলিক ডেটা সেন্টার সম্প্রসারণে নতুন ক্লাউড অবকাঠামো পরিকল্পনা',
    summary:
      'এআই কম্পিউটিং চাহিদা বাড়ায় এশিয়া অঞ্চলে নতুন সার্ভার হাব স্থাপনের প্রাথমিক পরিকল্পনা শোনা যাচ্ছে।',
    body:
      'প্রযুক্তি অবকাঠামো খাতের একাধিক সূত্রে জানা গেছে, ল্যাটেন্সি কমাতে ও স্থানীয় ডেটা সংরক্ষণ নীতিমালা মানতে নতুন ডেটা সেন্টার স্থাপনের সম্ভাবনা যাচাই করা হচ্ছে। তবে সংশ্লিষ্ট কোম্পানিগুলো এখনো আনুষ্ঠানিক সময়সূচি ঘোষণা করেনি।',
    category: 'jobs',
    verificationStatus: 'অনিশ্চিত',
    imageUrl: '/src/assets/images/baayan_cyber_infra_1796039566987.jpg',
    origin: 'auto',
    autoStatus: 'draft',
    sourceName: 'ইন্ডাস্ট্রি অবকাঠামো সূত্র',
    sourceUrl: 'https://example.com/baayan/cloud-infra-draft',
    sourceHash: 'starter-cloud-draft-2026',
    fetchedAt: '2026-11-30T10:00:00.000Z',
    correctionNote: ''
  }
];

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return rawUrl.startsWith('/src/assets/images/');
  }
}

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function formatBengaliDate(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return String(isoOrDate);
  }
  return new Intl.DateTimeFormat('bn-BD', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}
