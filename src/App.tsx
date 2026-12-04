import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { Analytics } from '@vercel/analytics/react';
import { auth, db } from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicNewsView } from './components/PublicNewsView';
import { ArticlePage } from './components/ArticlePage';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminDashboardView } from './components/AdminDashboardView';

const SECRET_LOGIN_PATH = '/inan1422008admin/login';
const SECRET_ADMIN_PREFIX = '/inan1422008admin';
const SESSION_DURATION_MS = 2 * 60 * 60 * 1000;
const ARTICLE_ROUTE = /^\/a\/([a-zA-Z0-9_-]{1,128})\/?$/;

function getEffectiveRoute(): string {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith(SECRET_ADMIN_PREFIX)) {
    return hash;
  }
  return window.location.pathname;
}

function isAdminPath(pathname: string): boolean {
  return pathname === SECRET_LOGIN_PATH || pathname.startsWith(SECRET_ADMIN_PREFIX);
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => getEffectiveRoute());
  const [verifiedAdmin, setVerifiedAdmin] = useState<{
    user: User;
    adminVerifiedUntil: number;
  } | null>(null);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to || window.location.hash) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
  }, []);

  useEffect(() => {
    const handleRouteChange = () => {
      setPathname(getEffectiveRoute());
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  // Revalidate admin session against Firestore security rules when on admin route
  useEffect(() => {
    if (!isAdminPath(pathname)) return;

    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setVerifiedAdmin(null);
        return;
      }

      try {
        await getDocFromServer(doc(db, 'settings', 'admin_gate'));
        setVerifiedAdmin((prev) => ({
          user: currentUser,
          adminVerifiedUntil:
            prev && prev.user.uid === currentUser.uid && prev.adminVerifiedUntil > Date.now()
              ? prev.adminVerifiedUntil
              : Date.now() + SESSION_DURATION_MS
        }));
      } catch {
        setVerifiedAdmin(null);
        await signOut(auth);
        navigate('/');
      }
    });

    return () => unsub();
  }, [pathname, navigate]);

  const handleVerifiedAdmin = useCallback(
    (user: User, adminVerifiedUntil: number) => {
      setVerifiedAdmin({ user, adminVerifiedUntil });
      navigate(SECRET_ADMIN_PREFIX);
    },
    [navigate]
  );

  const handleRedirectHome = useCallback(() => {
    setVerifiedAdmin(null);
    navigate('/');
  }, [navigate]);

  const handleSessionExpired = useCallback(async () => {
    setVerifiedAdmin(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut errors during expiration cleanup
    }
    navigate(SECRET_LOGIN_PATH);
  }, [navigate]);

  const articleMatch = pathname.match(ARTICLE_ROUTE);

  let content;
  if (isAdminPath(pathname)) {
    content =
      verifiedAdmin && verifiedAdmin.adminVerifiedUntil > Date.now() ? (
        <AdminDashboardView
          user={verifiedAdmin.user}
          adminVerifiedUntil={verifiedAdmin.adminVerifiedUntil}
          onSessionExpired={handleSessionExpired}
          onViewPublic={() => navigate('/')}
        />
      ) : (
        <AdminLoginView
          onVerifiedAdmin={handleVerifiedAdmin}
          onRedirectHome={handleRedirectHome}
        />
      );
  } else if (articleMatch) {
    content = <ArticlePage id={articleMatch[1]} />;
  } else {
    content = <PublicNewsView />;
  }

  return (
    <ErrorBoundary>
      {content}
      <Analytics />
    </ErrorBoundary>
  );
}
