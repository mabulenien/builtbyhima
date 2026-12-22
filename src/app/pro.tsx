import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { ActivityIndicator, Alert, AppState, Image, Linking, Platform, ScrollView, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Screen, Toast } from '../components/Screen';
import { iso, Txt } from '../components/Txt';
import { Btn, Card, IconBtn, Press, Rise, Row } from '../components/ui';
import { goBack } from '../data/nav';
import { askBeforeDelete } from '../components/stopApple';
import { buy, iapAvailable, manageSubscription, onPurchase, restore, retryable, SKU, storeProducts, trialEligible, type StoreProduct, type Verified } from '../lib/iap';
import { supabase } from '../lib/supabase';
import { useData } from '../state/data';
import { useApp, useDir } from '../state/app';
import { sc } from '../theme/scale';

// Packages and prices (owner, 2026-12-08). Two ways to use the app, both paid with Apple In-App Purchase:
//  · 1-on-1 with Hima: 1, 3 or 6 months, renews until cancelled.
//  · Coach yourself: monthly, or yearly with 7 days free.
// Prices only ever come from the App Store (buyer's currency). Until Apple answers the cards say
// "loading"; if it can't be reached they say "unavailable". No price, saving or trial is made up here.

const TEXT = {
  title: ['Choose your plan', 'اختر باقتك'],
  hima: ['Train with Hima', 'تدرّب مع هيما'],
  self: ['Coach yourself', 'درّب نفسك'],
  himaSub: ['1:1 coaching. Hima builds your plan and follows you every week.', 'تدريب شخصي. هيما يضع خطتك ويتابعك كل أسبوع.'],
  selfSub: ['You build your own plan and the app guides you step by step.', 'تبني خطتك بنفسك والتطبيق يرشدك خطوة بخطوة.'],
  h1: ['Workout and meal plan made for you by Hima', 'خطة تمرين ووجبات يضعها هيما لك'],
  h2: ['Weekly check-in and plan changes', 'متابعة أسبوعية وتعديل الخطة'],
  h3: ['Chat with Hima for questions and form checks', 'محادثة مع هيما للأسئلة وتصحيح الأداء'],
  h4: ['Everything in Coach yourself', 'كل ما في باقة درّب نفسك'],
  s1: ['Build your own workout, abs and cardio', 'ابنِ تمرينك وتمارين البطن والكارديو'],
  s2: ['Your calories and meals, with food label scan', 'سعراتك ووجباتك مع مسح ملصق القيمة الغذائية'],
  s3: ['Live 3D exercise demos', 'عرض ثلاثي الأبعاد للتمارين'],
  s4: ['Progress tracking and photos', 'متابعة التقدّم والصور'],
  months1: ['1 month', 'شهر واحد'],
  months3: ['3 months', '3 أشهر'],
  months6: ['6 months', '6 أشهر'],
  per1: ['per month', 'لكل شهر'],
  per3: ['per 3 months', 'لكل 3 أشهر'],
  per6: ['per 6 months', 'لكل 6 أشهر'],
  himaEq: ['works out to about {x} a month', 'أي نحو {x} شهرياً'],
  renew3: ['Renews every 3 months', 'يتجدّد كل 3 أشهر'],
  renew6: ['Renews every 6 months', 'يتجدّد كل 6 أشهر'],
  popular: ['MOST CHOSEN', 'الأكثر اختياراً'],
  best: ['BEST VALUE', 'أفضل قيمة'],
  yearly: ['Yearly', 'سنوي'],
  yearlyD: ['{d} free, then {x} every year', '{d} مجاناً، ثم {x} سنوياً'],
  yearlyEq: ['works out to {x} a month', 'أي {x} شهرياً'],
  monthly: ['Monthly', 'شهري'],
  monthlyD: ['Billed every month', 'يُجدَّد كل شهر'],
  perYear: ['per year', 'لكل سنة'],
  perMonth: ['per month', 'لكل شهر'],
  save: ['SAVE {x}%', 'وفّر {x}%'],
  yearlyNoTrial: ['{x} every year', '{x} سنوياً'],
  subYearly: ['Subscribe yearly', 'اشترك سنوياً'],
  signOut: ['Sign out', 'تسجيل الخروج'],
  gateHima: ['Choose your package to start with Hima. If your coaching is already active, the app opens by itself.', 'اختر باقتك لتبدأ مع هيما. إن كان تدريبك مفعّلاً بالفعل، فسيفتح التطبيق تلقائياً.'],
  gateSelf: ['Start with {d} free. Cancel any time before it ends and you pay nothing.', 'ابدأ بـ{d} مجاناً. ألغِ في أي وقت قبل انتهائها ولن تدفع شيئاً.'],
  gateSelfNoTrial: ['Choose a plan to start coaching yourself.', 'اختر باقة لتبدأ تدريب نفسك.'],
  monthlyTrialD: ['{d} free, then {x} every month', '{d} مجاناً، ثم {x} شهرياً'],
  takenT: ['This Apple ID already pays for BBH on another account', 'معرّف Apple هذا مشترك بالفعل في BBH بحساب آخر'],
  takenD: [
    'One Apple ID can pay for one BBH account. Sign out and sign in with the account you subscribed with, or use another Apple ID in Settings > App Store.',
    'يمكن لمعرّف Apple واحد أن يدفع لحساب واحد فقط في BBH. سجّل الخروج وادخل بالحساب الذي اشتركت به، أو استخدم معرّف Apple آخر من الإعدادات > App Store.',
  ],
  ownerApple: ['It is on the account you made with Sign in with Apple. Sign out, then tap Sign in with Apple.', 'الاشتراك على الحساب الذي أنشأته بزر «تسجيل الدخول عبر Apple». سجّل الخروج ثم اضغط زر Apple.'],
  ownerEmail: ['It is on the account {e}. Sign out, then log in with that email and its password.', 'الاشتراك على الحساب {e}. سجّل الخروج ثم ادخل بهذا البريد وكلمة مروره.'],
  moveBtn: ['Move my subscription to this account', 'انقل اشتراكي إلى هذا الحساب'],
  moveNote: ['Your other BBH account will lose it.', 'سيفقده حسابك الآخر في BBH.'],
  moved: ['Your subscription is now on this account.', 'أصبح اشتراكك على هذا الحساب.'],
  otherAccount: ['This purchase belongs to another BBH account. Sign in to that account to use it.', 'هذا الشراء مرتبط بحساب آخر في BBH. سجّل الدخول إلى ذلك الحساب لاستخدامه.'],
  eula: ['Terms of Use (Apple EULA)', 'شروط الاستخدام (اتفاقية Apple)'],
  joinHima: ['Start with Hima', 'ابدأ مع هيما'],
  trial: ['Start my free trial', 'ابدأ تجربتي المجانية'],
  subMonthly: ['Subscribe monthly', 'اشترك شهرياً'],
  apple: [
    'Payment is charged to your Apple ID when you confirm. The subscription renews automatically unless you cancel at least 24 hours before the period ends; renewal is charged within 24 hours before then. Manage or cancel it in your App Store account settings.',
    'يُخصم المبلغ من حساب Apple ID عند التأكيد. يتجدّد الاشتراك تلقائياً ما لم تُلغِه قبل نهاية المدة بـ 24 ساعة على الأقل، ويُخصم التجديد خلال الـ 24 ساعة السابقة لنهايتها. يمكنك إدارة الاشتراك أو إلغاؤه من إعدادات حسابك في App Store.',
  ],
  storeOff: ['The App Store can’t be reached right now. Please try again in a moment.', 'تعذّر الوصول إلى App Store الآن. حاول مرة أخرى بعد قليل.'],
  loading: ['Loading price…', 'جارٍ تحميل السعر…'],
  unavailable: ['Price unavailable', 'السعر غير متاح'],
  retry: ['Prices could not be loaded. Tap to try again.', 'تعذّر تحميل الأسعار. اضغط للمحاولة مرة أخرى.'],
  summary: ['{x}, renews automatically. Cancel any time in Settings.', '{x}، يتجدّد تلقائياً. يمكنك الإلغاء في أي وقت من الإعدادات.'],
  summaryTrial: ['{d} free, then {x}. Renews automatically. Cancel any time in Settings.', '{d} مجاناً، ثم {x}. يتجدّد تلقائياً. يمكنك الإلغاء في أي وقت من الإعدادات.'],
  deleteAcc: ['Delete my account', 'حذف حسابي'],
  deleteConfirm: ['Tap again to delete your account and all your data for good', 'اضغط مرة أخرى لحذف حسابك وكل بياناتك نهائياً'],
  deleteNote: ['Deleting does not cancel an Apple subscription. Cancel it in Manage subscription first, or it keeps billing.', 'الحذف لا يُلغي اشتراك Apple. ألغِه أولاً من «إدارة الاشتراك»، وإلا يستمر الخصم.'],
  deleted: ['Your account is deleted.', 'تم حذف حسابك.'],
  deleteFailed: ['Could not delete your account. Check your connection and try again.', 'تعذّر حذف حسابك. تحقّق من اتصالك وحاول مرة أخرى.'],
  signIn: ['Make your account first, then subscribe.', 'أنشئ حسابك أولاً، ثم اشترك.'],
  done: ['You are subscribed. Welcome!', 'تم الاشتراك. أهلاً بك!'],
  doneHima: ['You are in! Hima will build your plan.', 'تم الاشتراك! سيبدأ هيما في إعداد خطتك.'],
  failed: ['The payment did not go through. Nothing was charged.', 'لم تكتمل عملية الدفع. لم يُخصم أي مبلغ.'],
  checking: [
    'Your purchase is saved with Apple. We could not confirm it yet and will check again automatically, also next time you open the app.',
    'تم حفظ عملية الشراء لدى Apple. لم نتمكّن من تأكيدها بعد، وسنتحقّق منها تلقائياً مرة أخرى، وكذلك عند فتح التطبيق في المرة القادمة.',
  ],
  notConfirmed: ['We could not confirm this purchase. Tap Restore purchases to try again.', 'تعذّر تأكيد عملية الشراء. اضغط «استعادة الاشتراك» للمحاولة مرة أخرى.'],
  restored: ['Your subscription is back.', 'تمت استعادة اشتراكك.'],
  reT: ['Your Apple ID still pays for BBH', 'معرّف Apple الخاص بك ما زال مشتركاً في BBH'],
  reSelf: [
    'Your old account was deleted, but Apple still charges this Apple ID for Coach yourself. We added it to this account. To stop paying, tap Manage subscription.',
    'حُذف حسابك القديم، لكن Apple ما زالت تحصّل اشتراك «درّب نفسك» من معرّف Apple هذا. أضفناه إلى هذا الحساب. لإيقاف الدفع اضغط «إدارة الاشتراك».',
  ],
  reHima: [
    'Your old account was deleted, but Apple still charges this Apple ID for 1-on-1 with Hima. We added it to this account and you start again from Day 1. Hima will send you what he needs in the chat. To stop paying, tap Manage subscription.',
    'حُذف حسابك القديم، لكن Apple ما زالت تحصّل اشتراك التدريب الخاص مع هيما من معرّف Apple هذا. أضفناه إلى هذا الحساب وستبدأ من اليوم الأول من جديد، وسيرسل لك هيما ما يحتاجه في المحادثة. لإيقاف الدفع اضغط «إدارة الاشتراك».',
  ],
  nothing: ['No subscription found for this Apple ID.', 'لا يوجد اشتراك لهذا الحساب في Apple.'],
  active: ['Your plan: {x}', 'باقتك: {x}'],
  until: ['Renews or ends on {x}', 'يتجدّد أو ينتهي في {x}'],
  pkgEnds: ['Your coaching runs until {x}', 'يستمر تدريبك حتى {x}'],
  manage: ['Manage subscription', 'إدارة الاشتراك'],
  wait: ['Opening…', 'جارٍ الفتح…'],
  restore: ['Restore purchases', 'استعادة الاشتراك'],
  trialOn: ['Your free week has started. It ends on {x}.', 'بدأ أسبوعك المجاني. ينتهي في {x}.'],
  trialUsed: ['This phone or this email already had a free week. You can still subscribe.', 'حصل هذا الهاتف أو هذا البريد على أسبوع مجاني من قبل. يمكنك الاشتراك مباشرة.'],
  trialSignIn: ['Make your account first, then start your free week.', 'أنشئ حسابك أولاً، ثم ابدأ أسبوعك المجاني.'],
  trialNote: ['One free week per person and per phone.', 'أسبوع مجاني واحد لكل شخص ولكل هاتف.'],
  terms: ['Terms · Privacy', 'الشروط · الخصوصية'],
  results: ['Real results', 'نتائج حقيقية'],
  resultsWeeks: ['Each one in 10 weeks or less', 'كل تحوّل خلال 10 أسابيع أو أقل'],
  resultsNote: ['Real Hima clients, shared with their permission. Results vary with effort, food and sleep.', 'عملاء حقيقيون لهيما، تُعرض صورهم بإذنهم. تختلف النتائج حسب الالتزام والأكل والنوم.'],
  before: ['Before', 'قبل'],
  after: ['After', 'بعد'],
} as const;

