/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  MapPin, 
  Wifi, 
  Coffee, 
  Wind, 
  Waves, 
  Shield, 
  Phone, 
  Mail, 
  Instagram, 
  Facebook,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  CreditCard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, addDays, isSameDay, isWithinInterval, startOfDay, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Components
import { Carousel } from './components/Carousel';

// Firebase imports
import { auth, db } from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  where, 
  getDocs,
  Timestamp,
  doc,
  setDoc,
  getDocFromServer,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';

// --- Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
interface Chalet {
  id: string;
  name: string;
  description: string;
  pricePerNight: number;
  location: string;
  amenities: string[];
  images: string[];
  video?: string;
}

interface Booking {
  id: string;
  userId: string;
  startDate: Date;
  endDate: Date;
  totalPrice: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'blocked';
  customerName: string;
  paymentStatus: 'unpaid' | 'paid';
  customerEmail?: string;
  customerPhone?: string;
}

interface Pricing {
  id: string;
  chaletId: string;
  date: string; // YYYY-MM-DD
  price: number;
}

interface Review {
  id: string;
  userId: string;
  userName: string;
  userPhoto: string;
  chaletId: string;
  rating: number;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
}

type Language = 'fr' | 'en' | 'ar';

const TRANSLATIONS = {
  fr: {
    gallery: "Galerie",
    details: "Détails",
    booking: "Réservation",
    contact: "Contact",
    my_bookings: "Mes Séjours",
    admin: "Admin",
    logout: "Déconnexion",
    login: "Connexion",
    back_to_site: "Retour au site",
    admin_dashboard: "Tableau de Bord Admin",
    welcome: "Bienvenue au Berry Paradise",
    subtitle: "Une évasion idyllique au cœur de la nature",
    book_now: "Réserver maintenant",
    discover: "Découvrir le chalet",
    amenities: "Équipements & Services",
    location: "Emplacement Privilégié",
    reviews: "Avis de nos voyageurs",
    leave_review: "Laisser un avis",
    no_reviews: "Aucun avis pour le moment.",
    stats: "Statistiques",
    pricing_calendar: "Tarification & Calendrier",
    reservations: "Réservations",
    total_revenue: "Revenu Total",
    confirmed: "Confirmées",
    pending: "En Attente",
    cancelled: "Annulées",
    blocked: "Bloquées",
    occupancy_rate: "Taux d'occupation",
    monthly_revenue: "Revenu Mensuel",
    nights: "nuits",
    total: "Total",
    confirm_booking: "Confirmer la réservation",
    payment: "Paiement",
    success: "Succès !",
    booking_confirmed: "Votre réservation a été enregistrée avec succès.",
    step_dates: "Dates",
    step_details: "Détails",
    step_payment: "Paiement",
    customer_name: "Nom complet",
    customer_email: "Email",
    customer_phone: "Téléphone",
    price_per_night: "TND / nuit",
    total_price: "Prix Total",
    select_dates: "Sélectionner vos dates",
    availability: "Disponibilité",
    amenity_wifi: "WiFi Haut Débit",
    amenity_pool: "Piscine Privée",
    amenity_garden: "Jardin de Mûriers",
    amenity_kitchen: "Cuisine Équipée",
    amenity_view: "Vue Panoramique",
    amenity_fruits: "Cueillette de Fruits",
    review_submitted: "Avis envoyé pour modération. Merci !",
    approve: "Approuver",
    reject: "Rejeter",
    delete: "Supprimer",
    manage_reviews: "Modération des Avis",
    occupancy_chart: "Taux d'Occupation (%)",
    revenue_chart: "Revenu Mensuel (TND)",
  },
  en: {
    gallery: "Gallery",
    details: "Details",
    booking: "Booking",
    contact: "Contact",
    my_bookings: "My Stays",
    admin: "Admin",
    logout: "Logout",
    login: "Login",
    back_to_site: "Back to site",
    admin_dashboard: "Admin Dashboard",
    welcome: "Welcome to Berry Paradise",
    subtitle: "An idyllic escape in the heart of nature",
    book_now: "Book Now",
    discover: "Discover the chalet",
    amenities: "Amenities & Services",
    location: "Prime Location",
    reviews: "Guest Reviews",
    leave_review: "Leave a review",
    no_reviews: "No reviews yet.",
    stats: "Statistics",
    pricing_calendar: "Pricing & Calendar",
    reservations: "Reservations",
    total_revenue: "Total Revenue",
    confirmed: "Confirmed",
    pending: "Pending",
    cancelled: "Cancelled",
    blocked: "Blocked",
    occupancy_rate: "Occupancy Rate",
    monthly_revenue: "Monthly Revenue",
    nights: "nights",
    total: "Total",
    confirm_booking: "Confirm Booking",
    payment: "Payment",
    success: "Success!",
    booking_confirmed: "Your reservation has been successfully registered.",
    step_dates: "Dates",
    step_details: "Details",
    step_payment: "Payment",
    customer_name: "Full Name",
    customer_email: "Email",
    customer_phone: "Phone",
    price_per_night: "TND / night",
    total_price: "Total Price",
    select_dates: "Select your dates",
    availability: "Availability",
    amenity_wifi: "High Speed WiFi",
    amenity_pool: "Private Pool",
    amenity_garden: "Mulberry Garden",
    amenity_kitchen: "Equipped Kitchen",
    amenity_view: "Panoramic View",
    amenity_fruits: "Fruit Picking",
    review_submitted: "Review submitted for moderation. Thank you!",
    approve: "Approve",
    reject: "Reject",
    delete: "Delete",
    manage_reviews: "Review Moderation",
    occupancy_chart: "Occupancy Rate (%)",
    revenue_chart: "Monthly Revenue (TND)",
  },
  ar: {
    gallery: "المعرض",
    details: "التفاصيل",
    booking: "الحجز",
    contact: "اتصل بنا",
    my_bookings: "إقاماتي",
    admin: "الإدارة",
    logout: "تسجيل الخروج",
    login: "تسجيل الدخول",
    back_to_site: "العودة للموقع",
    admin_dashboard: "لوحة تحكم الإدارة",
    welcome: "مرحباً بكم في بيري بارادايس",
    subtitle: "هروب مثالي في قلب الطبيعة",
    book_now: "احجز الآن",
    discover: "اكتشف الشاليه",
    amenities: "المرافق والخدمات",
    location: "موقع متميز",
    reviews: "آراء ضيوفنا",
    leave_review: "اترك تقييماً",
    no_reviews: "لا توجد تقييمات بعد.",
    stats: "الإحصائيات",
    pricing_calendar: "الأسعار والتقويم",
    reservations: "الحجوزات",
    total_revenue: "إجمالي الدخل",
    confirmed: "مؤكد",
    pending: "قيد الانتظار",
    cancelled: "ملغى",
    blocked: "محجوز",
    occupancy_rate: "نسبة الإشغال",
    monthly_revenue: "الدخل الشهري",
    nights: "ليالي",
    total: "المجموع",
    confirm_booking: "تأكيد الحجز",
    payment: "الدفع",
    success: "تم بنجاح!",
    booking_confirmed: "تم تسجيل حجزك بنجاح.",
    step_dates: "التواريخ",
    step_details: "التفاصيل",
    step_payment: "الدفع",
    customer_name: "الاسم الكامل",
    customer_email: "البريد الإلكتروني",
    customer_phone: "الهاتف",
    price_per_night: "د.ت / ليلة",
    total_price: "السعر الإجمالي",
    select_dates: "اختر التواريخ",
    availability: "التوفر",
    amenity_wifi: "واي فاي سريع",
    amenity_pool: "مسبح خاص",
    amenity_garden: "حديقة توت",
    amenity_kitchen: "مطبخ مجهز",
    amenity_view: "إطلالة بانورامية",
    amenity_fruits: "قطف الثمار",
    review_submitted: "تم إرسال التقييم للمراجعة. شكراً لك!",
    approve: "موافقة",
    reject: "رفض",
    delete: "حذف",
    manage_reviews: "إدارة التقييمات",
    occupancy_chart: "معدل الإشغال (%)",
    revenue_chart: "الإيرادات الشهرية (د.ت)",
  }
};

