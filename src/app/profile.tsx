import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, TextInput, View } from 'react-native';

import { useActivity } from '../components/Activity';

import { AvatarPicker } from '../components/AvatarPicker';
import { Icon, IconName } from '../components/Icon';
import { ask } from '../components/Dash';
import { askFace, canLock } from '../components/Lock';
import { askBeforeDelete } from '../components/stopApple';
import { NotifPrompt } from '../components/NotifPrompt';
import { Screen } from '../components/Screen';
import { Label, Txt } from '../components/Txt';
import { Avatar, Bar, Card, Divider, IconBtn, Pill, Press, Rise, Row, Seg, Toggle } from '../components/ui';
import { goBack } from '../data/nav';
import { askNotifications, notificationStatus } from '../data/supplements';
import { useK } from '../i18n/coach';
import { useL } from '../i18n/local';
import { useApp, useDir, useUI } from '../state/app';
import { freeActive, useData } from '../state/data';
import { startTour } from '../state/tour';
import { sc } from '../theme/scale';

const W = {
  healthAndroid: ['Health Connect', 'Health Connect'],
  healthOn: ['Connected', 'متصل'],
  healthConnect: ['Connect', 'اربط'],
  needBuild: ['Reading health data works in the App Store version of the app.', 'قراءة البيانات الصحية تعمل في نسخة المتجر من التطبيق.'],
  denied: ['Allow steps and calories in your phone settings to see them here.', 'اسمح بالخطوات والسعرات من إعدادات هاتفك لتظهر هنا.'],
  noPkg: ['No package yet', 'لا توجد باقة بعد'],
  since: ['since {x}', 'منذ {x}'],
  freeUntil: ['Free access until {x}', 'وصول مجاني حتى {x}'],
  freeOpen: ['Free access', 'وصول مجاني'],
  notifOff: ['Notifications are off for BuiltByHima. Turn them on in Settings > Notifications.', 'الإشعارات متوقفة لتطبيق BuiltByHima. فعّلها من الإعدادات ثم الإشعارات.'],
} as const;