// Before / after photos of real clients (owner sent them 2026-12-08). Before is always on the left.
const RESULTS = [
  require('../../assets/results/r5.jpg'),
  require('../../assets/results/r1.jpg'),
  require('../../assets/results/r3.jpg'),
  require('../../assets/results/r2.jpg'),
  require('../../assets/results/r7.jpg'),
  require('../../assets/results/r4.jpg'),
  require('../../assets/results/r6.jpg'),
];

export default function Pro() {
  const app = useApp();
  const { c, n, showToast, lang, coached, set } = app;
  const d = useDir();
  const ar = lang === 'ar';
  // "7 days" / "7 أيام" (Arabic counts take different forms)
  const daysText = (x: number) =>
    ar ? (x === 1 ? 'يوم واحد' : x === 2 ? 'يومان' : x <= 10 ? `${x} أيام` : `${x} يوماً`) : x === 7 ? '7 days' : `${x} day${x === 1 ? '' : 's'}`;
  const L = (k: keyof typeof TEXT, x?: string, days?: number) =>
    TEXT[k][ar ? 1 : 0].replace('{x}', x ?? '').replace('{d}', days ? daysText(days) : '');
  const { tab: tabParam, gate, preview: fromPreview } = useLocalSearchParams<{ tab?: string; gate?: string; preview?: string }>();
  // opened because nothing is active: no way back into the app, only buy, restore, sign out or delete the account
  const gated = gate === '1';
  // opened while looking around before paying (it closes back to the preview); once active, into the app
  const looking = fromPreview === '1';
  const toApp = gated || looking;
  const [pack, setPack] = useState<'hima' | 'self'>(tabParam === 'hima' || tabParam === 'self' ? tabParam : coached ? 'hima' : 'self');
  const [eligible, setEligible] = useState(false);
  const [plan, setPlan] = useState<'yearly' | 'monthly'>('yearly');
  const [months, setMonths] = useState<1 | 3 | 6>(3);
  const data = useData();
  const { session, refresh, signOut, access } = data;
  const [products, setProducts] = useState<Record<string, StoreProduct>>({});
  // prices come only from the store: loading until it answers, 'none' when it can't be reached
  const [store, setStore] = useState<'loading' | 'ready' | 'none'>('loading');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // packages this Apple ID already pays for on ANOTHER BBH account: buying again only gets Apple's
  // "You are currently subscribed" message and nothing happens, so the page says what to do instead
  const [taken, setTaken] = useState<('hima' | 'self')[]>([]);
  // which account holds it ('apple' or a masked email), so he knows where to sign in
  const [owner, setOwner] = useState<Partial<Record<'hima' | 'self', string>>>({});
  const [subs, setSubs] = useState<{ product_id: string; kind: string; expires_at: string | null }[]>([]);
  const day = (iso: string) => new Date(iso).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const loadMine = async () => {
    if (!session) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('product_id, kind, expires_at, revoked_at')
      .eq('user_id', session.user.id)
      .is('revoked_at', null)
      .order('expires_at', { ascending: false });
    setSubs((data ?? []).filter((s) => !s.expires_at || new Date(s.expires_at) > new Date()));
  };

  // "Follow the Apple ID": the paying account was deleted and the subscription came to this one. Say so
  // plainly (he may not know he is still paying), with the way to stop it. true when something was said.
  const tellReattached = (r: Verified[]) => {
    const x = r.find((v) => v.ok && v.active && v.reattached);
    if (!x) return false;
    const body = L(x.kind === 'hima' ? 'reHima' : 'reSelf');
    if (Platform.OS === 'web') showToast(body);
    else
      Alert.alert(L('reT'), body, [
        { text: L('manage'), onPress: () => manage() },
        { text: 'OK', style: 'cancel' },
      ]);
    return true;
  };

  /** Quietly asks Apple what this Apple ID already pays for: lets him in when it is his, says so when it is another account's. */
  const checkApple = async () => {
    if (!session || !iapAvailable()) return;
    const r = await restore();
    const kindOf = (id?: string) => (id?.includes('.hima.') ? 'hima' : id?.includes('.self.') ? 'self' : null);
    const other = r.filter((x) => x.error === 'other_account');
    setTaken([...new Set(other.map((x) => kindOf(x.product)).filter((k): k is 'hima' | 'self' => !!k))]);
    const who: Partial<Record<'hima' | 'self', string>> = {};
    for (const x of other) {
      const k = kindOf(x.product);
      if (k && x.owner) who[k] = x.owner;
    }
    setOwner(who);
    tellReattached(r);
    if (r.some((x) => x.ok && x.active)) {
      await refresh();
      loadMine();
      if (toApp) router.replace('/(tabs)' as never);
    }
  };

  // Coach yourself paid on another BBH account with this Apple ID: bring it here (it leaves the other account)
  const [moving, setMoving] = useState(false);
  const moveHere = async () => {
    if (moving) return;
    setMoving(true);
    const r = await restore(true).catch(() => [] as Verified[]);
    setMoving(false);
    if (r.some((x) => x.ok && x.active && x.kind === 'self')) {
      setTaken((t) => t.filter((k) => k !== 'self'));
      showToast(L('moved'));
      await refresh();
      loadMine();
      if (toApp) router.replace('/(tabs)' as never);
    } else showToast(L('notConfirmed'));
  };

  // try the store again (the first load is in the effect below)
  const loadStore = () => {
    setStore('loading');
    storeProducts().then((p) => {
      setProducts(p);
      setStore(Object.keys(p).length ? 'ready' : 'none');
    });
  };

  // waiting for an account that is already active elsewhere: look again every 30 s
  useEffect(() => {
    if (!gated) return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') refresh().catch(() => {});
    }, 30_000);
    return () => clearInterval(id);
  }, [gated, refresh]);

  useEffect(() => {
    if (toApp && (access === 'hima' || access === 'self' || access === 'coach')) router.replace('/(tabs)' as never);
  }, [toApp, access]);

  useEffect(() => {
    storeProducts().then((p) => {
      setProducts(p);
      setStore(Object.keys(p).length ? 'ready' : 'none');
    });
    trialEligible().then(setEligible);
    loadMine();
    checkApple().catch(() => {});
    return onPurchase(async (v: Verified) => {
      setBusy(false);
      if (v.ok && v.active) {
        showToast(L(v.kind === 'hima' ? 'doneHima' : 'done'));
        await refresh();
        loadMine();
        // Hima: straight to the chat, where his welcome and what he needs to start are waiting
        if (v.kind === 'hima') router.replace('/(tabs)/coach' as never);
        else if (toApp) router.replace('/(tabs)' as never);
      } else if (v.error === 'cancelled') {
        // also what Apple answers after "You are currently subscribed to this" + OK: look why
        checkApple().catch(() => {});
        return;
      }
      // charged by Apple but not confirmed by our server yet: never say "nothing was charged"
      else if (retryable(v)) showToast(L('checking'));
      else if (v.error === 'other_account') showToast(L('otherAccount'));
      else if (v.error === 'store') showToast(L('failed'));
      else showToast(L('notConfirmed'));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  const himaSku = months === 1 ? SKU.hima1 : months === 6 ? SKU.hima6 : SKU.hima3;
  const hima = pack === 'hima';
  const sku = hima ? himaSku : plan === 'yearly' ? SKU.selfYearly : SKU.selfMonthly;
  const prod = (id: string): StoreProduct | undefined => products[id];
  // a free trial only when the product itself has one AND this Apple ID can still get it AND this account
  // never had Coach yourself before (owner, Dec 21: a used free week is never offered again, even on another Apple ID)
  const trialOf = (id: string) => (eligible && !data.hadSelf ? (prod(id)?.freeTrialDays ?? 0) : 0);
  const trial = trialOf(sku);
  const priceOf = (id: string) => (prod(id) ? iso(prod(id)!.displayPrice) : store === 'loading' ? L('loading') : L('unavailable'));

  // signed out (looking around): make the account first; this page opens again once signed in
  const needAccount = (login: boolean) => {
    showToast(L('signIn'));
    set({ plansNext: true });
    // close this page first, so the sign-up pages are not stacked inside it
    goBack();
    setTimeout(() => router.push((login ? '/auth?mode=login' : '/onboarding') as never), 350);
  };

  // where the subscription this Apple ID already pays for is, and how to get to it
  const takenText = owner[pack] ? (owner[pack] === 'apple' ? L('ownerApple') : L('ownerEmail').replace('{e}', '\u2066' + owner[pack] + '\u2069')) : L('takenD');
  const leave = () => signOut().then(() => router.replace('/welcome' as never));
  // a clear box, not a small message: the card that explains it is at the top, far from the buy button
  const tellTaken = () => {
    if (Platform.OS === 'web') return showToast(takenText);
    Alert.alert(L('takenT'), takenText, [
      { text: L('signOut'), onPress: leave },
      { text: 'OK', style: 'cancel' },
    ]);
  };

  const pay = async (id: string) => {
    if (!session) return needAccount(false);
    if (!iapAvailable() || !prod(id)) return showToast(L('storeOff'));
    if (taken.includes(id.includes('.hima.') ? 'hima' : 'self')) return tellTaken();
    setBusy(true);
    const opened = await buy(id, session.user.id);
    if (!opened) {
      setBusy(false);
      showToast(L('failed'));
    }
    setTimeout(() => setBusy(false), 60_000);
  };

  const doRestore = async () => {
    if (!session) return needAccount(true);
    if (!iapAvailable()) return showToast(L('storeOff'));
    // he asked for it on this account: a Coach yourself subscription on another of his accounts moves here
    const r = await restore(true);
    if (r.some((x) => x.ok && x.active)) {
      if (!tellReattached(r)) showToast(L('restored'));
      await refresh();
      loadMine();
      if (toApp) router.replace('/(tabs)' as never);
    } else if (r.some((x) => x.error === 'other_account')) showToast(L('otherAccount'));
    else if (r.some(retryable)) showToast(L('checking'));
    else showToast(L('nothing'));
  };

  // Apple's own page to manage or cancel; the web page when the store module isn't there
  const manage = () =>
    manageSubscription().then((ok) => {
      if (!ok) Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {});
    });

  // the same account deletion as Profile (data.deleteAccount -> the delete-account server function), two taps
  const deleteAccount = async () => {
    if (deleting) return;
    if (!confirmDelete) {
      // step 1 of 2: paying Apple or paid Hima directly? say what deleting does first
      if ((await askBeforeDelete(ar ? 'ar' : 'en', data)) !== 'delete') return;
      setConfirmDelete(true);
      showToast(L('deleteConfirm'));
      return;
    }
    setDeleting(true);
    const err = await data.deleteAccount();
    setDeleting(false);
    setConfirmDelete(false);
    if (err) return showToast(L('deleteFailed'));
    showToast(L('deleted'));
    app.reset();
    AsyncStorage.multiRemove(['bbh:set-drafts', 'bbh:supps']).catch(() => {});
    if (Platform.OS !== 'web')
      Notifications.getAllScheduledNotificationsAsync()
        .then((all) => Promise.all(all.filter((x) => x.identifier.startsWith('supp:')).map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier))))
        .catch(() => {});
    router.dismissAll();
    router.replace('/welcome' as never);
  };

  const tab = (id: 'hima' | 'self') => {
    const on = pack === id;
    return (
      <Press style={{ flex: 1 }} onPress={() => setPack(id)} accessibilityLabel={L(id)} role="tab" state={{ selected: on }}>
        <View style={{ borderRadius: 999, minHeight: 40, justifyContent: 'center', alignItems: 'center', backgroundColor: on ? c.lime : 'transparent' }}>
          <Txt w={800} size={12.5} color={on ? c.onLime : c.muted}>
            {L(id)}
          </Txt>
        </View>
      </Press>
    );
  };

  const priceCard = (on: boolean, onPress: (() => void) | undefined, title: string, sub: string | null, id: string, per: string, note?: string, badge?: string) => {
    const has = !!prod(id);
    return (
      <Press onPress={onPress} role="radio" state={{ selected: on }} accessibilityLabel={`${title}, ${has ? `${prod(id)!.displayPrice} ${per}` : priceOf(id)}`}>
        <View>
          <Card padV={12} padH={14} style={{ borderWidth: 2 }} border={on ? c.limeText : 'transparent'}>
            <Row between>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13}>
                  {title}
                </Txt>
                {sub ? (
                  <Txt size={11} muted>
                    {n(sub)}
                  </Txt>
                ) : null}
                {note ? (
                  <Txt size={11} lime>
                    {n(note)}
                  </Txt>
                ) : null}
              </View>
              <View style={{ alignItems: d.alignEnd }}>
                {has ? (
                  <Txt v="num" size={18} align="end">
                    {iso(prod(id)!.displayPrice)}
                  </Txt>
                ) : store === 'loading' ? (
                  <ActivityIndicator color={c.muted} />
                ) : (
                  <Txt size={11} muted align="end">
                    {L('unavailable')}
                  </Txt>
                )}
                {has ? (
                  <Txt size={11} muted align="end">
                    {per}
                  </Txt>
                ) : null}
              </View>
            </Row>
          </Card>
          {badge ? (
            <View style={{ position: 'absolute', top: -sc(9), [d.end]: sc(12), backgroundColor: c.lime, borderRadius: 999, paddingVertical: sc(3), paddingHorizontal: sc(9) }}>
              <Txt w={700} size={10} color={c.onLime}>
                {n(badge)}
              </Txt>
            </View>
          ) : null}
        </View>
      </Press>
    );
  };

  // a subscription of this tab's kind: the other kind can still be bought
  const mine = subs.find((x) => x.kind === pack) ?? null;
  const yearP = prod(SKU.selfYearly);
  const monthP = prod(SKU.selfMonthly);
  // "save x%" and "x a month" only from the real store prices (same currency), never a fixed number
  const saving = yearP?.price && monthP?.price ? Math.round((1 - yearP.price / (monthP.price * 12)) * 100) : null;
  const perMonthOfYear = (() => {
    if (!yearP?.price || !yearP.currency) return null;
    try {
      return new Intl.NumberFormat(ar ? 'ar-EG-u-nu-latn' : 'en-US', { style: 'currency', currency: yearP.currency }).format(Math.floor((yearP.price / 12) * 100) / 100);
    } catch {
      return null;
    }
  })();
  const features = hima ? (['h1', 'h2', 'h3', 'h4'] as const) : (['s1', 's2', 's3', 's4'] as const);
  const perOf = (id: string) => L(id === SKU.hima1 || id === SKU.selfMonthly ? 'per1' : id === SKU.hima3 ? 'per3' : id === SKU.hima6 ? 'per6' : 'perYear');
  // the chosen price and its terms, right above the buy button
  const summary = prod(sku) ? (trial ? L('summaryTrial', `${iso(prod(sku)!.displayPrice)} ${perOf(sku)}`, trial) : L('summary', `${iso(prod(sku)!.displayPrice)} ${perOf(sku)}`)) : null;
  const legalLink = (label: string, onPress: () => void) => (
    <Press onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: sc(6) }} role="link">
      <Txt size={11} w={600} muted align="center" style={{ textDecorationLine: 'underline' }}>
        {label}
      </Txt>
    </Press>
  );

  return (
    <>
    <Screen
      gap={12}
    >
      <Row between style={{ marginTop: sc(8) }}>
        {gated ? (
          <Press onPress={() => signOut().then(() => router.replace('/welcome' as never))} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt size={12} w={600} muted>
              {L('signOut')}
            </Txt>
          </Press>
        ) : (
          <IconBtn name="close" onPress={goBack} />
        )}
        <Press onPress={doRestore} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Txt size={12} w={600} muted>
            {L('restore')}
          </Txt>
        </Press>
      </Row>

      <Rise i={0} style={{ alignItems: 'center', gap: sc(8), marginTop: sc(2) }}>
        <Logo kind="mark" height={28} />
        <Txt v="display" size={28} align="center">
          {L('title')}
        </Txt>
      </Rise>

      {/* the two packages */}
      <View style={{ flexDirection: d.row, padding: 2, borderRadius: 999, backgroundColor: c.panel2 }}>
        {tab('hima')}
        {tab('self')}
      </View>

      <Rise key={pack} i={1} style={{ gap: sc(10) }}>
        <Txt size={12.5} muted style={{ lineHeight: sc(19) }}>
          {hima ? L('himaSub') : L('selfSub')}
          {toApp ? `\n\n${hima ? L('gateHima') : trialOf(SKU.selfYearly) ? L('gateSelf', undefined, trialOf(SKU.selfYearly)) : L('gateSelfNoTrial')}` : ''}
        </Txt>
        {features.map((k) => (
          <Row key={k}>
            <Icon name="check" size={sc(16)} color={c.limeText} />
            <Txt w={700} size={13} style={{ flex: 1 }}>
              {L(k)}
            </Txt>
          </Row>
        ))}
      </Rise>

      {/* the plans first, so the price is seen before the photos */}
      <View style={{ gap: sc(12), marginTop: sc(6) }}>
        {!mine && taken.includes(pack) ? (
          <Card padV={12} padH={14} style={{ borderWidth: 2 }} border={c.orange}>
            <Txt w={700} size={13}>
              {L('takenT')}
            </Txt>
            <Txt size={12} muted style={{ marginTop: sc(4), lineHeight: sc(18) }}>
              {takenText}
            </Txt>
            {pack === 'self' ? (
              <View style={{ marginTop: sc(10), gap: sc(6) }}>
                <Btn title={moving ? L('wait') : L('moveBtn')} onPress={moveHere} />
                <Txt size={11} muted align="center">
                  {L('moveNote')}
                </Txt>
              </View>
            ) : null}
            <Press onPress={() => signOut().then(() => router.replace('/welcome' as never))} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt size={13} w={700} color={c.orange}>
                {L('signOut')}
              </Txt>
            </Press>
          </Card>
        ) : null}
        {mine ? (
          <Card padV={12} padH={14} style={{ borderWidth: 2 }} border={c.limeText}>
            <Txt w={700} size={13}>
              {L('active', L(mine.kind === 'hima' ? 'hima' : 'self'))}
            </Txt>
            {/* Hima: the package's own last day (the weeks he paid for), not Apple's next billing moment */}
            {mine.kind === 'hima' && data.profile?.package_start && data.profile.package_weeks ? (
              <Txt size={11} muted>
                {n(L('pkgEnds', day(new Date(new Date(`${data.profile.package_start}T12:00:00`).getTime() + (data.profile.package_weeks * 7 - 1) * 86400000).toISOString())))}
              </Txt>
            ) : mine.expires_at ? (
              <Txt size={11} muted>
                {n(L('until', day(mine.expires_at)))}
              </Txt>
            ) : null}
          </Card>
        ) : null}
        {hima ? (
          <>
            {priceCard(months === 1, () => setMonths(1), L('months1'), L('monthlyD'), SKU.hima1, L('per1'))}
            {priceCard(months === 3, () => setMonths(3), L('months3'), L('renew3'), SKU.hima3, L('per3'), undefined, L('popular'))}
            {priceCard(months === 6, () => setMonths(6), L('months6'), L('renew6'), SKU.hima6, L('per6'), undefined, L('best'))}
          </>
        ) : (
          <>
            {priceCard(
              plan === 'yearly',
              () => setPlan('yearly'),
              L('yearly'),
              yearP ? (trialOf(SKU.selfYearly) ? L('yearlyD', iso(yearP.displayPrice), trialOf(SKU.selfYearly)) : L('yearlyNoTrial', iso(yearP.displayPrice))) : null,
              SKU.selfYearly,
              L('perYear'),
              perMonthOfYear ? L('yearlyEq', iso(perMonthOfYear)) : undefined,
              saving != null && saving > 0 ? L('save', String(saving)) : undefined,
            )}
            {priceCard(
              plan === 'monthly',
              () => setPlan('monthly'),
              L('monthly'),
              monthP ? (trialOf(SKU.selfMonthly) ? L('monthlyTrialD', iso(monthP.displayPrice), trialOf(SKU.selfMonthly)) : L('monthlyD')) : null,
              SKU.selfMonthly,
              L('perMonth'),
            )}
          </>
        )}
      </View>

      {hima ? (
        <View style={{ gap: sc(8), marginTop: sc(4) }}>
          <Row between>
            <Txt w={800} size={14}>
              {L('results')}
            </Txt>
            <Txt size={11} w={700} color={c.limeText}>
              {L('resultsWeeks')}
            </Txt>
          </Row>
          <ScrollView horizontal scrollsToTop={false} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -sc(18) }} contentContainerStyle={{ paddingHorizontal: sc(18), gap: sc(10) }}>
            {RESULTS.map((src, i) => (
              <View key={i} style={{ width: sc(230), height: sc(230), borderRadius: sc(16), overflow: 'hidden', backgroundColor: c.panel2 }}>
                <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={`${L('before')} / ${L('after')}`} />
                <View style={{ position: 'absolute', top: sc(8), left: sc(8), paddingHorizontal: sc(8), paddingVertical: sc(3), borderRadius: 999, backgroundColor: 'rgba(2,12,15,0.72)' }}>
                  <Txt size={10} w={700} color="#F5F5F0">
                    {L('before')}
                  </Txt>
                </View>
                <View style={{ position: 'absolute', top: sc(8), right: sc(8), paddingHorizontal: sc(8), paddingVertical: sc(3), borderRadius: 999, backgroundColor: '#FC931F' }}>
                  <Txt size={10} w={800} color="#020C0F">
                    {L('after')}
                  </Txt>
                </View>
              </View>
            ))}
          </ScrollView>
          <Txt size={11} muted style={{ lineHeight: sc(15) }}>
            {L('resultsNote')}
          </Txt>
        </View>
      ) : null}

      {/* the buy button sits after the prices and details, so they are read first */}
        <View style={{ gap: sc(6), marginTop: sc(8) }}>
          {!mine && summary ? (
            <Txt size={12} w={700} align="center">
              {n(summary)}
            </Txt>
          ) : null}
          {!mine && taken.includes(pack) ? (
            <Txt size={12} w={700} color={c.orange} align="center">
              {L('takenT')}
            </Txt>
          ) : null}
          {!mine && store === 'none' ? (
            <Press onPress={loadStore} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt size={12} w={700} color={c.orange} align="center">
                {L('retry')}
              </Txt>
            </Press>
          ) : null}
          {mine ? (
            <Btn title={L('manage')} onPress={manage} />
          ) : (
            <Btn
              title={busy ? L('wait') : hima ? L('joinHima') : trial ? L('trial') : L(plan === 'yearly' ? 'subYearly' : 'subMonthly')}
              onPress={() => !busy && pay(sku)}
            />
          )}
          <Txt size={11} muted align="center" style={{ lineHeight: sc(15) }}>
            {L('apple')}
          </Txt>
          <Row gap={4} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {legalLink(L('eula'), () => Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'))}
            {legalLink(L('terms'), () => router.push('/legal' as never))}
          </Row>
        </View>
      {gated ? (
        // Apple: an account made in the app can be deleted from inside it, also from this page
        <Card padV={6} padH={12} style={{ marginTop: sc(10) }}>
          <Press onPress={deleteAccount} accessibilityLabel={L('deleteAcc')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Row>
              <Icon name="trash" size={sc(16)} color={c.red} />
              <Txt w={700} size={13} color={c.red} style={{ flex: 1 }}>
                {L(confirmDelete ? 'deleteConfirm' : 'deleteAcc')}
              </Txt>
              {deleting ? <ActivityIndicator color={c.red} /> : null}
            </Row>
          </Press>
          <Txt size={11} muted style={{ lineHeight: sc(15) }}>
            {L('deleteNote')}
          </Txt>
          {legalLink(L('manage'), manage)}
        </Card>
      ) : null}
    </Screen>
      {/* on an iPhone this page is a sheet above the app, so the app's own message bar is hidden behind it */}
      {Platform.OS === 'ios' ? <Toast /> : null}
    </>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
