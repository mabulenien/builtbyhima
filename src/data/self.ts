// People who use "Coach yourself": what one row holds and what they pay for.
import { ymd } from './coach';
import type { Face } from './faces';

export type SelfRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar: string | null;
  joined_at: string;
  free_until: string | null;
  product_id: string | null;
  price: number | null;
  currency: string | null;
  environment: string | null;
  purchased_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  auto_renew: boolean | null;
};
export type SelfPerson = SelfRow & { face: Face | null };

/** monthly / yearly = paying now; trial = Apple's free days; free = Hima gave access; ended = paid before; none = never paid */
export function selfPlan(p: SelfRow, now = Date.now()): { state: 'paid' | 'trial' | 'free' | 'ended' | 'none'; period: 'monthly' | 'yearly' | null } {
  const period = p.product_id?.endsWith('.yearly') ? 'yearly' : p.product_id?.endsWith('.monthly') ? 'monthly' : null;
  if (period && !p.revoked_at && p.expires_at && Date.parse(p.expires_at) > now) return { state: p.price === 0 ? 'trial' : 'paid', period };
  if (p.free_until && p.free_until >= ymd(new Date(now))) return { state: 'free', period: null };
  return { state: period ? 'ended' : 'none', period };
}