// 11 · Me: package, reminders, theme (Dark / Light / Auto), language, health sync
export default function Profile() {
  const app = useApp();
  const { c, t, n, set, reminders, showToast } = app;
  const k = useK();
  const d = useDir();
  const data = useData();
  const p = data.program;
  const L = useL(W);
  // the same health link as Home's Activity card (Apple Health on iPhone, Health Connect on Android)
  const health = useActivity();
  // the testing section is for the developer build and for the coach only
  const showTesting = __DEV__ || app.isCoach || data.profile?.role === 'coach';
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickAv, setPickAv] = useState(false);
  const [editName, setEditName] = useState<string | null>(null);
  const saveName = () => {
    if (editName === null) return;
    const name = editName.trim().slice(0, 40);
    setEditName(null);
    if (name === app.name.trim()) return;
    app.set({ name });
    if (data.session) data.saveProfile({ full_name: name }).catch(() => {});
  };

  const leave = () => {
    app.reset();
    // this person's typed sets and supplements must not show for the next one on this phone
    AsyncStorage.multiRemove(['bbh:set-drafts', 'bbh:supps']).catch(() => {});
    if (Platform.OS !== 'web')
      Notifications.getAllScheduledNotificationsAsync()
        .then((all) => Promise.all(all.filter((x) => x.identifier.startsWith('supp:')).map((x) => Notifications.cancelScheduledNotificationAsync(x.identifier))))
        .catch(() => {});
    router.dismissAll();
    router.replace('/welcome');
  };
  const signOut = async () => {
    await data.signOut();
    leave();
  };
  const deleteAccount = async () => {
    if (busy) return; // a second tap while deleting sent a second call whose error showed after a good delete
    // Apple asks for a clear way to delete the account: two taps, no email needed
    if (!confirmDelete) {
      // step 1 of 2: paying Apple or paid Hima directly? say what deleting does first
      if ((await askBeforeDelete(app.lang, data)) !== 'delete') return;
      setConfirmDelete(true);
      showToast(t('me.deleteConfirm'));
      return;
    }
    setBusy(true);
    const err = await data.deleteAccount();
    setBusy(false);
    setConfirmDelete(false);
    if (err) return showToast(t(err === 'offline' ? 'auth.err.offline' : 'auth.err.failed'));
    showToast(t('me.deleted'));
    leave();
  };

  const reminder = (key: keyof typeof reminders, icon: IconName, title: string, sub?: string) => (
    <ItemRow icon={icon} title={title} sub={sub}>
      <Toggle
        on={reminders[key] ?? true}
        onChange={async (v) => {
          set({ reminders: { ...reminders, [key]: v } });
          // turning a reminder on is the moment to ask for notifications (never at first open)
          if (v && Platform.OS !== 'web' && !(await askNotifications()) && (await notificationStatus()) === 'denied') showToast(L('notifOff'));
        }}
      />
    </ItemRow>
  );
  const chev = (
    <View style={{ transform: d.mirror }}>
      <Icon name="chev" size={sc(14)} color={c.muted} />
    </View>
  );

  return (
    <Screen>
      <AvatarPicker open={pickAv} onClose={() => setPickAv(false)} />
      <Rise i={0}>
        <Row gap={12}>
          <IconBtn name="back" mirror onPress={goBack} label={t('common.back')} />
          <Press onPress={() => setPickAv(true)} accessibilityLabel={app.lang === 'ar' ? 'غيّر صورتك الرمزية' : 'Change avatar'}>
            <View>
              <Avatar name={app.name || 'B'} size={52} />
              {/* small pencil: the avatar can be changed */}
              <View style={{ position: 'absolute', right: -2, bottom: -2, width: sc(20), height: sc(20), borderRadius: sc(10), backgroundColor: c.orange, borderWidth: 2, borderColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="cam" size={sc(10)} color="#fff" strokeWidth={2.2} />
              </View>
            </View>
          </Press>
          <View style={{ flex: 1 }}>
            {/* tap the name to change it here (no 5-step form); empty shows "Add your name" (Dec 22) */}
            {editName !== null ? (
              <TextInput
                value={editName}
                onChangeText={setEditName}
                autoFocus
                maxLength={40}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="done"
                onSubmitEditing={saveName}
                onBlur={saveName}
                placeholder={app.lang === 'ar' ? 'اسمك' : 'Your name'}
                placeholderTextColor={c.muted}
                style={{ color: c.fg, fontFamily: app.rtl ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: sc(17), paddingVertical: 2, textAlign: app.rtl ? 'right' : 'left' }}
              />
            ) : (
              <Press onPress={() => setEditName(app.name)} accessibilityLabel={app.lang === 'ar' ? 'تعديل الاسم' : 'Edit name'}>
                <Txt w={800} size={17} numberOfLines={1} muted={!app.name.trim()}>
                  {app.name.trim() || (app.lang === 'ar' ? 'أضف اسمك' : 'Add your name')}
                </Txt>
              </Press>
            )}
            <Txt size={11} muted>
              {t(app.coached ? 'me.coached' : 'me.self')}
              {data.profile?.created_at
                ? ` · ${L('since', {
                    x: new Date(data.profile.created_at).toLocaleDateString(app.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'short', year: 'numeric' }),
                  })}`
                : ''}
            </Txt>
            {data.session?.user.email ? (
              <Txt size={11} muted latin={!data.session.user.email.endsWith('privaterelay.appleid.com')}>
                {data.session.user.email.endsWith('privaterelay.appleid.com')
                  ? app.lang === 'ar'
                    ? 'مسجّل عبر Apple (البريد مخفي)'
                    : 'Signed in with Apple (email hidden)'
                  : data.session.user.email}
              </Txt>
            ) : null}
            {data.profile && data.profile.role !== 'coach' && freeActive(data.profile.free_until) ? (
              <Txt size={11} w={700} lime>
                {data.profile.free_until!.slice(0, 4) >= '2099'
                  ? L('freeOpen')
                  : L('freeUntil', {
                      x: new Date(`${data.profile.free_until!.slice(0, 10)}T12:00:00`).toLocaleDateString(app.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }),
                    })}
              </Txt>
            ) : null}
          </View>
        </Row>
      </Rise>

      {app.isCoach ? (
        <Rise i={1}>
          <Card
            highlight
            onPress={() => {
              set({ coachMode: true });
              router.replace('/coach');
            }}
          >
            <Row between>
              <View style={{ flex: 1 }}>
                <Label lime>{k('dashboard')}</Label>
                <Txt size={12} muted style={{ marginTop: sc(3) }}>
                  {k('dashboardD')}
                </Txt>
              </View>
              {chev}
            </Row>
          </Card>
        </Rise>
      ) : null}

      <Rise i={1}>
        {app.coached ? (
          <Card highlight>
            <Row between>
              <Label lime>{t('me.package')}</Label>
              {data.profile && !data.profile.package_name ? <Pill>{t('me.pending')}</Pill> : <Pill lime>{t('me.active')}</Pill>}
            </Row>
            {data.profile && !(data.profile.package_start && data.profile.package_weeks) ? (
              // no package yet: no made-up weeks or days left
              <Txt v="display" size={18} style={{ marginTop: sc(5) }}>
                {L('noPkg')}
              </Txt>
            ) : (
              <>
                <Txt v="display" size={18} style={{ marginTop: sc(5), marginBottom: sc(8) }}>
                  {data.profile?.package_name || t('me.pkgName')}
                </Txt>
                <Bar value={p.week / p.total} />
                <Row between style={{ marginTop: sc(6) }}>
                  <Txt size={11} muted>
                    {t('me.pkgWeek', { n: p.week, total: p.total })}
                  </Txt>
                  <Txt size={11} w={700}>
                    {t('me.left', { n: p.daysLeft })}
                  </Txt>
                </Row>
              </>
            )}
          </Card>
        ) : (
          <Card highlight onPress={() => router.push('/pro')}>
            <Row between>
              <View>
                <Label lime>{t('me.pro')}</Label>
                <Txt v="display" size={18} style={{ marginTop: sc(5) }}>
                  {t('pro.sub')}
                </Txt>
              </View>
              {chev}
            </Row>
          </Card>
        )}
      </Rise>

      <Rise i={2} style={{ gap: sc(8) }}>
        <Label>{t('me.reminders')}</Label>
        <NotifPrompt />
        <Card padV={4} padH={12}>
          {reminder('meals', 'food', t('me.rMeals'), t('me.rMealsD'))}
          <Divider />
          {reminder('workout', 'train', t('me.rWorkout'), t('me.rWorkoutD'))}
          <Divider />
          {reminder('water', 'drop', t('me.rWater'), t('me.rWaterD'))}
          <Divider />
          {reminder('rest', 'sleep', t('me.rRest'))}
          <Divider />
          {reminder('checkin', 'scale', t('me.rCheckin'), t('me.rCheckinD'))}
          <Divider />
          {reminder('motivation', 'spark', t('me.rMotiv'), t('me.rMotivD'))}
        </Card>
      </Rise>

      <Rise i={3} style={{ gap: sc(8) }}>
        <Label>{t('me.settings')}</Label>
        <Card padV={4} padH={12}>
          <ItemRow icon={app.isDark ? 'sleep' : 'sun'} title={t('me.theme')}>
            <Seg
              value={app.themePref}
              onChange={(v) => set({ themePref: v })}
              options={[
                { value: 'dark', label: t('me.dark') },
                { value: 'light', label: t('me.light') },
                { value: 'auto', label: t('me.auto') },
              ]}
            />
          </ItemRow>
          <Divider />
          <ItemRow icon="globe" title={t('me.language')}>
            <Seg
              value={app.lang}
              onChange={(v) => set({ lang: v })}
              options={[
                { value: 'en', label: 'English' },
                { value: 'ar', label: 'العربية' },
              ]}
            />
          </ItemRow>
          <Divider />
          <ItemRow icon="lock" title={t('me.lock')} sub={t('me.lockD')}>
            <Toggle
              on={app.lock}
              onChange={async (v) => {
                if (!v) return set({ lock: false });
                // switching it on: the phone must be able to check him, and he proves it once now
                if (!(await canLock())) return app.showToast(t('me.lockNone'));
                if (await askFace(t('lock.prompt'))) set({ lock: true });
              }}
            />
          </ItemRow>
          <Divider />
          <Press
            disabled={health.on}
            accessibilityLabel={Platform.OS === 'android' ? L('healthAndroid') : t('me.health')}
            onPress={async () => {
              const st = await health.connect();
              if (st === 'unavailable') showToast(L('needBuild'));
              else if (st === 'denied') showToast(L('denied'));
            }}
          >
            <ItemRow icon="watch" title={Platform.OS === 'android' ? L('healthAndroid') : t('me.health')}>
              <Txt size={11} w={700} color={health.on ? c.limeText : c.muted}>
                {L(health.on ? 'healthOn' : 'healthConnect')}
              </Txt>
            </ItemRow>
          </Press>
        </Card>
      </Rise>

      <Rise i={4}>
        <Card padV={4} padH={12}>
          <Press onPress={() => router.push('/onboarding?edit=1' as never)}>
            <ItemRow icon="me" title={t('me.details')} sub={t('me.detailsD')}>
              {chev}
            </ItemRow>
          </Press>
          <Divider />
          <Press onPress={() => router.navigate('/(tabs)/progress')}>
            <ItemRow icon="chart" title={t('me.progress')}>
              {chev}
            </ItemRow>
          </Press>
          <Divider />
          <Press onPress={() => router.push('/checkin')}>
            <ItemRow icon="scale" title={t('me.checkin')}>
              {chev}
            </ItemRow>
          </Press>
          {!app.isCoach ? (
            <>
              <Divider />
              {/* replay the in-app tour (Dec 19): Coach with Hima for 1-on-1 clients, Coach yourself for everyone else */}
              <Press
                onPress={() => {
                  router.navigate('/(tabs)' as never);
                  setTimeout(() => startTour(app.coached ? 'hima' : 'self', data.preview), 600);
                }}
              >
                <ItemRow icon="play" title={app.lang === 'ar' ? 'أعِد جولة التطبيق' : 'Replay the app tour'}>
                  {chev}
                </ItemRow>
              </Press>
            </>
          ) : null}
          {!app.coached && !app.isCoach ? (
            <>
              <Divider />
              <Press
                onPress={async () => {
                  if (!(await ask(t('me.startOverQ'), t('me.startOverYes'), app.lang === 'ar' ? 'إلغاء' : 'Cancel'))) return;
                  const err = await data.startOver();
                  showToast(err ? t('auth.err.failed') : t('me.startOverDone'));
                }}
              >
                <ItemRow icon="refresh" title={t('me.startOver')} sub={t('me.startOverD')}>
                  {chev}
                </ItemRow>
              </Press>
            </>
          ) : null}
          <Divider />
          <Press onPress={() => router.push('/legal' as never)}>
            <ItemRow icon="file" title={t('me.legal')}>
              {chev}
            </ItemRow>
          </Press>
        </Card>
      </Rise>

      <Rise i={5} style={{ gap: sc(8) }}>
        <Label>{t('me.account')}</Label>
        <Card padV={4} padH={12}>
          <Press onPress={signOut}>
            <ItemRow icon="logout" title={t('me.signOut')}>
              {chev}
            </ItemRow>
          </Press>
          <Divider />
          <Press onPress={deleteAccount} accessibilityLabel={t('me.delete')}>
            <Row style={{ paddingVertical: sc(9) }}>
              <View style={{ width: sc(30), height: sc(30), borderRadius: sc(10), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="trash" size={sc(16)} color={c.red} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={13} color={c.red}>
                  {t(confirmDelete ? 'me.deleteConfirm' : 'me.delete')}
                </Txt>
                <Txt size={11} muted>
                  {t('me.deleteD')}
                </Txt>
              </View>
              {busy ? <ActivityIndicator color={c.red} /> : null}
            </Row>
          </Press>
        </Card>
      </Rise>

      {showTesting ? (
      <Rise i={6} style={{ gap: sc(8) }}>
        <Label>{t('me.preview')}</Label>
        <Card padV={4} padH={12}>
          <Press onPress={() => router.push('/pro')}>
            <ItemRow icon="gift" title={t('me.pro')} sub={t('me.proD')}>
              {chev}
            </ItemRow>
          </Press>
        </Card>
        <Txt size={10} muted align="center" style={{ marginTop: sc(6) }}>
          {t('me.version', { v: Constants.expoConfig?.version ?? '0.1.0' })}
        </Txt>
      </Rise>
      ) : null}
    </Screen>
  );
}

function ItemRow({ icon, title, sub, children }: { icon: IconName; title: string; sub?: string; children?: React.ReactNode }) {
  const { c } = useUI();
  return (
    <Row style={{ paddingVertical: sc(9) }}>
      <View style={{ width: sc(30), height: sc(30), borderRadius: sc(10), backgroundColor: c.panel2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={sc(16)} color={c.limeText} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt w={700} size={13}>
          {title}
          {sub ? (
            <Txt size={11} muted>
              {'  ·  '}
              {sub}
            </Txt>
          ) : null}
        </Txt>
      </View>
      {children}
    </Row>
  );
}

// one page failing shows a message on that page only (Dec 22)
export { PageError as ErrorBoundary } from '../components/ErrorBoundary';
