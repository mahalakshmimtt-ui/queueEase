import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { formatDateKey } from '../lib/queueEngine';
import type {
  AppointmentRecord,
  AppRoute,
  DailyStat,
  NotificationRecord,
  QueueBoardItem,
  ServiceCentre,
  ServiceDepartment,
  TokenRecord,
  UserProfile,
} from '../types/queue';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AppContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  online: boolean;
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isStaff: boolean;
  loadingData: boolean;
  centres: ServiceCentre[];
  activeCentre: ServiceCentre | null;
  services: ServiceDepartment[];
  queueBoard: QueueBoardItem[];
  myTokens: TokenRecord[];
  myAppointments: AppointmentRecord[];
  notifications: NotificationRecord[];
  unreadCount: number;
  allTokens: TokenRecord[];
  allAppointments: AppointmentRecord[];
  dailyStats: DailyStat[];
  selectedServiceId: string;
  setSelectedServiceId: (id: string) => void;
  toasts: ToastItem[];
  showToast: (message: string, variant?: ToastItem['variant']) => void;
  dismissToast: (id: string) => void;
  signInWithGoogle: () => Promise<UserProfile>;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerWithEmail: (name: string, email: string, password: string, phone?: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshRoleFlags: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const VALID_ROUTES: AppRoute[] = [
  'landing',
  'login',
  'register',
  'staff-login',
  'display',
  'visitor-dashboard',
  'book-appointment',
  'generate-token',
  'live-tracking',
  'history',
  'notifications',
  'staff-dashboard',
  'queue-management',
  'analytics',
  'settings',
];

function getInitialRoute(): AppRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as AppRoute;
  return VALID_ROUTES.includes(raw) ? raw : 'landing';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('queueease-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [online, setOnline] = useState<boolean>(navigator.onLine);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);

  const [centres, setCentres] = useState<ServiceCentre[]>([]);
  const [services, setServices] = useState<ServiceDepartment[]>([]);
  const [queueBoard, setQueueBoard] = useState<QueueBoardItem[]>([]);
  const [myTokens, setMyTokens] = useState<TokenRecord[]>([]);
  const [myAppointments, setMyAppointments] = useState<AppointmentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [allTokens, setAllTokens] = useState<TokenRecord[]>([]);
  const [allAppointments, setAllAppointments] = useState<AppointmentRecord[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('general-consultation');
  const [loadingData, setLoadingData] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const todayKey = useMemo(() => formatDateKey(), []);

  const showToast = useCallback((message: string, variant: ToastItem['variant'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const hash = next === 'landing' ? '' : `#/${next}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash || window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleHash = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', handleHash);
    window.addEventListener('popstate', handleHash);
    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('popstate', handleHash);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('queueease-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((v) => !v), []);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    testConnection().then((ok) => {
      if (!ok) setOnline(false);
    });
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const resolveRoles = useCallback(async (u: User): Promise<{ admin: boolean; staff: boolean }> => {
    let admin = false;
    let staff = false;
    if (u.emailVerified && u.email === BOOTSTRAPPED_ADMIN_EMAIL) {
      admin = true;
      staff = true;
    }
    try {
      if (!admin) {
        const adminSnap = await getDoc(doc(db, 'admins', u.uid));
        if (adminSnap.exists()) {
          admin = true;
          staff = true;
        }
      }
      if (!staff) {
        const staffSnap = await getDoc(doc(db, 'staff', u.uid));
        if (staffSnap.exists()) {
          staff = true;
        }
      }
    } catch {
      // Ignore role lookup errors for standard visitors
    }
    setIsAdmin(admin);
    setIsStaff(staff);
    return { admin, staff };
  }, []);

  const ensureUserProfile = useCallback(
    async (u: User, overrideName?: string, phone?: string): Promise<UserProfile> => {
      const roles = await resolveRoles(u);
      const userRef = doc(db, 'users', u.uid);
      const existingSnap = await getDoc(userRef);

      if (existingSnap.exists()) {
        const data = existingSnap.data() as UserProfile;
        setProfile(data);
        return data;
      }

      const role = roles.admin ? 'admin' : roles.staff ? 'staff' : 'visitor';
      const displayName = (overrideName || u.displayName || u.email?.split('@')[0] || 'Visitor')
        .trim()
        .slice(0, 100);
      const payload: Record<string, unknown> = {
        userId: u.uid,
        name: displayName,
        email: (u.email || '').slice(0, 160),
        role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (phone?.trim()) {
        payload.phone = phone.trim().slice(0, 32);
      }

      try {
        await setDoc(userRef, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${u.uid}`);
      }

      const freshSnap = await getDoc(userRef);
      const created = freshSnap.data() as UserProfile;
      setProfile(created);
      return created;
    },
    [resolveRoles],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setIsAdmin(false);
        setIsStaff(false);
        setMyTokens([]);
        setMyAppointments([]);
        setNotifications([]);
        setAllTokens([]);
        setAllAppointments([]);
        setDailyStats([]);
        setAuthReady(true);
        return;
      }

      try {
        await resolveRoles(nextUser);
        const snap = await getDoc(doc(db, 'users', nextUser.uid));
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          await ensureUserProfile(nextUser);
        }
      } catch (err) {
        console.warn('Profile hydration warning:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [ensureUserProfile, resolveRoles]);

  // Public listeners: active centres, services, and PII-free queue board
  useEffect(() => {
    const unsubCentres = onSnapshot(
      query(collection(db, 'centres'), where('isActive', '==', true), limit(10)),
      (snap) => {
        setCentres(snap.docs.map((d) => d.data() as ServiceCentre));
        setLoadingData(false);
      },
      (err) => {
        setLoadingData(false);
        console.warn('Centres listener error:', err);
      },
    );

    const unsubServices = onSnapshot(
      query(collection(db, 'services'), where('isActive', '==', true), limit(20)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ServiceDepartment)
          .sort((a, b) => a.prefix.localeCompare(b.prefix));
        setServices(list);
        if (list.length > 0 && !list.some((s) => s.serviceId === selectedServiceId)) {
          setSelectedServiceId(list[0].serviceId);
        }
      },
      (err) => console.warn('Services listener error:', err),
    );

    const unsubBoard = onSnapshot(
      query(collection(db, 'queueBoard'), where('dateKey', '==', todayKey), limit(150)),
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as QueueBoardItem)
          .sort((a, b) => a.seqNumber - b.seqNumber);
        setQueueBoard(items);
      },
      (err) => console.warn('Queue board listener error:', err),
    );

    return () => {
      unsubCentres();
      unsubServices();
      unsubBoard();
    };
  }, [todayKey, selectedServiceId]);

  // Private visitor listeners
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubMyTokens = onSnapshot(
      query(collection(db, 'tokens'), where('visitorId', '==', uid), limit(60)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TokenRecord)
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setMyTokens(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tokens'),
    );

    const unsubMyAppts = onSnapshot(
      query(collection(db, 'appointments'), where('visitorId', '==', uid), limit(60)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AppointmentRecord)
          .sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate));
        setMyAppointments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'appointments'),
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as NotificationRecord)
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    return () => {
      unsubMyTokens();
      unsubMyAppts();
      unsubNotifs();
    };
  }, [authReady, uid]);

  // Staff-only real-time listeners
  useEffect(() => {
    if (!authReady || !uid || !isStaff) return;

    const unsubAllTokens = onSnapshot(
      query(collection(db, 'tokens'), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as TokenRecord)
          .sort((a, b) => {
            if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
            return a.seqNumber - b.seqNumber;
          });
        setAllTokens(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tokens'),
    );

    const unsubAllAppts = onSnapshot(
      query(collection(db, 'appointments'), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AppointmentRecord)
          .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate));
        setAllAppointments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'appointments'),
    );

    const unsubStats = onSnapshot(
      query(collection(db, 'dailyStats'), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as DailyStat)
          .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
        setDailyStats(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dailyStats'),
    );

    return () => {
      unsubAllTokens();
      unsubAllAppts();
      unsubStats();
    };
  }, [authReady, uid, isStaff]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    return ensureUserProfile(cred.user);
  }, [ensureUserProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return ensureUserProfile(cred.user);
    },
    [ensureUserProfile],
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string, phone?: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      return ensureUserProfile(cred.user, name, phone);
    },
    [ensureUserProfile],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    navigate('landing');
    showToast('You have been signed out.', 'info');
  }, [navigate, showToast]);

  const refreshRoleFlags = useCallback(async () => {
    if (auth.currentUser) {
      await resolveRoles(auth.currentUser);
    }
  }, [resolveRoles]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const activeCentre = centres[0] || null;

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      navigate,
      darkMode,
      toggleDarkMode,
      online,
      authReady,
      user,
      profile,
      isAdmin,
      isStaff,
      loadingData,
      centres,
      activeCentre,
      services,
      queueBoard,
      myTokens,
      myAppointments,
      notifications,
      unreadCount,
      allTokens,
      allAppointments,
      dailyStats,
      selectedServiceId,
      setSelectedServiceId,
      toasts,
      showToast,
      dismissToast,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      logout,
      refreshRoleFlags,
    }),
    [
      route,
      navigate,
      darkMode,
      toggleDarkMode,
      online,
      authReady,
      user,
      profile,
      isAdmin,
      isStaff,
      loadingData,
      centres,
      activeCentre,
      services,
      queueBoard,
      myTokens,
      myAppointments,
      notifications,
      unreadCount,
      allTokens,
      allAppointments,
      dailyStats,
      selectedServiceId,
      toasts,
      showToast,
      dismissToast,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      logout,
      refreshRoleFlags,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
