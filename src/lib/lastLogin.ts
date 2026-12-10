import AsyncStorage from '@react-native-async-storage/async-storage';

// How this phone last signed in (kept across sign-out), so the login page can say
// "Last time: Sign in with Apple" or fill the email. Two BBH accounts for one person
// (Apple once, email another time) is the most common sign-in mix-up.
export type LastLogin = { how: 'apple' | 'email'; email?: string };
const KEY = 'bbh:lastLogin';

export async function rememberLogin(how: LastLogin['how'], email?: string | null) {
  const v: LastLogin = how === 'email' && email ? { how, email: email.trim().toLowerCase() } : { how };
  await AsyncStorage.setItem(KEY, JSON.stringify(v)).catch(() => {});
}

export async function lastLogin(): Promise<LastLogin | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as LastLogin;
    return v && (v.how === 'apple' || v.how === 'email') ? v : null;
  } catch {
    return null;
  }
}
