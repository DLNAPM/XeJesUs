/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  getAuthService, 
  googleProvider, 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  signOut, 
  onAuthStateChanged, 
  FirebaseUser,
  testConnection,
  getDbService,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
  signInAnonymously,
  updateDoc,
  onSnapshot
} from './lib/firebase';
import { 
  Home, 
  Search, 
  Users, 
  LogOut, 
  ChevronRight, 
  BookOpen, 
  Map, 
  Video, 
  MessageSquare, 
  Share2, 
  HelpCircle, 
  Moon, 
  Sun, 
  Settings, 
  UserX, 
  UserSearch, 
  Play, 
  X,
  FileText,
  User as UserIcon,
  GraduationCap,
  Shield,
  Settings as SettingsIcon,
  Menu,
  Globe,
  History,
  LogIn,
  Compass,
  Star,
  Lock,
  Layers,
  Monitor
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { isGuestUser } from './data/guestData';

// Pages - We'll define them as components for now to keep it single file or small
import { UserProfile } from './types';
import Dashboard from './components/Dashboard';
import InquiryTool from './components/InquiryTool';
import ThenVsNow from './components/ThenVsNow';
import CueCards from './components/CueCards';
import GroupsList from './components/GroupsList';
import InquiryDetails from './components/InquiryDetails';
import HelpModal from './components/HelpModal';
import PrivacyModal from './components/PrivacyModal';
import Reports from './components/Reports';
import ProfileSettings from './components/ProfileSettings';
import Glossary from './components/Glossary';
import AdminDashboard from './components/AdminDashboard';
import SettingsPage from './components/Settings';
import ScriptureBanner from './components/ScriptureBanner';
import PremiumOverlay from './components/PremiumOverlay';
import Chatbot from './components/Chatbot';
import SavedChatSessions from './components/SavedChatSessions';
import PrivacyPolicyPage from './components/PrivacyPolicyPage';
import TermsOfUsePage from './components/TermsOfUsePage';
import MaintenanceNoticeCard from './components/MaintenanceNoticeCard';
import VersionUpgradeModal from './components/VersionUpgradeModal';
import LexiconSelectionLookup from './components/LexiconSelectionLookup';
import { MaintenanceConfig, AppVersionStatus, AppVersionInfo } from './types';
import { subscribeToMaintenance } from './services/maintenanceService';
import { checkAppVersion, subscribeToAppVersion, isUpgradeNeeded } from './services/versionService';
import { CURRENT_APP_VERSION, getInstalledAppVersion, setInstalledAppVersion } from './config/version';
import { SANCTUARY_NAV_FEATURES, SanctuaryIconKey } from './data/sanctuaryFeatures';

const safeSessionStorage = {
  getItem(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      sessionStorage.setItem(key, value);
    } catch (e) {}
  }
};

const safeLocalStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }
};