// --- Mock Data (Fallback if DB empty) ---
const DEFAULT_CHALET: Chalet = {
  id: 'chalet-1',
  name: "Berry Paradise دار التوتة",
  description: "Une évasion idyllique au cœur de la nature à El Maamoura, Nabeul, où le charme rustique rencontre le luxe moderne. Profitez de la tranquillité de notre jardin de mûriers et de l'hospitalité chaleureuse de Berry Paradise. Un sanctuaire parfait pour se ressourcer en famille ou entre amis.",
  pricePerNight: 550,
  location: "Daroufa El Maamoura, Nabeul",
  amenities: ["WiFi Haut Débit", "Piscine Privée", "Jardin de Mûriers", "Cuisine Équipée", "Vue Panoramique", "Cueillette de Fruits"],
  images: [
    "/media/494694227_590082167425497_9197555507877450924_n.jpg",
    "/media/499546360_17848308810470833_7360479557755700735_n.jpg",
    "/media/499668066_17848308690470833_6197599007226254759_n.jpg",
    "/media/499817868_17848308753470833_6638987461381742452_n.jpg",
    "/media/499866443_17848308861470833_2367576343395007830_n.jpg",
    "/media/500160629_17848308726470833_1933985032585817880_n.jpg",
    "/media/500363579_17848572342470833_319318014693992604_n.jpg",
    "/media/503368495_17849996976470833_5265645176822708588_n.jpg",
    "/media/503764613_17849996949470833_9022264631986458552_n.jpg"
  ],
  video: "https://assets.mixkit.co/videos/preview/mixkit-forest-stream-in-the-sunlight-529-large.mp4"
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [currentView, setCurrentView] = useState<'home' | 'admin' | 'my-bookings'>('home');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pricing, setPricing] = useState<Pricing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [lang, setLang] = useState<Language>('fr');
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingStep, setBookingStep] = useState<'dates' | 'details' | 'payment' | 'success'>('dates');
  const [customerInfo, setCustomerInfo] = useState({ name: '', email: '', phone: '' });
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthLoading(false);
      if (u) {
        // Create user doc if not exists
        setDoc(doc(db, 'users', u.uid), {
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          role: u.email === 'mohamedaaamira@gmail.com' ? 'admin' : 'user'
        }, { merge: true });
      }
    });
    return () => unsubscribe();
  }, []);

  // Clear auth error after 5 seconds
  useEffect(() => {
    if (authError) {
      const timer = setTimeout(() => setAuthError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [authError]);

  // Bookings Listener - Only run when auth is ready
  useEffect(() => {
    if (isAuthLoading) return;

    // If user is admin, they can see all bookings
    // If user is logged in but not admin, they can only see their own bookings
    // If not logged in, they can't see any bookings (to avoid permission errors)
    if (!user) {
      setBookings([]);
      return;
    }

    // Note: To show availability to guests, we would need a public 'availability' collection
    // For now, we filter the query to match the security rules
    const isAdminUser = user.email === 'mohamedaaamira@gmail.com';
    const q = isAdminUser 
      ? query(collection(db, 'bookings'))
      : query(collection(db, 'bookings'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        startDate: (doc.data().startDate as Timestamp).toDate(),
        endDate: (doc.data().endDate as Timestamp).toDate(),
      })) as Booking[];
      setBookings(bData);
    }, (error) => {
      // Only log if it's not a common "user logged out" race condition
      if (auth.currentUser) {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      }
    });
    return () => unsubscribe();
  }, [user, isAuthLoading]);

  // Pricing Listener
  useEffect(() => {
    const q = query(collection(db, 'pricing'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const pData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Pricing[];
      setPricing(pData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'pricing');
    });
    return () => unsubscribe();
  }, []);

  // Reviews Listener
  useEffect(() => {
    const q = query(collection(db, 'reviews'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: (doc.data().createdAt as Timestamp).toDate()
      })) as Review[];
      setReviews(rData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    });
    return () => unsubscribe();
  }, []);

  // Connection Test
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();
  }, []);

  const isAdmin = useMemo(() => {
    return user?.email === 'mohamedaaamira@gmail.com';
  }, [user]);

  const t = TRANSLATIONS[lang];
  const isRTL = lang === 'ar';

  const toggleLang = (newLang: Language) => {
    setLang(newLang);
    document.documentElement.dir = newLang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = newLang;
  };

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === 'auth/popup-blocked') {
        setAuthError("Le popup a été bloqué par votre navigateur. Veuillez autoriser les popups pour ce site.");
      } else if (error.code === 'auth/cancelled-popup-request') {
        // Ignore this error as it's usually a race condition
        console.log("Popup request was cancelled.");
      } else if (error.code === 'auth/internal-error' || error.message?.includes('INTERNAL ASSERTION FAILED')) {
        setAuthError("Une erreur interne Firebase est survenue. Veuillez rafraîchir la page et réessayer.");
      } else {
        console.error("Login failed", error);
        setAuthError("La connexion a échoué. Veuillez réessayer.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const disabledDays = useMemo(() => {
    return bookings.map(b => ({
      from: b.startDate,
      to: b.endDate
    }));
  }, [bookings]);

  const totalPrice = useMemo(() => {
    if (selectedRange.from && selectedRange.to) {
      let total = 0;
      let currentDate = new Date(selectedRange.from);
      const endDate = new Date(selectedRange.to);

      while (currentDate < endDate) {
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        const customPrice = pricing.find(p => p.date === dateStr);
        total += customPrice ? customPrice.price : DEFAULT_CHALET.pricePerNight;
        currentDate = addDays(currentDate, 1);
      }
      return total;
    }
    return 0;
  }, [selectedRange, pricing]);

  const handleBookingSubmit = async () => {
    if (!user || !selectedRange.from || !selectedRange.to) return;

    try {
      await addDoc(collection(db, 'bookings'), {
        userId: user.uid,
        chaletId: DEFAULT_CHALET.id,
        startDate: Timestamp.fromDate(selectedRange.from),
        endDate: Timestamp.fromDate(selectedRange.to),
        totalPrice,
        status: 'confirmed',
        customerName: customerInfo.name || user.displayName,
        customerEmail: customerInfo.email || user.email,
        customerPhone: customerInfo.phone,
        paymentStatus: 'paid', // Simulated for now
        createdAt: Timestamp.now()
      });
      setBookingStep('success');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    }
  };

  const updateBookingStatus = async (bookingId: string, newStatus: Booking['status']) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: newStatus
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
    }
  };

  const deleteBooking = async (bookingId: string) => {
    try {
      await deleteDoc(doc(db, 'bookings', bookingId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bookings/${bookingId}`);
    }
  };

  const blockDates = async () => {
    if (!selectedRange.from || !selectedRange.to || !user) return;
    try {
      await addDoc(collection(db, 'bookings'), {
        userId: user.uid,
        chaletId: DEFAULT_CHALET.id,
        startDate: Timestamp.fromDate(selectedRange.from),
        endDate: Timestamp.fromDate(selectedRange.to),
        totalPrice: 0,
        status: 'blocked',
        customerName: 'ADMIN BLOCK',
        customerEmail: 'admin@chaletelhana.tn',
        customerPhone: 'N/A',
        paymentStatus: 'paid',
        createdAt: Timestamp.now()
      });
      setSelectedRange({ from: undefined, to: undefined });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    }
  };

  const setCustomPrice = async (price: number) => {
    if (!selectedRange.from || !selectedRange.to || !user) return;
    try {
      let currentDate = new Date(selectedRange.from);
      const endDate = new Date(selectedRange.to);

      const promises = [];
      while (currentDate <= endDate) {
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        const pricingId = `${DEFAULT_CHALET.id}_${dateStr}`;
        promises.push(setDoc(doc(db, 'pricing', pricingId), {
          chaletId: DEFAULT_CHALET.id,
          date: dateStr,
          price: price
        }, { merge: true }));
        currentDate = addDays(currentDate, 1);
      }
      await Promise.all(promises);
      setSelectedRange({ from: undefined, to: undefined });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'pricing');
    }
  };

  const submitReview = async (rating: number, comment: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'reviews'), {
        userId: user.uid,
        userName: user.displayName,
        userPhoto: user.photoURL,
        chaletId: DEFAULT_CHALET.id,
        rating,
        comment,
        status: 'pending',
        createdAt: Timestamp.now()
      });
      alert(t.review_submitted);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }
  };

  const updateReviewStatus = async (reviewId: string, status: Review['status']) => {
    try {
      await updateDoc(doc(db, 'reviews', reviewId), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
    }
  };

  const deleteReview = async (reviewId: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-[#2D241E] font-sans selection:bg-[#E6D5B8]">
      {/* Auth Error Toast */}
      <AnimatePresence>
        {authError && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] bg-red-600 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 text-sm font-medium"
          >
            <Shield size={18} />
            {authError}
            <button onClick={() => setAuthError(null)} className="ml-2 hover:opacity-70">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-[#E6D5B8]/30">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between" dir={isRTL ? 'rtl' : 'ltr'}>
          <div 
            className="flex items-center gap-2 cursor-pointer group" 
            onClick={() => setCurrentView('home')}
          >
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#5A5A40] overflow-hidden transition-transform group-hover:scale-110">
              <img src="/media/logo.jpg" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <span className="text-xl font-serif font-bold tracking-tight group-hover:text-[#5A5A40] transition-colors">Berry Paradise</span>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium uppercase tracking-widest">
            {currentView === 'home' ? (
              <>
                <a href="#gallery" className="hover:text-[#5A5A40] transition-colors">{t.gallery}</a>
                <a href="#details" className="hover:text-[#5A5A40] transition-colors">{t.details}</a>
                <a href="#booking" className="hover:text-[#5A5A40] transition-colors">{t.booking}</a>
                <a href="#contact" className="hover:text-[#5A5A40] transition-colors">{t.contact}</a>
                {user && (
                  <button 
                    onClick={() => setCurrentView('my-bookings')}
                    className="hover:text-[#5A5A40] transition-colors"
                  >
                    {t.my_bookings}
                  </button>
                )}
                {isAdmin && (
                  <button 
                    onClick={() => setCurrentView('admin')}
                    className="hover:text-[#5A5A40] transition-colors"
                  >
                    {t.admin}
                  </button>
                )}
              </>
            ) : (
              <>
                <button 
                  onClick={() => setCurrentView('home')}
                  className="hover:text-[#5A5A40] transition-colors"
                >
                  {t.back_to_site}
                </button>
                <span className="text-[#5A5A40] font-bold">
                  {currentView === 'admin' ? t.admin_dashboard : t.my_bookings}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            {/* Language Switcher */}
            <div className="hidden sm:flex items-center bg-[#5A5A40]/5 rounded-full p-1">
              {(['fr', 'en', 'ar'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => toggleLang(l)}
                  className={cn(
                    "px-3 py-1 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all",
                    lang === l ? "bg-[#5A5A40] text-white" : "text-[#5A5A40] hover:bg-[#5A5A40]/10"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>

            {user ? (
              <div className="flex items-center gap-3">
                <img src={user.photoURL || ''} alt="" className="w-8 h-8 rounded-full border border-[#E6D5B8]" referrerPolicy="no-referrer" />
                <button onClick={handleLogout} className="text-xs font-semibold uppercase tracking-wider opacity-60 hover:opacity-100 transition-opacity">{t.logout}</button>
              </div>
            ) : (
              <button onClick={handleLogin} className="bg-[#5A5A40] text-white px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-[#4A4A30] transition-all shadow-lg shadow-[#5A5A40]/20">{t.login}</button>
            )}
            <button className="md:hidden" onClick={() => setIsMenuOpen(!isMenuOpen)}>
              {isMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-white pt-24 px-6 md:hidden"
          >
            <div className="flex flex-col gap-8 text-2xl font-serif">
              <a href="#gallery" onClick={() => setIsMenuOpen(false)}>{t.gallery}</a>
              <a href="#details" onClick={() => setIsMenuOpen(false)}>{t.details}</a>
              <a href="#booking" onClick={() => setIsMenuOpen(false)}>{t.booking}</a>
              <a href="#contact" onClick={() => setIsMenuOpen(false)}>{t.contact}</a>
              {user && (
                <button 
                  onClick={() => {
                    setCurrentView('my-bookings');
                    setIsMenuOpen(false);
                  }}
                  className="text-left hover:text-[#5A5A40] transition-colors"
                >
                  {t.my_bookings}
                </button>
              )}
              {isAdmin && (
                <button 
                  onClick={() => {
                    setCurrentView('admin');
                    setIsMenuOpen(false);
                  }}
                  className="text-left hover:text-[#5A5A40] transition-colors"
                >
                  {t.admin}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      {currentView === 'home' ? (
        <>
          {/* Hero Section */}
          <section className="relative h-screen flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <img 
            src={DEFAULT_CHALET.images[0]} 
            alt="Chalet Exterior" 
            className="w-full h-full object-cover scale-105"
          />
          <div className="absolute inset-0 bg-black/30" />
        </div>
        
        <div className="relative z-10 text-center text-white px-6 max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <span className="inline-block px-4 py-1.5 bg-white/10 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-[0.3em] mb-6 border border-white/20">
              {t.welcome}
            </span>
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-serif font-bold mb-2 md:mb-4 leading-tight">
              {lang === 'ar' ? 'بيري بارادايس' : 'Berry Paradise'}
            </h1>
            <h2 className="text-xl sm:text-3xl md:text-5xl font-serif font-bold mb-6 md:mb-8 text-white/80">
              {lang === 'ar' ? 'دار التوتة' : 'دار التوتة'}
            </h2>
            <p className="text-base md:text-xl opacity-90 mb-8 md:mb-10 max-w-2xl mx-auto font-light leading-relaxed">
              {t.subtitle}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a href="#booking" className="w-full sm:w-auto bg-white text-[#2D241E] px-8 md:px-10 py-3 md:py-4 rounded-full font-bold hover:bg-[#FDFCF8] transition-all flex items-center justify-center gap-2 group">
                {t.book_now}
                <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </a>
              <a href="#gallery" className="w-full sm:w-auto bg-white/10 backdrop-blur-md text-white border border-white/30 px-8 md:px-10 py-3 md:py-4 rounded-full font-bold hover:bg-white/20 transition-all">
                {t.discover}
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats / Highlights */}
      <section className="py-12 md:py-20 bg-white border-b border-[#E6D5B8]/20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
          {[
            { label: "Capacité", value: "6 Personnes" },
            { label: "Chambres", value: "3 Suites" },
            { label: "Altitude", value: "850m" },
            { label: "Note Client", value: "4.9/5" }
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <p className="text-[10px] md:text-xs font-bold uppercase tracking-[0.2em] text-[#5A5A40] mb-2">{stat.label}</p>
              <p className="text-xl md:text-3xl font-serif font-bold">{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Video Section */}
      <section className="py-32 bg-black text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-24 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-8">Vivez l'Expérience Berry Paradise</h2>
            <p className="text-white/70 leading-relaxed mb-8">
              Découvrez la magie de notre domaine à travers cette immersion visuelle. 
              Le murmure du vent dans les mûriers, le chant des oiseaux et la sérénité absolue de nos montagnes.
            </p>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                <CheckCircle2 size={20} className="text-white" />
              </div>
              <p className="text-sm font-medium">Cadre Naturel Préservé</p>
            </div>
          </motion.div>
          
          <div className="relative rounded-[40px] overflow-hidden shadow-2xl aspect-video bg-white/5">
            <video 
              src={DEFAULT_CHALET.video}
              autoPlay 
              muted 
              loop 
              playsInline
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30">
                <div className="w-0 h-0 border-t-[10px] border-t-transparent border-l-[15px] border-l-white border-b-[10px] border-b-transparent ml-1" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section id="gallery" className="py-16 md:py-32 px-4 md:px-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-end mb-8 md:mb-16 gap-6 md:gap-8">
          <div className="max-w-xl">
            <h2 className="text-2xl md:text-5xl font-serif font-bold mb-4 md:mb-6">Un Sanctuaire de Sérénité</h2>
            <p className="text-[#5A5A40] leading-relaxed text-sm md:text-base">
              Chaque détail a été pensé pour créer une atmosphère chaleureuse et raffinée. 
              Des matériaux nobles, une lumière naturelle abondante et une vue imprenable sur chaque fenêtre.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 h-[350px] md:h-[600px] lg:h-[800px]">
          <div className="md:col-span-8 h-full">
            <Carousel images={DEFAULT_CHALET.images} />
          </div>
          <div className="hidden md:grid md:col-span-4 grid-rows-2 gap-6">
            <div className="overflow-hidden rounded-3xl group">
              <img 
                src={DEFAULT_CHALET.images[2]} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                alt="Interior 2"
              />
            </div>
            <div className="overflow-hidden rounded-3xl group">
              <img 
                src={DEFAULT_CHALET.images[3]} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                alt="Interior 3"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Details & Amenities */}
      <section id="details" className="py-16 md:py-32 bg-[#F5F5F0]">
        <div className="max-w-7xl mx-auto px-4 md:px-6 grid md:grid-cols-2 gap-12 md:gap-24 items-center">
          <div>
            <h2 className="text-2xl md:text-5xl font-serif font-bold mb-6 md:mb-10">Confort & Équipements</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
              {[
                { icon: <Wifi />, label: "WiFi Haut Débit", desc: "Fibre optique disponible" },
                { icon: <Waves />, label: "Piscine Privée", desc: "Chauffée toute l'année" },
                { icon: <Coffee />, label: "Petit Déjeuner", desc: "Produits locaux frais" },
                { icon: <Wind />, label: "Climatisation", desc: "Et chauffage central" },
                { icon: <Shield />, label: "Sécurité 24/7", desc: "Gardiennage et caméras" },
                { icon: <MapPin />, label: "Localisation", desc: "Cœur de la forêt" }
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-4 bg-white/50 p-4 md:p-6 rounded-2xl md:rounded-3xl border border-white/20">
                  <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-[#5A5A40] text-white flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm md:text-base">{item.label}</h4>
                    <p className="text-[10px] md:text-xs text-[#5A5A40]/60 uppercase tracking-widest">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="aspect-square rounded-2xl md:rounded-[40px] overflow-hidden shadow-2xl">
              <img 
                src="/media/499866443_17848308861470833_2367576343395007830_n.jpg" 
                alt="Lifestyle" 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 md:-bottom-10 -left-6 md:-left-10 bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-xl max-w-[200px] md:max-w-xs hidden sm:block">
              <div className="flex gap-1 text-yellow-500 mb-3 md:mb-4">
                {[1,2,3,4,5].map(i => <Star key={i} size={14} fill="currentColor" />)}
              </div>
              <p className="italic text-xs md:text-sm leading-relaxed mb-3 md:mb-4">
                "Un séjour magique. Le calme absolu et le confort du chalet sont exceptionnels. Nous reviendrons sans hésiter."
              </p>
              <p className="font-bold text-[10px] md:text-xs uppercase tracking-wider">— Sarah & Ahmed</p>
            </div>
          </div>
        </div>
      </section>

      {/* Booking Section */}
      <section id="booking" className="py-16 md:py-32 px-4 md:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 md:mb-20">
            <h2 className="text-2xl md:text-5xl font-serif font-bold mb-4 md:mb-6">Réservez Votre Séjour</h2>
            <p className="text-[#5A5A40] max-w-2xl mx-auto text-sm md:text-base">
              Vérifiez les disponibilités et réservez en quelques clics. 
              Paiement sécurisé via Flouci ou Konnect.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 md:gap-12 items-start">
            <div className="lg:col-span-2 bg-white p-4 md:p-8 rounded-2xl md:rounded-[32px] shadow-sm border border-[#E6D5B8]/30">
              <div className="flex flex-col md:flex-row gap-6 md:gap-8">
                <div className="flex-1">
                  <h3 className="text-base md:text-lg font-bold mb-4 md:mb-6 flex items-center gap-2">
                    <Calendar size={20} className="text-[#5A5A40]" />
                    Sélectionnez vos dates
                  </h3>
                  <div className="flex justify-center">
                    <DayPicker
                      mode="range"
                      selected={{ from: selectedRange.from, to: selectedRange.to }}
                      onSelect={(range) => setSelectedRange({ from: range?.from, to: range?.to })}
                      disabled={[{ before: new Date() }, ...disabledDays]}
                      className="mx-auto"
                      modifiersClassNames={{
                        selected: "bg-[#5A5A40] text-white",
                        range_start: "rounded-l-full",
                        range_end: "rounded-r-full",
                        range_middle: "bg-[#5A5A40]/10 text-[#5A5A40]"
                      }}
                    />
                  </div>
                </div>
                <div className="w-px bg-[#E6D5B8]/30 hidden md:block" />
                <div className="flex-1">
                  <h3 className="text-base md:text-lg font-bold mb-4 md:mb-6">Résumé de la sélection</h3>
                  <div className="space-y-4 md:space-y-6">
                    <div className="p-3 md:p-4 bg-[#FDFCF8] rounded-xl md:rounded-2xl border border-[#E6D5B8]/20">
                      <p className="text-[10px] md:text-xs text-[#5A5A40] uppercase font-bold mb-1 md:mb-2">Arrivée</p>
                      <p className="font-serif text-base md:text-lg">{selectedRange.from ? format(selectedRange.from, 'dd MMMM yyyy') : 'Sélectionnez une date'}</p>
                    </div>
                    <div className="p-3 md:p-4 bg-[#FDFCF8] rounded-xl md:rounded-2xl border border-[#E6D5B8]/20">
                      <p className="text-[10px] md:text-xs text-[#5A5A40] uppercase font-bold mb-1 md:mb-2">Départ</p>
                      <p className="font-serif text-base md:text-lg">{selectedRange.to ? format(selectedRange.to, 'dd MMMM yyyy') : 'Sélectionnez une date'}</p>
                    </div>
                    <div className="pt-4 md:pt-6 border-t border-[#E6D5B8]/30">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs md:text-sm text-[#5A5A40]">Prix par nuit</span>
                        <span className="font-bold text-sm md:text-base">{DEFAULT_CHALET.pricePerNight} TND</span>
                      </div>
                      <div className="flex justify-between items-center text-lg md:text-xl font-serif font-bold">
                        <span>Total</span>
                        <span>{totalPrice} TND</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#5A5A40] text-white p-6 md:p-10 rounded-2xl md:rounded-[32px] shadow-xl">
              <h3 className="text-xl md:text-2xl font-serif font-bold mb-6 md:mb-8">Finaliser la Réservation</h3>
              {!user ? (
                <div className="text-center py-6 md:py-8">
                  <p className="mb-6 md:mb-8 opacity-80 text-sm">Veuillez vous connecter pour finaliser votre réservation.</p>
                  <button 
                    onClick={handleLogin}
                    className="w-full bg-white text-[#5A5A40] py-3 md:py-4 rounded-full font-bold hover:bg-opacity-90 transition-all text-sm md:text-base"
                  >
                    Se Connecter avec Google
                  </button>
                </div>
              ) : (
                <div className="space-y-4 md:space-y-6">
                  <div>
                    <label className="block text-[10px] md:text-xs uppercase font-bold mb-2 opacity-70">Nom Complet</label>
                    <input 
                      type="text" 
                      value={customerInfo.name || user.displayName || ''}
                      onChange={(e) => setCustomerInfo({...customerInfo, name: e.target.value})}
                      className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 md:py-3 focus:outline-none focus:border-white/50 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] md:text-xs uppercase font-bold mb-2 opacity-70">Email</label>
                    <input 
                      type="email" 
                      value={customerInfo.email || user.email || ''}
                      onChange={(e) => setCustomerInfo({...customerInfo, email: e.target.value})}
                      className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 md:py-3 focus:outline-none focus:border-white/50 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] md:text-xs uppercase font-bold mb-2 opacity-70">Téléphone</label>
                    <input 
                      type="tel" 
                      placeholder="+216 -- --- ---"
                      value={customerInfo.phone}
                      onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                      className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 md:py-3 focus:outline-none focus:border-white/50 text-sm"
                    />
                  </div>
                  <button 
                    disabled={!selectedRange.from || !selectedRange.to}
                    onClick={() => setIsBookingModalOpen(true)}
                    className="w-full bg-white text-[#5A5A40] py-3 md:py-4 rounded-full font-bold hover:bg-opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-4 text-sm md:text-base"
                  >
                    Procéder au Paiement
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-32 bg-white">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-24">
          <div>
            <h2 className="text-4xl font-serif font-bold mb-8">Contactez-nous</h2>
            <p className="text-[#5A5A40] mb-12">
              Une question ? Besoin d'une assistance particulière ? Notre équipe est à votre disposition 7j/7.
            </p>
            <div className="space-y-8">
              <div className="flex items-center gap-6">
                <div className="w-14 h-14 rounded-full bg-[#F5F5F0] flex items-center justify-center text-[#5A5A40]">
                  <Phone size={24} />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-[#5A5A40] mb-1">Téléphone / WhatsApp</p>
                  <p className="text-lg font-bold">+216 55 272 890</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="w-14 h-14 rounded-full bg-[#F5F5F0] flex items-center justify-center text-[#5A5A40]">
                  <Mail size={24} />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-[#5A5A40] mb-1">Email</p>
                  <p className="text-lg font-bold">berryparadise2025@gmail.com</p>
                </div>
              </div>
            </div>
            <div className="flex gap-4 mt-12">
              <a href="https://www.instagram.com/berryparadise2025/" target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-full border border-[#E6D5B8] flex items-center justify-center hover:bg-[#5A5A40] hover:text-white transition-all cursor-pointer">
                <Instagram size={20} />
              </a>
              <a href="https://www.facebook.com/p/Berry-Paradise-%D8%AF%D8%A7%D8%B1-%D8%A7%D9%84%D8%AA%D9%88%D8%AA%D8%A9-100092711560890/" target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-full border border-[#E6D5B8] flex items-center justify-center hover:bg-[#5A5A40] hover:text-white transition-all cursor-pointer">
                <Facebook size={20} />
              </a>
            </div>
          </div>
          <form className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <input type="text" placeholder="Nom" className="w-full bg-[#FDFCF8] border border-[#E6D5B8]/30 rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40]" />
              <input type="email" placeholder="Email" className="w-full bg-[#FDFCF8] border border-[#E6D5B8]/30 rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40]" />
            </div>
            <input type="text" placeholder="Sujet" className="w-full bg-[#FDFCF8] border border-[#E6D5B8]/30 rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40]" />
            <textarea placeholder="Message" rows={5} className="w-full bg-[#FDFCF8] border border-[#E6D5B8]/30 rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40] resize-none"></textarea>
            <button className="bg-[#5A5A40] text-white px-12 py-4 rounded-full font-bold hover:bg-[#4A4A30] transition-all">Envoyer le Message</button>
          </form>
        </div>
      </section>

      {/* Reviews Section */}
      <section id="reviews" className="py-32 bg-[#FDFCF8]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20">
            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-6">{t.reviews}</h2>
            <div className="flex items-center justify-center gap-1 text-yellow-400 mb-4">
              {[1, 2, 3, 4, 5].map(i => <Star key={i} size={24} fill="currentColor" />)}
            </div>
            <p className="text-lg font-serif font-bold">4.9/5 — Basé sur {reviews.filter(r => r.status === 'approved').length} avis</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {reviews.filter(r => r.status === 'approved').slice(0, 6).map((review) => (
              <motion.div 
                key={review.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="bg-white p-10 rounded-[40px] shadow-sm border border-[#E6D5B8]/30 flex flex-col"
              >
                <div className="flex gap-1 text-yellow-400 mb-6">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={16} fill={i < review.rating ? "currentColor" : "none"} stroke={i < review.rating ? "none" : "currentColor"} />
                  ))}
                </div>
                <p className="text-[#5A5A40] mb-10 italic leading-relaxed flex-grow">"{review.comment}"</p>
                <div className="flex items-center gap-4 pt-6 border-t border-[#E6D5B8]/10">
                  <img src={review.userPhoto} alt="" className="w-12 h-12 rounded-full object-cover" referrerPolicy="no-referrer" />
                  <div>
                    <p className="font-bold text-sm">{review.userName}</p>
                    <p className="text-[10px] text-[#5A5A40] uppercase tracking-widest font-bold opacity-50">Voyageur</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#2D241E] text-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-12 mb-20">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-8">
                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#5A5A40] overflow-hidden">
                  <img src="/media/logo.jpg" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <span className="text-2xl font-serif font-bold tracking-tight">Berry Paradise</span>
              </div>
              <p className="text-white/60 max-w-sm leading-relaxed">
                Votre destination de luxe en Tunisie. Vivez une expérience unique au cœur de la nature dans notre chalet d'exception à El Maamoura.
              </p>
            </div>
            <div>
              <h4 className="font-bold mb-8 uppercase tracking-widest text-sm">Navigation</h4>
              <ul className="space-y-4 text-white/60 text-sm">
                <li><a href="#gallery" className="hover:text-white transition-colors">Galerie</a></li>
                <li><a href="#details" className="hover:text-white transition-colors">Détails</a></li>
                <li><a href="#booking" className="hover:text-white transition-colors">Réservation</a></li>
                <li><a href="#contact" className="hover:text-white transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-8 uppercase tracking-widest text-sm">Légal</h4>
              <ul className="space-y-4 text-white/60 text-sm">
                <li><a href="#" className="hover:text-white transition-colors">Mentions Légales</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Politique de Confidentialité</a></li>
                <li><a href="https://www.facebook.com/p/Berry-Paradise-%D8%AF%D8%A7%D8%B1-%D8%A7%D9%84%D8%AA%D9%88%D8%AA%D8%A9-100092711560890/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Facebook</a></li>
                <li><a href="https://www.instagram.com/berryparadise2025/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">Instagram</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-12 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6 text-xs text-white/40 uppercase tracking-widest">
            <p>© 2026 Berry Paradise دار التوتة. Tous droits réservés.</p>
            <p>Design & Développement par AI Studio</p>
          </div>
        </div>
      </footer>

        </>
      ) : currentView === 'admin' ? (
        <AdminDashboard 
          bookings={bookings} 
          updateStatus={updateBookingStatus} 
          deleteBooking={deleteBooking}
          blockDates={blockDates}
          setCustomPrice={setCustomPrice}
          selectedRange={selectedRange}
          setSelectedRange={(range) => setSelectedRange({ from: range?.from, to: range?.to })}
          disabledDays={disabledDays}
          pricing={pricing}
          reviews={reviews}
          updateReviewStatus={updateReviewStatus}
          deleteReview={deleteReview}
          t={t}
          isRTL={isRTL}
        />
      ) : (
        <MyBookings 
          bookings={bookings}
          user={user}
          t={t}
          isRTL={isRTL}
          submitReview={submitReview}
        />
      )}

      {/* Booking Modal (Payment Simulation) */}
      <AnimatePresence>
        {isBookingModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBookingModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm" 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-lg rounded-3xl md:rounded-[40px] overflow-hidden shadow-2xl"
            >
              <div className="p-6 md:p-10">
                {bookingStep === 'dates' && (
                  <div className="text-center">
                    <div className="w-20 h-20 bg-[#F5F5F0] rounded-full flex items-center justify-center text-[#5A5A40] mx-auto mb-8">
                      <CreditCard size={32} />
                    </div>
                    <h3 className="text-3xl font-serif font-bold mb-4">Paiement Sécurisé</h3>
                    <p className="text-[#5A5A40] mb-10">
                      Vous allez être redirigé vers la plateforme de paiement sécurisée (Simulation Flouci/Konnect).
                    </p>
                    <div className="space-y-4">
                      <button 
                        onClick={() => setBookingStep('payment')}
                        className="w-full bg-[#5A5A40] text-white py-4 rounded-full font-bold hover:bg-[#4A4A30] transition-all flex items-center justify-center gap-3"
                      >
                        Payer {totalPrice} TND <ChevronRight size={18} />
                      </button>
                      <button 
                        onClick={() => setIsBookingModalOpen(false)}
                        className="w-full py-4 text-sm font-bold text-[#5A5A40] uppercase tracking-widest"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}

                {bookingStep === 'payment' && (
                  <div>
                    <h3 className="text-2xl font-serif font-bold mb-8">Simulation de Paiement</h3>
                    <div className="space-y-6">
                      <div className="p-6 bg-[#FDFCF8] border border-[#E6D5B8]/30 rounded-2xl">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-sm font-bold">Montant à régler</span>
                          <span className="text-xl font-serif font-bold">{totalPrice} TND</span>
                        </div>
                        <div className="flex gap-4">
                          <div className="flex-1 p-4 border border-[#5A5A40] rounded-xl bg-[#5A5A40]/5 flex flex-col items-center gap-2 cursor-pointer">
                            <div className="w-8 h-8 bg-[#5A5A40] rounded-full flex items-center justify-center text-white text-[10px] font-bold">F</div>
                            <span className="text-xs font-bold">Flouci</span>
                          </div>
                          <div className="flex-1 p-4 border border-[#E6D5B8]/30 rounded-xl flex flex-col items-center gap-2 cursor-pointer hover:border-[#5A5A40] transition-colors">
                            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-[10px] font-bold">K</div>
                            <span className="text-xs font-bold">Konnect</span>
                          </div>
                        </div>
                      </div>
                      <button 
                        onClick={handleBookingSubmit}
                        className="w-full bg-[#5A5A40] text-white py-4 rounded-full font-bold hover:bg-[#4A4A30] transition-all"
                      >
                        Confirmer le Paiement
                      </button>
                    </div>
                  </div>
                )}

                {bookingStep === 'success' && (
                  <div className="text-center py-6">
                    <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8">
                      <CheckCircle2 size={48} />
                    </div>
                    <h3 className="text-3xl font-serif font-bold mb-4">Réservation Confirmée !</h3>
                    <p className="text-[#5A5A40] mb-10 leading-relaxed">
                      Merci pour votre confiance. Un email de confirmation a été envoyé à <strong>{customerInfo.email || user?.email}</strong>. 
                      Nous avons hâte de vous accueillir à Berry Paradise.
                    </p>
                    <button 
                      onClick={() => {
                        setIsBookingModalOpen(false);
                        setBookingStep('dates');
                        setSelectedRange({ from: undefined, to: undefined });
                      }}
                      className="w-full bg-[#5A5A40] text-white py-4 rounded-full font-bold hover:bg-[#4A4A30] transition-all"
                    >
                      Retour à l'Accueil
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Admin Dashboard Component ---
function MyBookings({ 
  bookings, 
  user,
  t,
  isRTL,
  submitReview
}: { 
  bookings: Booking[]; 
  user: User | null;
  t: any;
  isRTL: boolean;
  submitReview: (rating: number, comment: string) => void;
}) {
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [showReviewForm, setShowReviewForm] = useState<string | null>(null);

  const myBookings = useMemo(() => {
    return bookings.filter(b => b.userId === user?.uid && b.status !== 'blocked');
  }, [bookings, user]);

  return (
    <div className="pt-32 pb-20 bg-[#FDFCF8] min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-4xl mx-auto px-6">
        <h2 className="text-4xl font-serif font-bold mb-12">{t.my_bookings}</h2>
        
        <div className="space-y-6">
          {myBookings.map((booking) => (
            <div key={booking.id} className="bg-white p-6 md:p-8 rounded-3xl md:rounded-[40px] shadow-sm border border-[#E6D5B8]/30">
              <div className="flex flex-col md:flex-row justify-between gap-4 md:gap-6 mb-6 md:mb-8">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                      booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                      booking.status === 'pending' ? 'bg-orange-100 text-orange-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {booking.status}
                    </span>
                    <span className="text-xs text-[#5A5A40] font-medium">
                      {format(booking.startDate, 'dd MMM', { locale: fr })} - {format(booking.endDate, 'dd MMM yyyy', { locale: fr })}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold">Berry Paradise</h3>
                  <p className="text-sm text-[#5A5A40] opacity-70">Daroufa El Maamoura, Nabeul</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-serif font-bold">{booking.totalPrice} TND</p>
                  <p className="text-[10px] text-[#5A5A40] uppercase font-bold opacity-50">{booking.paymentStatus}</p>
                </div>
              </div>

              {booking.status === 'confirmed' && (
                <div className="pt-6 border-t border-[#E6D5B8]/20">
                  {showReviewForm === booking.id ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button 
                            key={star}
                            onClick={() => setReviewRating(star)}
                            className={cn("transition-all", star <= reviewRating ? "text-yellow-400" : "text-gray-200")}
                          >
                            <Star size={24} fill={star <= reviewRating ? "currentColor" : "none"} />
                          </button>
                        ))}
                      </div>
                      <textarea 
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Partagez votre expérience..."
                        className="w-full bg-[#FDFCF8] border border-[#E6D5B8] rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40] min-h-[100px]"
                      />
                      <div className="flex gap-4">
                        <button 
                          onClick={() => {
                            submitReview(reviewRating, reviewComment);
                            setShowReviewForm(null);
                            setReviewComment('');
                          }}
                          className="bg-[#5A5A40] text-white px-8 py-3 rounded-full font-bold text-sm"
                        >
                          Envoyer l'avis
                        </button>
                        <button 
                          onClick={() => setShowReviewForm(null)}
                          className="text-[#5A5A40] font-bold text-sm"
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button 
                      onClick={() => setShowReviewForm(booking.id)}
                      className="flex items-center gap-2 text-[#5A5A40] font-bold text-sm hover:opacity-70 transition-opacity"
                    >
                      <Star size={16} />
                      {t.leave_review}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          {myBookings.length === 0 && (
            <div className="text-center py-32 bg-white rounded-[60px] border border-dashed border-[#E6D5B8]">
              <Calendar className="mx-auto mb-6 text-[#E6D5B8]" size={48} />
              <p className="text-xl font-serif text-[#5A5A40] opacity-50">Vous n'avez pas encore de réservations.</p>
              <button 
                onClick={() => window.location.href = '#booking'}
                className="mt-8 text-[#5A5A40] font-bold uppercase tracking-widest text-xs border-b-2 border-[#5A5A40]"
              >
                {t.book_now}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminDashboard({ 
  bookings, 
  updateStatus, 
  deleteBooking, 
  blockDates, 
  setCustomPrice,
  selectedRange, 
  setSelectedRange, 
  disabledDays,
  pricing,
  reviews,
  updateReviewStatus,
  deleteReview,
  t,
  isRTL
}: { 
  bookings: Booking[]; 
  updateStatus: (id: string, status: Booking['status']) => void;
  deleteBooking: (id: string) => void;
  blockDates: () => void;
  setCustomPrice: (price: number) => void;
  selectedRange: { from: Date | undefined; to: Date | undefined };
  setSelectedRange: (range: { from: Date | undefined; to: Date | undefined } | undefined) => void;
  disabledDays: Date[];
  pricing: Pricing[];
  reviews: Review[];
  updateReviewStatus: (id: string, status: Review['status']) => void;
  deleteReview: (id: string) => void;
  t: any;
  isRTL: boolean;
}) {
  const [filter, setFilter] = useState<Booking['status'] | 'all'>('all');
  const [customPriceInput, setCustomPriceInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'bookings' | 'pricing' | 'stats' | 'reviews'>('bookings');

  const filteredBookings = useMemo(() => {
    return bookings
      .filter(b => filter === 'all' || b.status === filter)
      .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
  }, [bookings, filter]);

  const stats = useMemo(() => {
    const confirmed = bookings.filter(b => b.status === 'confirmed');
    return {
      total: bookings.filter(b => b.status !== 'blocked').length,
      confirmed: confirmed.length,
      pending: bookings.filter(b => b.status === 'pending').length,
      revenue: confirmed.reduce((acc, b) => acc + b.totalPrice, 0)
    };
  }, [bookings]);

  const chartData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const data = months.map((month, index) => {
      const monthBookings = bookings.filter(b => b.status === 'confirmed' && b.startDate.getMonth() === index);
      const revenue = monthBookings.reduce((acc, b) => acc + b.totalPrice, 0);
      const occupancy = (monthBookings.length * 100) / 30; // Rough estimate
      return { name: month, revenue, occupancy: Math.min(100, occupancy) };
    });
    return data;
  }, [bookings]);

  return (
    <div className="pt-32 pb-20 bg-[#FDFCF8] min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex items-center gap-6 md:gap-8 mb-8 md:mb-12 border-b border-[#E6D5B8]/30 overflow-x-auto whitespace-nowrap scrollbar-hide">
          {[
            { id: 'bookings', label: t.reservations },
            { id: 'pricing', label: t.pricing_calendar },
            { id: 'stats', label: t.stats },
            { id: 'reviews', label: t.manage_reviews }
          ].map(tab => (
            <button 
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-4 text-[10px] md:text-sm font-bold uppercase tracking-widest transition-all shrink-0 ${activeTab === tab.id ? 'text-[#5A5A40] border-b-2 border-[#5A5A40]' : 'text-[#5A5A40]/40'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'bookings' && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-12">
              <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-sm border border-[#E6D5B8]/30">
                <p className="text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest mb-2">{t.total} {t.reservations}</p>
                <p className="text-xl md:text-3xl font-serif font-bold">{stats.total}</p>
              </div>
              <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-sm border border-[#E6D5B8]/30">
                <p className="text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest mb-2">{t.confirmed}</p>
                <p className="text-xl md:text-3xl font-serif font-bold text-green-600">{stats.confirmed}</p>
              </div>
              <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-sm border border-[#E6D5B8]/30">
                <p className="text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest mb-2">{t.pending}</p>
                <p className="text-xl md:text-3xl font-serif font-bold text-orange-500">{stats.pending}</p>
              </div>
              <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-sm border border-[#E6D5B8]/30">
                <p className="text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest mb-2">{t.total_revenue}</p>
                <p className="text-xl md:text-3xl font-serif font-bold">{stats.revenue} TND</p>
              </div>
            </div>

            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-serif font-bold">{t.reservations}</h3>
              <select 
                value={filter}
                onChange={(e) => setFilter(e.target.value as any)}
                className="bg-white border border-[#E6D5B8] rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#5A5A40]"
              >
                <option value="all">{t.total}</option>
                <option value="pending">{t.pending}</option>
                <option value="confirmed">{t.confirmed}</option>
                <option value="cancelled">{t.cancelled}</option>
                <option value="blocked">{t.blocked}</option>
              </select>
            </div>

            <div className="space-y-4">
              {filteredBookings.map((booking) => (
                <div key={booking.id} className="bg-white p-6 rounded-3xl shadow-sm border border-[#E6D5B8]/30 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                        booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                        booking.status === 'pending' ? 'bg-orange-100 text-orange-700' :
                        booking.status === 'blocked' ? 'bg-gray-100 text-gray-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {booking.status}
                      </span>
                      <span className="text-xs text-[#5A5A40] font-medium">
                        {format(booking.startDate, 'dd MMM', { locale: fr })} - {format(booking.endDate, 'dd MMM yyyy', { locale: fr })}
                      </span>
                    </div>
                    <h4 className="text-lg font-bold mb-1">{booking.customerName}</h4>
                    <p className="text-sm text-[#5A5A40] opacity-70">
                      {booking.customerEmail} • {booking.customerPhone}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right mr-4">
                      <p className="text-sm font-bold">{booking.totalPrice} TND</p>
                      <p className="text-[10px] text-[#5A5A40] uppercase font-bold opacity-50">{booking.paymentStatus}</p>
                    </div>
                    
                    <div className="flex gap-2">
                      {booking.status === 'pending' && (
                        <button 
                          onClick={() => updateStatus(booking.id, 'confirmed')}
                          className="p-2 bg-green-50 text-green-600 rounded-xl hover:bg-green-100 transition-colors"
                          title={t.approve}
                        >
                          <CheckCircle2 size={20} />
                        </button>
                      )}
                      {booking.status !== 'cancelled' && booking.status !== 'blocked' && (
                        <button 
                          onClick={() => updateStatus(booking.id, 'cancelled')}
                          className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
                          title={t.reject}
                        >
                          <XCircle size={20} />
                        </button>
                      )}
                      <button 
                        onClick={() => deleteBooking(booking.id)}
                        className="p-2 bg-gray-50 text-gray-400 rounded-xl hover:bg-gray-100 hover:text-red-500 transition-colors"
                        title={t.delete}
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {filteredBookings.length === 0 && (
                <div className="text-center py-20 bg-white rounded-[40px] border border-dashed border-[#E6D5B8]">
                  <p className="text-[#5A5A40] opacity-50">{t.no_reviews}</p>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-8 md:space-y-12">
            <div className="bg-white p-4 md:p-8 rounded-2xl md:rounded-[40px] shadow-sm border border-[#E6D5B8]/30">
              <h3 className="text-lg md:text-xl font-serif font-bold mb-6 md:mb-8">{t.revenue_chart}</h3>
              <div className="h-[300px] md:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6D5B8" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#5A5A40' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#5A5A40' }} />
                    <RechartsTooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="revenue" fill="#5A5A40" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-4 md:p-8 rounded-2xl md:rounded-[40px] shadow-sm border border-[#E6D5B8]/30">
              <h3 className="text-lg md:text-xl font-serif font-bold mb-6 md:mb-8">{t.occupancy_chart}</h3>
              <div className="h-[300px] md:h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6D5B8" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#5A5A40' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#5A5A40' }} />
                    <RechartsTooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}
                    />
                    <Line type="monotone" dataKey="occupancy" stroke="#5A5A40" strokeWidth={3} dot={{ r: 6, fill: '#5A5A40', strokeWidth: 2, stroke: '#fff' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-4 md:space-y-6">
            {reviews.map((review) => (
              <div key={review.id} className="bg-white p-4 md:p-8 rounded-2xl md:rounded-[40px] shadow-sm border border-[#E6D5B8]/30">
                <div className="flex justify-between items-start mb-4 md:mb-6">
                  <div className="flex items-center gap-3 md:gap-4">
                    <img src={review.userPhoto} alt="" className="w-10 h-10 md:w-12 md:h-12 rounded-full object-cover" referrerPolicy="no-referrer" />
                    <div>
                      <h4 className="font-bold text-sm md:text-base">{review.userName}</h4>
                      <div className="flex text-yellow-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={12} fill={i < review.rating ? "currentColor" : "none"} stroke={i < review.rating ? "none" : "currentColor"} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-[8px] md:text-[10px] font-bold uppercase tracking-widest ${
                    review.status === 'approved' ? 'bg-green-100 text-green-700' :
                    review.status === 'pending' ? 'bg-orange-100 text-orange-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {review.status}
                  </span>
                </div>
                <p className="text-sm md:text-base text-[#5A5A40] mb-6 md:mb-8 italic">"{review.comment}"</p>
                <div className="flex flex-wrap gap-2 md:gap-4">
                  {review.status !== 'approved' && (
                    <button 
                      onClick={() => updateReviewStatus(review.id, 'approved')}
                      className="bg-green-50 text-green-600 px-4 md:px-6 py-2 rounded-full text-[10px] md:text-xs font-bold hover:bg-green-100 transition-all"
                    >
                      {t.approve}
                    </button>
                  )}
                  {review.status !== 'rejected' && (
                    <button 
                      onClick={() => updateReviewStatus(review.id, 'rejected')}
                      className="bg-orange-50 text-orange-600 px-4 md:px-6 py-2 rounded-full text-[10px] md:text-xs font-bold hover:bg-orange-100 transition-all"
                    >
                      {t.reject}
                    </button>
                  )}
                  <button 
                    onClick={() => deleteReview(review.id)}
                    className="bg-red-50 text-red-600 px-4 md:px-6 py-2 rounded-full text-[10px] md:text-xs font-bold hover:bg-red-100 transition-all"
                  >
                    {t.delete}
                  </button>
                </div>
              </div>
            ))}
            {reviews.length === 0 && (
              <div className="text-center py-20 bg-white rounded-2xl md:rounded-[40px] border border-dashed border-[#E6D5B8]">
                <p className="text-[#5A5A40] opacity-50">{t.no_reviews}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pricing' && (
          <div className="grid lg:grid-cols-3 gap-12">
            {/* Calendar Selection */}
            <div className="lg:col-span-1">
              <div className="bg-white p-8 rounded-[40px] shadow-sm border border-[#E6D5B8]/30 sticky top-32">
                <h3 className="text-xl font-serif font-bold mb-6">{t.select_dates}</h3>
                <div className="flex justify-center mb-8">
                  <DayPicker
                    mode="range"
                    selected={selectedRange}
                    onSelect={setSelectedRange}
                    disabled={disabledDays}
                    locale={fr}
                    className="border-none"
                    modifiersClassNames={{
                      selected: "bg-[#5A5A40] text-white rounded-full",
                      range_middle: "bg-[#5A5A40]/10 text-[#5A5A40]",
                    }}
                  />
                </div>
                
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-[#5A5A40] uppercase tracking-widest mb-3">
                      {t.price_per_night}
                    </label>
                    <div className="relative">
                      <input 
                        type="number" 
                        value={customPriceInput}
                        onChange={(e) => setCustomPriceInput(e.target.value)}
                        placeholder={DEFAULT_CHALET.pricePerNight.toString()}
                        className="w-full bg-[#FDFCF8] border border-[#E6D5B8] rounded-2xl px-6 py-4 focus:outline-none focus:border-[#5A5A40] transition-colors"
                      />
                      <span className="absolute right-6 top-1/2 -translate-y-1/2 font-bold text-[#5A5A40]/40">TND</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => {
                        if (customPriceInput) {
                          setCustomPrice(parseFloat(customPriceInput));
                          setCustomPriceInput('');
                        }
                      }}
                      disabled={!selectedRange.from || !selectedRange.to || !customPriceInput}
                      className="bg-[#5A5A40] text-white py-4 rounded-full font-bold hover:bg-[#4A4A30] transition-all disabled:opacity-50"
                    >
                      {t.approve}
                    </button>
                    <button 
                      onClick={blockDates}
                      disabled={!selectedRange.from || !selectedRange.to}
                      className="bg-[#2D241E] text-white py-4 rounded-full font-bold hover:bg-black transition-all disabled:opacity-50"
                    >
                      {t.blocked}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing & Blocks Overview */}
            <div className="lg:col-span-2 space-y-8 md:space-y-12">
              <div>
                <h3 className="text-xl md:text-2xl font-serif font-bold mb-6 md:mb-8">{t.pricing_calendar}</h3>
                <div className="bg-white rounded-2xl md:rounded-[40px] shadow-sm border border-[#E6D5B8]/30 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left min-w-[600px] md:min-w-0">
                      <thead>
                        <tr className="bg-[#FDFCF8] border-b border-[#E6D5B8]/30">
                          <th className="px-4 md:px-8 py-4 md:py-6 text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest">{t.step_dates}</th>
                          <th className="px-4 md:px-8 py-4 md:py-6 text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest">{t.total_price}</th>
                          <th className="px-4 md:px-8 py-4 md:py-6 text-[10px] md:text-xs font-bold text-[#5A5A40] uppercase tracking-widest text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6D5B8]/10">
                        {pricing.sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
                          <tr key={p.id} className="hover:bg-[#FDFCF8]/50 transition-colors">
                            <td className="px-4 md:px-8 py-4 md:py-6 font-medium text-sm">
                              {format(parseISO(p.date), 'EEEE d MMMM yyyy', { locale: fr })}
                            </td>
                            <td className="px-4 md:px-8 py-4 md:py-6">
                              <span className="font-bold text-[#5A5A40] text-sm">{p.price} TND</span>
                            </td>
                            <td className="px-4 md:px-8 py-4 md:py-6 text-right">
                              <button 
                                onClick={async () => {
                                  try {
                                    await deleteDoc(doc(db, 'pricing', p.id));
                                  } catch (error) {
                                    handleFirestoreError(error, OperationType.DELETE, 'pricing');
                                  }
                                }}
                                className="text-red-400 hover:text-red-600 transition-colors"
                              >
                                <Trash2 size={18} />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {pricing.length === 0 && (
                          <tr>
                            <td colSpan={3} className="px-4 md:px-8 py-10 md:py-20 text-center text-[#5A5A40] opacity-50">
                              {t.no_reviews}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-2xl font-serif font-bold mb-8">{t.blocked}</h3>
                <div className="bg-white rounded-[40px] shadow-sm border border-[#E6D5B8]/30 overflow-hidden">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-[#FDFCF8] border-b border-[#E6D5B8]/30">
                        <th className="px-8 py-6 text-xs font-bold text-[#5A5A40] uppercase tracking-widest">{t.step_dates}</th>
                        <th className="px-8 py-6 text-xs font-bold text-[#5A5A40] uppercase tracking-widest text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6D5B8]/10">
                      {bookings.filter(b => b.status === 'blocked').sort((a, b) => b.startDate.getTime() - a.startDate.getTime()).map((b) => (
                        <tr key={b.id} className="hover:bg-[#FDFCF8]/50 transition-colors">
                          <td className="px-8 py-6 font-medium">
                            {format(b.startDate, 'd MMMM yyyy', { locale: fr })} - {format(b.endDate, 'd MMMM yyyy', { locale: fr })}
                          </td>
                          <td className="px-8 py-6 text-right">
                            <button 
                              onClick={() => deleteBooking(b.id)}
                              className="text-red-400 hover:text-red-600 transition-colors flex items-center gap-2 ml-auto"
                            >
                              <Trash2 size={18} />
                              <span className="text-xs font-bold uppercase tracking-widest">{t.delete}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                      {bookings.filter(b => b.status === 'blocked').length === 0 && (
                        <tr>
                          <td colSpan={2} className="px-8 py-20 text-center text-[#5A5A40] opacity-50">
                            {t.no_reviews}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