type Page = 'dashboard' | 'inquiry' | 'then-vs-now' | 'cue-cards' | 'groups' | 'details' | 'reports' | 'settings' | 'glossary' | 'admin' | 'saved-chats' | 'privacy' | 'terms';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [hasWatchedHowTo, setHasWatchedHowTo] = useState(() => {
    return safeSessionStorage.getItem('hasWatchedHowTo') === 'true';
  });
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showEnterSanctuaryModal, setShowEnterSanctuaryModal] = useState(false);
  const [hasInquiries, setHasInquiries] = useState<boolean | null>(null);
  const [openChatbotSignal, setOpenChatbotSignal] = useState<{ open: boolean; view: 'chat' | 'sessions'; id: number; session?: any }>({ open: false, view: 'chat', id: 0 });

  const isGuest = isGuestUser(user, userProfile);

  const openSavedChatSessions = () => {
    setCurrentPage('saved-chats');
    setOpenChatbotSignal({ open: false, view: 'chat', id: Date.now() });
    setShowMobileMenu(false);
  };


  useEffect(() => {
    const checkInquiries = async () => {
      if (!user) {
        setHasInquiries(null);
        return;
      }
      try {
        const db = getDbService();
        if (!db) {
          setHasInquiries(null);
          return;
        }
        const q = query(
          collection(db, 'inquiries'),
          where('userId', '==', user.uid)
        );
        const snapshot = await getDocs(q);
        setHasInquiries(!snapshot.empty);
      } catch (e) {
        console.error("Error checking inquiries", e);
      }
    };
    checkInquiries().catch(err => console.error("Error in checkInquiries:", err));
  }, [user, currentPage]); // Re-check when landing on dashboard or elsewhere

  const [premiumModal, setPremiumModal] = useState<{ isOpen: boolean, feature: string }>({ isOpen: false, feature: '' });
  const [showHelpPointer, setShowHelpPointer] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showLoginErrorModal, setShowLoginErrorModal] = useState(false);
  const [authErrorNotice, setAuthErrorNotice] = useState<string | null>(null);
  const [maintenanceConfig, setMaintenanceConfig] = useState<MaintenanceConfig | null>(null);

  // App Version Detection & Upgrade States
  const [versionStatus, setVersionStatus] = useState<AppVersionStatus | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [showTuteeRestrictedModal, setShowTuteeRestrictedModal] = useState(false);

  const [theme, setTheme] = useState<'modern' | 'midnight' | 'parchment'>(() => {
    const saved = safeLocalStorage.getItem('xejesus-theme');
    return (saved as 'modern' | 'midnight' | 'parchment') || 'modern';
  });

  // Real-time subscription to Sanctuary Maintenance status
  useEffect(() => {
    const unsub = subscribeToMaintenance((cfg) => {
      setMaintenanceConfig(cfg);
    });
    return () => unsub();
  }, []);

  // Real-time subscription to Sanctuary Code Version releases
  useEffect(() => {
    const unsub = subscribeToAppVersion((liveVersionInfo) => {
      if (liveVersionInfo && liveVersionInfo.version) {
        const clientVer = getInstalledAppVersion();
        const needed = isUpgradeNeeded(clientVer, liveVersionInfo.version);
        setVersionStatus(prev => ({
          currentVersion: clientVer,
          latestVersion: liveVersionInfo.version,
          needsUpgrade: needed,
          mandatory: Boolean(liveVersionInfo.mandatory),
          releaseTitle: liveVersionInfo.releaseTitle,
          releaseNotes: liveVersionInfo.releaseNotes,
          releaseDate: liveVersionInfo.releaseDate,
          sourceUrl: liveVersionInfo.sourceUrl,
          lastCheckedAt: Date.now()
        }));

        // If upgrade is mandatory or not dismissed in this session, surface it
        if (needed && user) {
          const dismissedFor = safeSessionStorage.getItem('xejesus_dismissed_version');
          if (liveVersionInfo.mandatory || dismissedFor !== liveVersionInfo.version) {
            setShowUpgradeModal(true);
          }
        }
      }
    });
    return () => unsub();
  }, [user]);

  // Detect if user is running latest version of APP code after login
  useEffect(() => {
    if (!user) {
      setShowUpgradeModal(false);
      return;
    }

    let isMounted = true;
    const runVersionDetection = async () => {
      try {
        const clientVer = getInstalledAppVersion();
        const status = await checkAppVersion(clientVer);
        if (!isMounted) return;
        setVersionStatus(status);

        if (status.needsUpgrade) {
          // Check if pilgrim chose "Upgrade Later" during this session for this specific version
          const dismissedFor = safeSessionStorage.getItem('xejesus_dismissed_version');
          if (status.mandatory || dismissedFor !== status.latestVersion) {
            // Small polite delay so user lands in Sanctuary before seeing the upgrade announcement
            setTimeout(() => {
              if (isMounted) setShowUpgradeModal(true);
            }, 800);
          }
        }
      } catch (err) {
        console.warn("Version detection after login notice:", err);
      }
    };

    runVersionDetection();
    return () => { isMounted = false; };
  }, [user]);

  const handleUpgradeNow = () => {
    const targetVersion = versionStatus?.latestVersion || 'v2.7.0';
    setIsUpgrading(true);

    // 1. Immediately persist the new installed version in client storage
    setInstalledAppVersion(targetVersion);
    safeSessionStorage.setItem('xejesus_dismissed_version', targetVersion);
    safeSessionStorage.setItem('xejesus_just_upgraded', targetVersion);

    // 2. Clear browser caches if supported
    try {
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        });
      }
    } catch {}

    // 3. Update in-memory version state
    setVersionStatus(prev => prev ? {
      ...prev,
      currentVersion: targetVersion,
      needsUpgrade: false
    } : null);

    // 4. Smooth user feedback and reload
    setTimeout(() => {
      setShowUpgradeModal(false);
      setIsUpgrading(false);
      // Reload page to re-initialize with new code version active
      window.location.reload();
    }, 1200);
  };

  const handleUpgradeLater = () => {
    if (versionStatus?.latestVersion) {
      safeSessionStorage.setItem('xejesus_dismissed_version', versionStatus.latestVersion);
    }
    setShowUpgradeModal(false);
  };

  const isAdmin = userProfile?.role === 'admin' || 
    user?.email?.toLowerCase() === 'dlaniger.napm.consulting@gmail.com' || 
    user?.email?.toLowerCase() === 'dlaniger.napm.cosulting@gmail.com';

  const isTutee = userProfile?.role === 'tutee';

  const isPremium = String(userProfile?.tier || '').toLowerCase() === 'premium' || isAdmin;
  const hasLexiconAccess = isPremium || isTutee;

  // Real-time sync of userProfile (e.g., if an Admin upgrades Pilgrim to Premium or updates role)
  useEffect(() => {
    if (!user || user.isAnonymous) return;
    const db = getDbService();
    if (!db) return;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const liveData = snap.data() as UserProfile;
          setUserProfile(prev => (prev ? { ...prev, ...liveData } : liveData));
        }
      },
      (err) => {
        console.warn('User profile real-time sync notice:', err);
      }
    );
    return () => unsub();
  }, [user]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (user && !isPremium && !showHelp && hasInquiries === false) {
      timer = setTimeout(() => {
        setShowHelpPointer(true);
      }, 30000); // 30 seconds
    } else {
      setShowHelpPointer(false);
    }
    return () => clearTimeout(timer);
  }, [user, isPremium, showHelp, hasInquiries]);

  useEffect(() => {
    safeLocalStorage.setItem('xejesus-theme', theme);
    document.documentElement.setAttribute('data-theme', theme === 'modern' ? '' : theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => {
      if (prev === 'modern') return 'midnight';
      if (prev === 'midnight') return 'parchment';
      return 'modern';
    });
  };

  useEffect(() => {
    testConnection();
    const auth = getAuthService();
    if (!auth) {
      setLoading(false);
      return;
    }

    // Process redirect sign-in result for mobile/Android browsers
    getRedirectResult(auth)
      .then((result) => {
        if (result && result.user) {
          console.log("Redirect login successful:", result.user.email);
        }
      })
      .catch((error: any) => {
        console.warn("getRedirectResult notice:", error);
        // Clean URL if there are OAuth redirect residues in the URL query string
        if (typeof window !== 'undefined' && window.location.search) {
          if (
            window.location.search.includes('apiKey') || 
            window.location.search.includes('state') || 
            error?.code === 'auth/missing-initial-state'
          ) {
            try {
              window.history.replaceState(null, '', window.location.pathname);
            } catch {}
          }
        }
      });

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u) {
        try {
          const db = getDbService();
          if (!db) {
            setUser(u);
            setLoading(false);
            return;
          }
          const userDoc = await getDoc(doc(db, 'users', u.uid));
          const isTargetAdmin = u.email?.toLowerCase() === 'dlaniger.napm.consulting@gmail.com' || u.email?.toLowerCase() === 'dlaniger.napm.cosulting@gmail.com';

          if (userDoc.exists()) {
            const data = userDoc.data() as UserProfile;
            
            // Ensure admin status and dashboard access
            if (isTargetAdmin) {
              try {
                // Ensure admins collection doc exists for isAdmin() check in rules
                const adminRef = doc(db, 'admins', u.uid);
                const adminSnap = await getDoc(adminRef);
                if (!adminSnap.exists()) {
                  await setDoc(adminRef, { email: u.email });
                }

                if (data.role !== 'admin' || data.tier !== 'premium' || data.isFrozen) {
                  const updatedProfile = { 
                    ...data, 
                    role: 'admin' as const, 
                    tier: 'premium' as const,
                    isFrozen: false,
                    lastLoginAt: serverTimestamp()
                  };
                  await setDoc(doc(db, 'users', u.uid), updatedProfile);
                  setUserProfile(updatedProfile);
                } else {
                  // Profile is correct, just update last login
                  await updateDoc(doc(db, 'users', u.uid), { lastLoginAt: serverTimestamp() });
                  setUserProfile({ ...data, lastLoginAt: new Date() });
                }
              } catch (err) {
                console.error("Admin check/update failed", err);
                setUserProfile(data);
              }
            } else {
              // Standard last login update
              try {
                const userRef = doc(db, 'users', u.uid);
                await updateDoc(userRef, { lastLoginAt: serverTimestamp() });
                setUserProfile({ ...data, lastLoginAt: new Date() }); // Optimistic update
              } catch (updateErr) {
                console.error("Failed to update last login", updateErr);
                setUserProfile(data);
              }
            }

            if (data.theme) {
              setTheme(data.theme);
            }
          } else {
            try {
              const newProfile: UserProfile = {
                uid: u.uid,
                email: u.isAnonymous ? 'guest@xejesus.app' : (u.email || ''),
                displayName: u.isAnonymous ? 'Test Pilgrim' : (u.displayName || 'Pilgrim'),
                photoURL: u.isAnonymous ? 'https://api.dicebear.com/7.x/avataaars/svg?seed=guest' : (u.photoURL || ''),
                role: isTargetAdmin ? 'admin' : 'user',
                tier: isTargetAdmin ? 'premium' : 'basic',
                isFrozen: false,
                lastLoginAt: serverTimestamp()
              };
              await setDoc(doc(db, 'users', u.uid), newProfile);
              if (isTargetAdmin) {
                await setDoc(doc(db, 'admins', u.uid), { email: u.email });
              }
              // Log first-time login for admin monitoring
              await addDoc(collection(db, 'system_logs'), {
                type: 'first_login',
                userId: u.uid,
                userEmail: newProfile.email,
                timestamp: serverTimestamp(),
                isGuest: u.isAnonymous
              });
              setUserProfile(newProfile);
            } catch (createErr) {
              console.error("User profile creation failed", createErr);
            }
          }
        } catch (e) {
          console.error("Critical error in auth handler", e);
        }
      } else {
        setUserProfile(null);
      }
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleLogin = async (eOrForce?: React.MouseEvent | boolean) => {
    const forceRedirect = eOrForce === true;
    const auth = getAuthService();
    if (!auth) {
      setAuthErrorNotice("Firebase is not configured. Please set environment variables in Settings.");
      return;
    }
    setAuthErrorNotice(null);

    // Clean up any stale or orphaned OAuth session items before authenticating
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        ['firebase:authUser', 'firebase:redirectUser', 'firebase:oauth'].forEach(prefix => {
          Object.keys(sessionStorage).forEach(k => {
            if (k.startsWith(prefix) && !k.includes((auth as any).config?.apiKey || '')) {
              try { sessionStorage.removeItem(k); } catch {}
            }
          });
        });
      }
    } catch {}

    const isMobileOrAndroid = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);

    if (forceRedirect) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (err: any) {
        console.error("Direct redirect sign-in failed:", err);
        setAuthErrorNotice(err.message || "Direct redirect could not proceed. Try Guest sign-in.");
        setShowLoginErrorModal(true);
        return;
      }
    }

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      console.warn("Popup login notice:", error);
      const isMissingInitialState = 
        error.code === 'auth/missing-initial-state' ||
        error.message?.includes('missing initial state') ||
        error.message?.includes('storage-partitioned') ||
        error.message?.includes('sessionStorage is inaccessible');

      const isPopupBlocked = 
        error.code === 'auth/popup-blocked' ||
        error.code === 'auth/cancelled-popup-request';

      // For Android and mobile browsers with popups blocked or storage partitioned,
      // present the dedicated Mobile & Android Sign-In Resolver with clear one-tap pathways
      if (isMissingInitialState || isPopupBlocked || error.code === 'auth/operation-not-supported-in-this-environment') {
        setShowLoginErrorModal(true);
      } else if (error.code === 'auth/auth-domain-config-required') {
        setAuthErrorNotice("Firebase Auth Domain is not configured correctly.");
      } else if (error.code !== 'auth/popup-closed-by-user') {
        setAuthErrorNotice(error.message || "Sign-in could not be completed. You can continue as a Guest Pilgrim.");
      }
    }
  };

  const handleGuestLogin = async () => {
    const auth = getAuthService();
    if (!auth) {
      setAuthErrorNotice("Firebase is not configured.");
      return;
    }
    setAuthErrorNotice(null);
    try {
      await signInAnonymously(auth);
      setShowLoginErrorModal(false);
    } catch (error: any) {
      console.error("Guest login failed", error);
      if (error.code === 'auth/admin-restricted-operation') {
        setAuthErrorNotice("Anonymous sign-in is not enabled in Firebase Auth settings.");
      } else {
        setAuthErrorNotice("Guest login failed: " + (error.message || "Unknown error"));
      }
    }
  };

  const handleLogout = async () => {
    const auth = getAuthService();
    if (auth) {
      await signOut(auth);
    }
    setCurrentPage('dashboard');
  };

  const navigateToPage = (page: Page, label: string) => {
    if ((page === 'inquiry' || page === 'then-vs-now' || page === 'cue-cards') && isTutee) {
      setShowTuteeRestrictedModal(true);
      return;
    }
    if (page === 'inquiry' && isGuest) {
      setShowEnterSanctuaryModal(true);
      return;
    }
    if (page === 'cue-cards' && !isPremium) {
      setPremiumModal({ isOpen: true, feature: label || 'Cue Cards' });
      return;
    }
    if ((page === 'reports' || page === 'glossary') && !isPremium && !isTutee) {
      setPremiumModal({ isOpen: true, feature: label });
      return;
    }
    setCurrentPage(page);
    setShowMobileMenu(false);
  };

  const navigateToDetails = (id: string) => {
    setSelectedInquiryId(id);
    setCurrentPage('details');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-bg-primary">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-accent font-serif text-3xl italic font-bold"
        >
          XeJesUs
        </motion.div>
      </div>
    );
  }

  if (!user) {
    if (currentPage === 'privacy') {
      return (
        <div className="min-h-screen bg-bg-primary p-6 md:p-12 relative overflow-y-auto">
          <PrivacyPolicyPage onBack={() => setCurrentPage('dashboard')} />
        </div>
      );
    }

    if (currentPage === 'terms') {
      return (
        <div className="min-h-screen bg-bg-primary p-6 md:p-12 relative overflow-y-auto">
          <TermsOfUsePage onBack={() => setCurrentPage('dashboard')} />
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 pb-24 bg-bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1438032005730-c779502df39b?auto=format&fit=crop&q=80&w=2071')] bg-cover bg-center opacity-5"></div>
        
        {/* Help Trigger - Landing */}
        <motion.button 
          animate={{ y: [0, -8, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          onClick={() => setShowHelp(true)}
          className="absolute top-8 right-8 w-12 h-12 rounded-full bg-ui-card shadow-xl border border-ui-border flex items-center justify-center text-accent hover:scale-110 transition-all z-50 group"
          title="Understanding XeJesUs"
        >
          <span className="font-serif italic font-bold text-xl group-hover:not-italic group-hover:scale-125 transition-all">?</span>
        </motion.button>

        {/* Theme Toggle - Landing */}
        <button 
          onClick={toggleTheme}
          className="absolute top-8 right-24 w-12 h-12 rounded-full bg-ui-card shadow-xl border border-ui-border flex items-center justify-center text-text-secondary hover:scale-110 transition-all z-50 group"
        >
          {theme === 'modern' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 text-accent" />}
        </button>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative z-10 text-center max-w-2xl px-4 flex flex-col items-center"
        >
          <div className="mb-6">
             <div className="w-32 h-32 bg-gradient-to-t from-accent to-accent-soft rounded-full relative overflow-hidden flex items-center justify-center border-2 border-accent shadow-[0_0_50px_rgba(59,130,246,0.1)]">
                <div className="absolute bottom-0 w-full h-1/2 bg-white/10 blur-md"></div>
                <div className="w-12 h-16 bg-text-primary rounded-full mt-4 flex flex-col items-center opacity-20">
                  <div className="w-10 h-10 bg-white/80 rounded-full -mt-6 border-2 border-accent"></div>
                </div>
             </div>
          </div>
          <h1 className="text-6xl md:text-8xl text-text-primary font-serif mb-2 tracking-tight">
            XeJesUs
          </h1>
          <p className="text-xl md:text-2xl text-text-secondary font-serif italic mb-8 font-semibold tracking-wide text-xs leading-tight">
            The divine synthesis of Exegesis and the name of Our Savior, Jesus Christ
          </p>
          
          {/* Maintenance Notice Card on Landing Page */}
          {maintenanceConfig?.enabled && (
            <div className="w-full max-w-xl mx-auto mb-6">
              <MaintenanceNoticeCard config={maintenanceConfig} variant="landing" />
            </div>
          )}

          <div className="flex flex-col gap-4 w-full max-w-sm mx-auto">
            {authErrorNotice && (
              <div className="p-4 bg-accent/10 border border-accent/20 rounded-xl text-text-primary text-xs font-sans text-center flex items-center justify-between gap-3 animate-fade-in">
                <span className="leading-snug">{authErrorNotice}</span>
                <button 
                  onClick={() => setAuthErrorNotice(null)} 
                  className="text-accent font-bold text-sm px-1.5 py-0.5 hover:opacity-80 transition-opacity"
                  aria-label="Dismiss error notice"
                >
                  ✕
                </button>
              </div>
            )}

            <button 
              onClick={handleLogin}
              className="w-full px-8 py-4 bg-text-primary text-bg-primary font-sans font-bold rounded-xl text-lg shadow-xl hover:opacity-90 transition-all flex items-center justify-center gap-3"
            >
              Enter the Sanctuary
              <ChevronRight className="w-5 h-5 text-accent" />
            </button>

            <button 
              onClick={handleGuestLogin}
              className="w-full px-8 py-4 bg-ui-card border border-ui-border text-text-primary font-sans font-bold rounded-xl text-lg shadow-xl hover:bg-accent hover:text-bg-primary transition-all flex items-center justify-center gap-3 group"
            >
              <UserSearch className="w-5 h-5 text-accent group-hover:text-bg-primary transition-colors" />
              Test Drive as Guest
            </button>

            <motion.div 
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="w-full px-6 py-4 bg-accent/5 border border-accent/10 rounded-xl text-center"
            >
              <p className="text-[10px] sm:text-xs font-sans font-bold text-accent uppercase tracking-[0.2em] leading-relaxed">
                Log into the "Test Drive as Guest" above and Click on the "Play How To" Video once inside
              </p>
            </motion.div>

            <div className="w-full px-5 py-3.5 bg-ui-card border border-ui-border rounded-xl flex items-start gap-3 text-left shadow-sm">
              <Monitor className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <p className="text-xs font-sans text-text-secondary leading-relaxed">
                <strong className="text-text-primary font-bold">Best Experience:</strong> For the fullest Sanctuary study experience, please use XeJesUs on a desktop, laptop, or tablet rather than a cell phone.
              </p>
            </div>
          </div>

          {!getAuthService() && (
            <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm font-sans flex items-center gap-3 animate-pulse">
              <LogOut className="w-5 h-5 rotate-180" />
              <span>Firebase is unconfigured. Please add variables to <strong>Settings</strong>.</span>
            </div>
          )}
          
          <div className="mt-12 text-text-primary text-xs font-sans font-bold max-w-md mx-auto leading-relaxed uppercase tracking-widest">
            Our purpose is to travel through the text to discover Jesus' true intentions for Us today.
          </div>
        </motion.div>

        {/* Privacy Policy & Terms Footer */}
        <div className="absolute bottom-6 left-0 right-0 text-center z-10 px-6 flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-3 text-xs font-sans font-bold text-text-primary uppercase tracking-[0.2em]">
            <button onClick={() => setCurrentPage('privacy')} className="hover:text-accent hover:underline underline-offset-4 transition-colors">
              Privacy Policy
            </button>
            <span className="opacity-50">•</span>
            <button onClick={() => setCurrentPage('terms')} className="hover:text-accent hover:underline underline-offset-4 transition-colors">
              Terms of Use
            </button>
          </div>
          <p className="text-[10px] font-sans font-bold text-text-primary uppercase tracking-widest">
            By using XeJesUs, you agree to our Sanctuary Covenants & Terms.
          </p>
        </div>

        <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
        <PrivacyModal isOpen={showPrivacy} onClose={() => setShowPrivacy(false)} />

        {/* Login Error Modal for Restrictive Browser Environments */}
        <AnimatePresence>
          {showLoginErrorModal && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowLoginErrorModal(false)}
                className="absolute inset-0 bg-text-primary/20 backdrop-blur-md"
              />
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative bg-bg-primary p-8 rounded-[3rem] shadow-2xl border border-ui-border max-w-lg w-full overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-full h-2 bg-accent opacity-20"></div>
                
                <div className="w-16 h-16 bg-accent/10 rounded-[1.75rem] flex items-center justify-center text-accent mx-auto mb-6">
                  <Globe className="w-8 h-8" />
                </div>
                
                <h3 className="text-2xl font-serif font-bold text-text-primary text-center italic mb-3">Mobile & Android Sign-In</h3>
                
                <div className="space-y-4 mb-6">
                  <p className="text-text-secondary font-serif italic text-center text-sm leading-relaxed">
                    Some Android browsers and preview views restrict cross-window popups and partitioned session storage during Google authentication.
                  </p>
                  
                  <div className="bg-ui-sidebar/50 p-5 rounded-2xl border border-ui-border space-y-3">
                    <p className="text-xs font-sans font-black uppercase tracking-widest text-accent text-center">Seamless Authentication Pathways:</p>
                    
                    <button 
                      onClick={() => {
                        setShowLoginErrorModal(false);
                        // Clean any previous session clutter and retry
                        try {
                          ['firebase:authUser', 'firebase:redirectUser', 'firebase:oauth'].forEach(p => {
                            Object.keys(sessionStorage).forEach(k => { if (k.startsWith(p)) sessionStorage.removeItem(k); });
                          });
                        } catch {}
                        handleLogin();
                      }}
                      className="w-full py-3.5 px-4 bg-accent text-bg-primary rounded-xl font-sans font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-md"
                    >
                      <LogIn className="w-4 h-4" />
                      Retry Google Sign-In (Allow Pop-ups)
                    </button>

                    <button 
                      onClick={() => {
                        setShowLoginErrorModal(false);
                        handleLogin(true);
                      }}
                      className="w-full py-3.5 px-4 bg-text-primary text-bg-primary rounded-xl font-sans font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Globe className="w-4 h-4 text-accent" />
                      Sign In via Direct Redirect
                    </button>

                    <button 
                      onClick={() => {
                        setShowLoginErrorModal(false);
                        handleGuestLogin();
                      }}
                      className="w-full py-3.5 px-4 bg-ui-card border border-ui-border text-text-primary rounded-xl font-sans font-bold text-xs uppercase tracking-wider hover:bg-accent/10 transition-all flex items-center justify-center gap-2"
                    >
                      <UserSearch className="w-4 h-4 text-accent" />
                      Test Drive as Guest Pilgrim
                    </button>
                  </div>

                  <p className="text-xs text-text-primary font-serif italic text-center font-medium">
                    Tip: If opening inside an app preview or social webview, tap the browser menu (⋮) and select <span className="font-sans font-bold text-accent">"Open in Chrome"</span>.
                  </p>
                </div>
                
                <div className="flex flex-col gap-2">
                  <button 
                    onClick={() => setShowLoginErrorModal(false)}
                    className="w-full py-3 bg-ui-sidebar text-text-primary rounded-xl font-sans font-bold text-xs uppercase tracking-[0.2em] hover:text-accent transition-all text-center"
                  >
                    Close
                  </button>
                  <p className="text-[10px] text-text-primary text-center font-sans tracking-widest uppercase font-semibold">Storage-Partitioned Environment Resolver Active</p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  if (userProfile?.isFrozen) {
    return (
      <div className="min-h-screen bg-bg-primary flex flex-col items-center justify-center p-8 text-center bg-[url('https://images.unsplash.com/photo-1548625361-91e84fc11993?auto=format&fit=crop&q=80&w=2071')] bg-cover bg-center">
        <div className="absolute inset-0 bg-bg-primary/90 backdrop-blur-md"></div>
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="relative z-10 max-w-md bg-ui-card p-12 rounded-[3rem] border border-ui-border shadow-2xl"
        >
          <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-8">
            <UserX className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-3xl font-serif text-text-primary mb-4 italic font-bold">Account Frozen</h1>
          <p className="text-text-primary font-medium italic mb-8">Your journey has been temporarily paused. Please contact Sanctuary Support for guidance on your path forward.</p>
          <button 
            onClick={handleLogout}
            className="w-full py-4 bg-text-primary text-bg-primary rounded-2xl font-bold uppercase tracking-widest text-xs hover:opacity-90 transition-all"
          >
            Depart Sanctuary
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary flex flex-col md:flex-row text-text-primary transition-colors">
      {/* Mobile Top Header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-ui-sidebar border-b border-ui-border sticky top-0 z-[60]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-t from-accent to-accent-soft rounded-full flex items-center justify-center text-bg-primary shadow-sm border border-accent/20">
             <span className="text-[10px] font-serif font-black italic">XJ</span>
          </div>
          <span className="font-serif italic font-bold text-lg tracking-tight">XeJesUs</span>
        </div>
        
        <div className="flex items-center gap-2">
           <button 
             onClick={() => setCurrentPage('groups')} 
             className={cn("p-2 transition-colors", currentPage === 'groups' ? "text-accent" : "text-text-primary")}
             title="My Study Groups"
           >
             <Users className="w-5 h-5" />
           </button>
           {!isTutee && (
             <button 
               onClick={() => navigateToPage('then-vs-now', 'Then vs Now')} 
               className={cn("p-2 transition-colors relative", currentPage === 'then-vs-now' ? "text-accent" : "text-text-primary")}
               title="Then vs Now (Premium)"
             >
               <Compass className="w-5 h-5" />
               <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 absolute top-1 right-1 drop-shadow-[0_0_4px_rgba(251,191,36,0.8)]" />
             </button>
           )}
           {!isTutee && (
             <button 
               onClick={() => navigateToPage('cue-cards', 'Cue Cards')} 
               className={cn("p-2 transition-colors relative", currentPage === 'cue-cards' ? "text-accent" : "text-text-primary")}
               title="Cue Cards (Premium)"
             >
               <Layers className="w-5 h-5" />
               <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 absolute top-1 right-1 drop-shadow-[0_0_4px_rgba(251,191,36,0.8)]" />
             </button>
           )}
           <button 
             onClick={openSavedChatSessions} 
             className="p-2 transition-colors text-text-primary hover:text-accent"
             title="Saved Chat Sessions"
           >
             <History className="w-5 h-5" />
           </button>
           <button 
             onClick={() => navigateToPage('reports', 'Reports Menu')} 
             className={cn("p-2 transition-colors relative", currentPage === 'reports' ? "text-accent" : "text-text-primary")}
             title={isTutee ? "Reports Menu" : "Reports (Premium)"}
           >
             <FileText className="w-5 h-5" />
             {!isTutee && (
               <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 absolute top-1 right-1 drop-shadow-[0_0_4px_rgba(251,191,36,0.8)]" />
             )}
           </button>
           <div className="h-4 w-[1px] bg-white/10 mx-1"></div>
           {hasInquiries === false && (
             <motion.button
               animate={user?.isAnonymous && !hasWatchedHowTo ? { opacity: [1, 0.5, 1], scale: [1, 1.05, 1] } : {}}
               transition={{ repeat: Infinity, duration: 2 }}
               onClick={() => {
                 setShowHowTo(true);
                 setHasWatchedHowTo(true);
                 safeSessionStorage.setItem('hasWatchedHowTo', 'true');
               }}
               className={cn(
                 "flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all font-sans text-[10px] font-bold uppercase tracking-wider",
                 "bg-accent text-bg-primary shadow-sm active:scale-95"
               )}
             >
               <Play className="w-3 h-3 fill-current" />
               <span>Play How To</span>
             </motion.button>
           )}
        </div>
      </div>

      {/* Sidebar - Desktop */}
      <nav className="hidden md:flex flex-col w-72 bg-ui-sidebar p-8 border-r border-ui-border relative">
        <div className="absolute top-6 right-6 flex gap-2">
          <button 
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full bg-ui-card flex items-center justify-center text-text-secondary hover:bg-ui-card/80 transition-all shadow-sm"
          >
            {theme === 'modern' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-accent" />}
          </button>
          <div className="relative">
            <motion.button 
              animate={{ y: [0, -4, 0] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              onClick={() => {
                setShowHelp(true);
                setShowHelpPointer(false);
              }}
              className="w-8 h-8 rounded-full bg-ui-card flex items-center justify-center text-accent hover:bg-ui-card/80 transition-all shadow-sm group"
              title="Understanding XeJesUs"
            >
              <span className="font-serif italic font-bold group-hover:not-italic">?</span>
            </motion.button>

            {showHelpPointer && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="absolute left-full ml-4 top-1/2 -translate-y-1/2 whitespace-nowrap flex items-center gap-3 z-50"
              >
                <motion.div 
                  animate={{ x: [0, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  className="text-4xl filter drop-shadow-lg"
                >
                  👈
                </motion.div>
                <div className="bg-accent text-bg-primary px-4 py-2 rounded-lg font-sans text-[10px] font-bold uppercase tracking-wider shadow-xl border border-accent">
                  Read "How to Use"
                </div>
              </motion.div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 mb-12 text-center">
          <div className="w-16 h-16 bg-gradient-to-t from-accent to-accent-soft rounded-full relative overflow-hidden flex items-center justify-center border border-accent/20 shadow-sm transition-all">
            <div className="absolute bottom-0 w-full h-1/2 bg-white/10 blur-sm"></div>
          </div>
          <h2 className="text-2xl font-serif text-text-primary tracking-tight italic font-bold">XeJesUs</h2>
          <p className="text-xs text-text-secondary uppercase tracking-widest leading-tight">Faith through Understanding</p>
        </div>
        
        <div className="flex-1 space-y-1">
          {(isTutee ? [
            { id: 'dashboard', label: 'Shared Seekings', icon: Share2 },
            { id: 'groups', label: 'My Study Groups', icon: Users },
            { id: 'saved-chats', label: 'Saved Chat Sessions', icon: History, onClick: openSavedChatSessions },
            { id: 'reports', label: 'Reports Menu', icon: FileText },
            { id: 'glossary', label: 'Lexicon Glossary', icon: GraduationCap },
            { id: 'settings', label: 'Sanctuary Settings', icon: SettingsIcon },
          ] : [
            ...SANCTUARY_NAV_FEATURES.map((feat) => {
              const iconMap: Partial<Record<SanctuaryIconKey, any>> = {
                'book-open': BookOpen,
                search: Search,
                compass: Compass,
                layers: Layers,
                users: Users,
                history: History,
                'file-text': FileText,
                'graduation-cap': GraduationCap,
                settings: SettingsIcon,
              };
              const IconComp = iconMap[feat.iconKey] || BookOpen;
              return {
                id: feat.pageId,
                label: feat.label,
                icon: IconComp,
                isPremiumFeature: feat.isPremiumFeature || undefined,
                badge:
                  feat.pageId === 'inquiry' && isGuest
                    ? 'READ-ONLY'
                    : (feat.pageId === 'then-vs-now' || feat.pageId === 'cue-cards') && !isPremium
                    ? 'PREMIUM'
                    : undefined,
                onClick:
                  feat.pageId === 'inquiry' && isGuest
                    ? () => setShowEnterSanctuaryModal(true)
                    : feat.pageId === 'saved-chats'
                    ? openSavedChatSessions
                    : undefined,
              };
            }),
            ...(isAdmin ? [{ 
              id: 'admin', 
              label: 'Admin Cabinet', 
              icon: Shield,
              badge: maintenanceConfig?.enabled ? 'MAINT' : undefined 
            }] : []),
          ]).map((item: any) => (
            <button
              key={item.id}
              onClick={() => item.onClick ? item.onClick() : navigateToPage(item.id as Page, item.label)}
              className={cn(
                "w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-sans text-sm font-semibold",
                currentPage === item.id 
                  ? "bg-accent text-bg-primary shadow-sm" 
                  : "hover:bg-accent/10 text-text-secondary hover:text-text-primary"
              )}
            >
              <div className="flex items-center gap-3">
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="tracking-wide text-left flex items-center gap-1.5">
                  {item.label}
                  {item.isPremiumFeature && (
                    <span title="Requires Premium Access" className="inline-flex items-center">
                      <Star 
                        className="w-3.5 h-3.5 text-amber-400 fill-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.6)] shrink-0" 
                      />
                    </span>
                  )}
                </span>
              </div>
              {item.badge && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500 text-bg-primary text-[9px] font-black animate-pulse shadow-sm">
                  {item.badge}
                </span>
              )}
            </button>
          ))}

          {hasInquiries === false && (
            <motion.button
              animate={user?.isAnonymous && !hasWatchedHowTo ? { opacity: [1, 0.5, 1], x: [0, 2, 0] } : {}}
              transition={{ repeat: Infinity, duration: 2 }}
              onClick={() => {
                setShowHowTo(true);
                setHasWatchedHowTo(true);
                safeSessionStorage.setItem('hasWatchedHowTo', 'true');
              }}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-sans text-sm font-bold",
                "bg-accent/5 text-accent border border-accent/10 hover:bg-accent/10"
              )}
            >
              <Play className="w-4 h-4 fill-current" />
              <span className="tracking-wide text-left">Play How To</span>
            </motion.button>
          )}
        </div>
        
        <div className="pt-6 border-t border-ui-border font-sans">
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="relative">
              <img src={user?.photoURL || ''} alt="" className="w-10 h-10 rounded-full border border-ui-border shadow-sm" referrerPolicy="no-referrer" />
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-accent rounded-full border-2 border-ui-sidebar flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-bg-primary rounded-full"></div>
              </div>
            </div>
            <div className="overflow-hidden">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold truncate text-text-primary">{user?.displayName}</p>
                {isTutee && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-600 dark:text-purple-300 text-[8px] font-black uppercase tracking-wider shrink-0 border border-purple-500/30">
                    TUTEE
                  </span>
                )}
              </div>
              <p className="text-xs text-text-secondary truncate uppercase tracking-tighter">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center justify-between px-2 pt-2 pb-1 border-t border-ui-border/40 text-[10px] font-sans font-bold">
            <span className="text-text-secondary opacity-60 font-mono">{versionStatus?.currentVersion || getInstalledAppVersion()}</span>
            {versionStatus?.needsUpgrade ? (
              <button 
                onClick={() => setShowUpgradeModal(true)}
                className="text-amber-500 hover:text-amber-400 flex items-center gap-1 font-bold animate-pulse cursor-pointer"
                title="Click to view code upgrade details"
              >
                <span>Upgrade to {versionStatus.latestVersion}</span>
              </button>
            ) : (
              <span className="text-emerald-500/80 font-mono text-[9px] uppercase">Latest Code</span>
            )}
          </div>
          <div className="flex items-center justify-center gap-2 pt-1 pb-1 text-[10px] font-sans font-bold text-text-primary uppercase tracking-wider">
            <button onClick={() => setCurrentPage('privacy')} className="hover:text-accent transition-colors">Privacy Policy</button>
            <span className="opacity-50">•</span>
            <button onClick={() => setCurrentPage('terms')} className="hover:text-accent transition-colors">Terms of Use</button>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-text-primary hover:text-accent transition-colors text-sm font-bold"
          >
            <LogOut className="w-5 h-5" />
            <span>Depart</span>
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen relative scroll-smooth">
        <ScriptureBanner />
        {maintenanceConfig?.enabled && (
          <MaintenanceNoticeCard 
            config={maintenanceConfig} 
            variant="in-app" 
            isAdmin={isAdmin}
            onOpenAdminMaintenance={() => setCurrentPage('admin')}
          />
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3 }}
            className="p-4 md:p-12 pb-24 md:pb-12"
          >
            {currentPage === 'dashboard' && (
              <Dashboard 
                onSelectInquiry={navigateToDetails} 
                onNewInquiry={() => {
                  if (isTutee) {
                    setShowTuteeRestrictedModal(true);
                  } else if (isGuest) {
                    setShowEnterSanctuaryModal(true);
                  } else {
                    setCurrentPage('inquiry');
                  }
                }} 
                isGuest={isGuest}
                isTutee={isTutee}
                onPromptLogin={() => setShowEnterSanctuaryModal(true)}
                onNavigateToGroups={() => setCurrentPage('groups')}
              />
            )}
            {currentPage === 'inquiry' && !isTutee && (
              <InquiryTool 
                onComplete={(id) => navigateToDetails(id)} 
                isPremium={isPremium} 
                isGuest={isGuest}
                onPromptLogin={() => setShowEnterSanctuaryModal(true)}
              />
            )}
            {currentPage === 'inquiry' && isTutee && (
              <div className="max-w-xl mx-auto py-16 text-center">
                <div className="w-16 h-16 rounded-3xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center mx-auto mb-4 text-purple-600 dark:text-purple-400">
                  <GraduationCap className="w-9 h-9" />
                </div>
                <h2 className="text-2xl font-serif italic font-bold text-text-primary mb-2">Seek the Word is Reserved for Mentors</h2>
                <p className="text-xs text-text-secondary mb-6 leading-relaxed max-w-md mx-auto">
                  As a Tutee pilgrim, your sanctuary path is dedicated to guided study through Shared Seekings, Study Groups, Saved Chat Sessions, Reports, Lexicons, and Settings.
                </p>
                <button
                  onClick={() => setCurrentPage('dashboard')}
                  className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md"
                >
                  Return to Shared Seekings
                </button>
              </div>
            )}
            {currentPage === 'then-vs-now' && !isTutee && (
              <ThenVsNow 
                isPremium={isPremium} 
                onUpgradeRequest={() => setPremiumModal({ isOpen: true, feature: 'Then vs Now Antiquity & Modern Reality' })}
                userProfile={userProfile}
              />
            )}
            {currentPage === 'then-vs-now' && isTutee && (
              <div className="max-w-xl mx-auto py-16 text-center">
                <div className="w-16 h-16 rounded-3xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center mx-auto mb-4 text-purple-600 dark:text-purple-400">
                  <GraduationCap className="w-9 h-9" />
                </div>
                <h2 className="text-2xl font-serif italic font-bold text-text-primary mb-2">Section Reserved</h2>
                <p className="text-xs text-text-secondary mb-6 leading-relaxed max-w-md mx-auto">
                  Tutee pilgrims have guided access to Shared Seekings, My Study Groups, Saved Chat Sessions, Reports Menu, Lexicon Glossary, and Sanctuary Settings.
                </p>
                <button
                  onClick={() => setCurrentPage('dashboard')}
                  className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md"
                >
                  Return to Shared Seekings
                </button>
              </div>
            )}
            {currentPage === 'cue-cards' && !isTutee && (
              <CueCards
                isPremium={isPremium}
                onUpgradeRequest={() => setPremiumModal({ isOpen: true, feature: 'Cue Cards' })}
                userProfile={userProfile}
              />
            )}
            {currentPage === 'groups' && <GroupsList onSelectInquiry={navigateToDetails} />}
            {currentPage === 'reports' && <Reports />}
            {currentPage === 'saved-chats' && (
              <SavedChatSessions 
                userProfile={userProfile} 
                onUpdateProfile={(updated) => setUserProfile(updated)}
                onSelectSession={(session) => setOpenChatbotSignal({ open: true, view: 'chat', id: Date.now(), session })} 
                onOpenSettings={() => setCurrentPage('settings')}
                isGuest={isGuest}
              />
            )}
            {currentPage === 'glossary' && <Glossary />}
            {currentPage === 'settings' && (
              <SettingsPage 
                onNavigatePage={(page) => setCurrentPage(page)} 
                userProfile={userProfile}
                onUpdateProfile={(updated) => setUserProfile(updated)}
              />
            )}
            {currentPage === 'privacy' && <PrivacyPolicyPage onBack={() => setCurrentPage('dashboard')} />}
            {currentPage === 'terms' && <TermsOfUsePage onBack={() => setCurrentPage('dashboard')} />}
            {currentPage === 'admin' && <AdminDashboard />}
            {currentPage === 'details' && selectedInquiryId && <InquiryDetails inquiryId={selectedInquiryId} onBack={() => setCurrentPage('dashboard')} isPremium={isPremium} />}
          </motion.div>
        </AnimatePresence>

        {/* Global Modals */}
        <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
        <PrivacyModal isOpen={showPrivacy} onClose={() => setShowPrivacy(false)} />
        <LexiconSelectionLookup
          hasLexiconAccess={hasLexiconAccess}
          isGuest={isGuest}
          currentPage={currentPage}
          onUpgradeRequest={(feature) => setPremiumModal({ isOpen: true, feature })}
          onPromptLogin={() => setShowEnterSanctuaryModal(true)}
          onOpenGlossary={() => navigateToPage('glossary', 'Lexicon Glossary')}
        />
        
        {/* How To Video Modal */}
        <AnimatePresence>
          {showHowTo && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowHowTo(false)}
                className="absolute inset-0 bg-bg-primary/95 backdrop-blur-xl"
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-5xl bg-ui-card rounded-3xl overflow-hidden shadow-2xl border border-ui-border"
              >
                <div className="p-4 border-b border-ui-border flex items-center justify-between bg-ui-sidebar/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center text-accent">
                      <Video className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-serif font-bold text-text-primary">XeJesUs App Tour</h3>
                      <p className="text-xs text-text-secondary uppercase tracking-widest font-bold">Guided Sanctuary Orientation</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowHowTo(false)}
                    className="w-10 h-10 rounded-full hover:bg-accent/10 flex items-center justify-center text-text-secondary hover:text-accent transition-all"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                <div className="aspect-video bg-black relative">
                  <iframe 
                    width="100%" 
                    height="100%" 
                    src="https://www.youtube.com/embed/B2auVBhpcjU?autoplay=1" 
                    title="YouTube video player" 
                    frameBorder="0" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                    allowFullScreen
                    className="w-full h-full"
                  ></iframe>
                </div>
                <div className="p-4 bg-ui-sidebar/30 text-center">
                  <p className="text-xs text-text-secondary font-serif italic">Discover how to travel through the text to discover Jesus' true intentions.</p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <PremiumOverlay 
          isOpen={premiumModal.isOpen} 
          onClose={() => setPremiumModal({ ...premiumModal, isOpen: false })} 
          featureName={premiumModal.feature} 
        />
        <Chatbot 
          userProfile={userProfile} 
          openSignal={openChatbotSignal} 
          onUpdateProfile={(updated) => setUserProfile(updated)}
        />

        {/* Dynamic Code Version Upgrade Prompt */}
        <VersionUpgradeModal 
          isOpen={showUpgradeModal} 
          versionStatus={versionStatus} 
          onUpgradeNow={handleUpgradeNow} 
          onUpgradeLater={handleUpgradeLater} 
          isUpgrading={isUpgrading} 
        />

        {/* Guest Mode: Enter the Sanctuary Modal */}
        <AnimatePresence>
          {showEnterSanctuaryModal && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowEnterSanctuaryModal(false)}
                className="absolute inset-0 bg-bg-primary/95 backdrop-blur-xl"
              />
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative bg-ui-card p-6 sm:p-8 rounded-[2.5rem] shadow-2xl border-2 border-amber-500/40 max-w-lg w-full overflow-hidden text-center z-10"
              >
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-accent to-amber-500"></div>

                <div className="w-16 h-16 bg-amber-500/15 text-amber-500 rounded-3xl flex items-center justify-center mx-auto mb-5 border border-amber-500/30 shadow-inner">
                  <Lock className="w-8 h-8" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 text-[10px] font-sans font-black uppercase tracking-widest mb-3">
                  <span>Guest Test Drive • Read-Only Sanctuary</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-serif font-bold text-text-primary italic mb-3">
                  Enter the Sanctuary
                </h3>

                <p className="text-sm font-serif italic text-text-primary leading-relaxed mb-6 font-medium">
                  The Test Drive is in <span className="font-bold text-amber-500 not-italic">Read-Only Mode</span>. Please login and <span className="font-bold text-accent not-italic">Enter the Sanctuary</span> in order to Seek the meanings of God's Word and generate personalized exegeses.
                </p>

                <div className="bg-ui-sidebar/60 p-4 rounded-2xl border border-ui-border space-y-2.5 mb-6 text-left">
                  <p className="text-[10px] font-sans font-bold uppercase tracking-widest text-text-secondary">What Guest Test Drive Offers:</p>
                  <ul className="text-xs font-serif text-text-primary space-y-1.5 list-disc list-inside">
                    <li>Explore pre-loaded exegeses (John 11:35 & John 21:11)</li>
                    <li>Listen to authentic Saved Chat Sessions with scholar voices</li>
                    <li>Audition & customize male and female Scholar Voice presets</li>
                  </ul>
                </div>

                <div className="space-y-3">
                  <button 
                    onClick={() => {
                      setShowEnterSanctuaryModal(false);
                      handleLogin();
                    }}
                    className="w-full py-4 px-6 bg-accent hover:opacity-95 text-bg-primary rounded-2xl font-sans font-bold text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 shadow-lg cursor-pointer active:scale-95"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Enter the Sanctuary (Login with Google)</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        setShowEnterSanctuaryModal(false);
                        setCurrentPage('saved-chats');
                      }}
                      className="flex-1 py-3 px-4 bg-ui-sidebar hover:bg-accent/10 text-accent border border-ui-border rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all"
                    >
                      Listen to Saved Chats
                    </button>
                    <button 
                      onClick={() => setShowEnterSanctuaryModal(false)}
                      className="py-3 px-4 text-text-secondary hover:text-text-primary font-sans font-bold text-xs uppercase tracking-wider transition-all"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {/* Tutee Role Restriction Modal */}
          {showTuteeRestrictedModal && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowTuteeRestrictedModal(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-md"
              />
              <motion.div 
                initial={{ scale: 0.95, opacity: 0, y: 15 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 15 }}
                className="relative z-10 max-w-md w-full bg-ui-card border-2 border-purple-500/30 rounded-[2.5rem] p-6 md:p-8 shadow-2xl text-center overflow-hidden"
              >
                <div className="w-16 h-16 rounded-3xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center mx-auto mb-5 text-purple-600 dark:text-purple-400 shadow-inner">
                  <GraduationCap className="w-9 h-9" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-[10px] font-sans font-black uppercase tracking-wider text-purple-600 dark:text-purple-300 mb-3">
                  Tutee Pilgrim Role
                </div>

                <h3 className="text-2xl font-serif font-bold italic text-text-primary mb-2">
                  Sanctuary Guided Boundary
                </h3>

                <p className="text-xs text-text-secondary leading-relaxed font-medium mb-6">
                  The <strong className="text-text-primary">Tutee role</strong> is specifically dedicated to guided scriptural study. Direct <strong className="text-text-primary">"Seek the Word"</strong> inquiry generation is reserved for mentors and full pilgrims.
                </p>

                <div className="p-4 rounded-2xl bg-ui-sidebar/80 border border-ui-border text-left mb-6 space-y-2">
                  <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    Your Granted Sanctuary Access:
                  </p>
                  <ul className="text-xs text-text-primary space-y-1.5 font-medium">
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>Shared Seekings:</strong> View exegeses shared with you</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>My Study Groups:</strong> Circle discussions & communal study</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>Saved Chat Sessions:</strong> Scholar voice dialogues</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>Reports Menu:</strong> Exegesis reports & summaries</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>Lexicon Glossary:</strong> Original language cross-references</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                      <span><strong>Sanctuary Settings:</strong> Profile, Scholar voices & canonical Bible</span>
                    </li>
                  </ul>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button 
                    onClick={() => {
                      setShowTuteeRestrictedModal(false);
                      setCurrentPage('dashboard');
                    }}
                    className="flex-1 py-3 px-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Go to Shared Seekings
                  </button>
                  <button 
                    onClick={() => {
                      setShowTuteeRestrictedModal(false);
                      setCurrentPage('groups');
                    }}
                    className="py-3 px-4 bg-ui-sidebar hover:bg-accent/10 text-text-primary rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all border border-ui-border active:scale-95 cursor-pointer"
                  >
                    Open Study Groups
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 bg-ui-sidebar/80 backdrop-blur-xl text-text-primary flex items-center justify-center gap-8 px-8 py-3 rounded-2xl border border-ui-border z-50 shadow-2xl">
        <button onClick={() => setCurrentPage('dashboard')} className={cn("p-2 transition-colors", currentPage === 'dashboard' ? "text-accent" : "text-text-secondary")}>
          <Home className="w-7 h-7" />
        </button>
        <button 
          onClick={() => {
            if (isTutee) {
              setShowTuteeRestrictedModal(true);
            } else if (isGuest) {
              setShowEnterSanctuaryModal(true);
            } else {
              setCurrentPage('inquiry');
            }
          }} 
          className={cn("p-2 transition-colors relative", currentPage === 'inquiry' ? "text-accent" : "text-text-secondary")}
          title={isTutee ? "Seek the Word (Guided Role)" : isGuest ? "Seek the Word (Login Required)" : "Seek the Word"}
        >
          {isTutee ? (
            <div className="relative">
              <Search className="w-7 h-7 opacity-40" />
              <Lock className="w-3.5 h-3.5 text-purple-500 absolute -bottom-1 -right-1" />
            </div>
          ) : (
            <Search className="w-7 h-7" />
          )}
          {isGuest && (
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 rounded-full flex items-center justify-center text-[8px] font-bold text-bg-primary">
              !
            </span>
          )}
        </button>
        <button 
          onClick={() => setShowMobileMenu(true)} 
          className={cn("p-2 transition-colors relative", showMobileMenu ? "text-accent" : "text-text-secondary")}
        >
          <Menu className="w-7 h-7" />
          {showHelpPointer && <div className="absolute top-1 right-1 w-2.5 h-2.5 bg-accent rounded-full animate-ping" />}
        </button>
      </div>

      {/* Mobile Full Menu Modal */}
      <AnimatePresence>
        {showMobileMenu && (
          <div className="fixed inset-0 z-[100] md:hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileMenu(false)}
              className="absolute inset-0 bg-bg-primary/95 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute bottom-0 left-0 right-0 bg-ui-sidebar rounded-t-[3rem] border-t border-ui-border shadow-2xl overflow-hidden"
            >
              <div className="p-8 pb-12">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-4">
                    <img src={user?.photoURL || ''} alt="" className="w-12 h-12 rounded-full border border-ui-border" referrerPolicy="no-referrer" />
                    <div>
                      <p className="font-serif font-bold text-text-primary italic">{user?.displayName}</p>
                      <p className="text-[10px] text-text-secondary uppercase tracking-widest">{user?.email}</p>
                    </div>
                  </div>
                  <button onClick={() => setShowMobileMenu(false)} className="w-10 h-10 rounded-full bg-ui-card flex items-center justify-center text-text-secondary">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-8">
                  {isTutee ? (
                    <>
                      <button 
                        onClick={() => navigateToPage('dashboard', 'Shared Seekings')}
                        className="flex flex-col items-center justify-center p-6 bg-purple-500/10 rounded-2xl border border-purple-500/30 gap-3 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 transition-all col-span-2 shadow-sm"
                      >
                        <Share2 className="w-6 h-6 text-purple-500" />
                        <span className="text-xs font-sans font-bold uppercase tracking-widest text-text-primary flex items-center gap-1.5">
                          <GraduationCap className="w-3.5 h-3.5 text-purple-500" />
                          Shared Seekings (Guided Library)
                        </span>
                      </button>
                      <button 
                        onClick={() => navigateToPage('groups', 'My Study Groups')}
                        className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-text-primary hover:text-accent transition-all col-span-2 shadow-sm"
                      >
                        <Users className="w-6 h-6 text-accent" />
                        <span className="text-xs font-sans font-bold uppercase tracking-widest text-text-primary">My Study Groups</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button 
                        onClick={() => navigateToPage('then-vs-now', 'Then vs Now')}
                        className="flex flex-col items-center justify-center p-5 bg-accent/10 rounded-2xl border border-accent/30 gap-2.5 text-accent hover:bg-accent/20 transition-all shadow-sm"
                      >
                        <Compass className="w-6 h-6 text-accent" />
                        <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-text-primary flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                          Then vs Now
                        </span>
                      </button>
                      <button 
                        onClick={() => navigateToPage('cue-cards', 'Cue Cards')}
                        className="flex flex-col items-center justify-center p-5 bg-accent/10 rounded-2xl border border-accent/30 gap-2.5 text-accent hover:bg-accent/20 transition-all shadow-sm"
                      >
                        <Layers className="w-6 h-6 text-accent" />
                        <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-text-primary flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                          Cue Cards
                        </span>
                      </button>
                    </>
                  )}
                  <button 
                    onClick={openSavedChatSessions}
                    className="flex flex-col items-center justify-center p-6 bg-accent/5 rounded-2xl border border-accent/20 gap-3 text-accent hover:bg-accent/10 transition-all col-span-2"
                  >
                    <History className="w-6 h-6 text-accent" />
                    <span className="text-xs font-sans font-bold uppercase tracking-widest text-text-primary">Saved Chat Sessions</span>
                  </button>
                  <button 
                    onClick={() => navigateToPage('reports', 'Reports Menu')}
                    className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-text-secondary hover:text-accent transition-all"
                  >
                    <FileText className="w-6 h-6" />
                    <span className="text-[10px] font-sans font-bold uppercase tracking-widest flex items-center gap-1">
                      {!isTutee && <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0" />}
                      Reports
                    </span>
                  </button>
                  <button 
                    onClick={() => navigateToPage('glossary', 'Lexicon Glossary')}
                    className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-text-secondary hover:text-accent transition-all"
                  >
                    <GraduationCap className="w-6 h-6" />
                    <span className="text-[10px] font-sans font-bold uppercase tracking-widest flex items-center gap-1">
                      {!isTutee && <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0" />}
                      Glossary
                    </span>
                  </button>
                  <button 
                    onClick={() => navigateToPage('settings', 'Sanctuary Settings')}
                    className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-text-secondary hover:text-accent transition-all col-span-2"
                  >
                    <SettingsIcon className="w-6 h-6" />
                    <span className="text-[10px] font-sans font-bold uppercase tracking-widest">Settings</span>
                  </button>
                  <button 
                    onClick={() => {
                      toggleTheme();
                      setShowMobileMenu(false);
                    }}
                    className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-text-secondary hover:text-accent transition-all"
                  >
                    {theme === 'modern' ? <Moon className="w-6 h-6" /> : <Sun className="w-6 h-6" />}
                    <span className="text-[10px] font-sans font-bold uppercase tracking-widest">Theme</span>
                  </button>
                  <button 
                    onClick={() => {
                      setShowHelp(true);
                      setShowHelpPointer(false);
                      setShowMobileMenu(false);
                    }}
                    className="flex flex-col items-center justify-center p-6 bg-ui-card rounded-2xl border border-ui-border gap-3 text-accent transition-all shadow-sm"
                  >
                    <HelpCircle className="w-6 h-6" />
                    <span className="text-[10px] font-sans font-bold uppercase tracking-widest">How to Use</span>
                    {showHelpPointer && (
                      <motion.div 
                        animate={{ scale: [1, 1.2, 1] }} 
                        transition={{ repeat: Infinity, duration: 1 }}
                        className="absolute top-2 right-2 w-3 h-3 bg-accent rounded-full" 
                      />
                    )}
                  </button>
                </div>

                {isAdmin && (
                  <button 
                    onClick={() => navigateToPage('admin', 'Admin Cabinet')}
                    className="w-full flex items-center justify-center gap-3 p-5 bg-accent/5 text-accent border border-accent/10 rounded-2xl mb-4 transition-all relative"
                  >
                    <Shield className="w-5 h-5" />
                    <span className="text-xs font-sans font-bold uppercase tracking-[0.2em]">Admin Cabinet</span>
                    {maintenanceConfig?.enabled && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500 text-bg-primary text-[9px] font-black animate-pulse shadow-sm">
                        MAINT ACTIVE
                      </span>
                    )}
                  </button>
                )}

                <div className="flex items-center justify-center gap-3 py-2 mb-4 text-xs font-sans font-bold text-text-primary uppercase tracking-widest border-t border-ui-border/50 pt-4">
                  <button onClick={() => navigateToPage('privacy', 'Privacy Policy')} className="hover:text-accent transition-colors">Privacy Policy</button>
                  <span className="opacity-50">•</span>
                  <button onClick={() => navigateToPage('terms', 'Terms of Use')} className="hover:text-accent transition-colors">Terms of Use</button>
                </div>

                <button 
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-3 p-5 bg-red-500/5 text-red-500 border border-red-500/10 rounded-2xl transition-all"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="text-xs font-sans font-bold uppercase tracking-[0.2em]">Depart Sanctuary</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
