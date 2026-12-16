-- Coach with Hima welcome (owner, Dec 16): every new 1-on-1 client gets Hima's ready-made welcome in the chat
-- and, right after it, a card that starts the in-app "Coach with Hima" tour. One trigger covers both ways in:
-- Hima activated the email (coach_activate_client, or the invite used at sign-up in handle_new_user) or the
-- client paid through Apple (the iap function sets the package). The text is the same as the iap function's
-- welcome, so the two never send it twice. Sent once per client: a renewal or a restart never repeats it.

create or replace function private.welcome_hima_client()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach uuid;
  en text := $w$Welcome to 1-on-1 coaching with Hima! I'm glad you're here.

To build your plan, send me these here in the chat:
1. Your goal (lose fat, build muscle or both) and the weight you want to reach
2. Your weight, height and age today
3. Three photos: front, side and back (same light, fitted clothes)
4. How many days a week you can train, and where (gym or home)
5. Any injury, pain or health condition
6. Foods you love, foods you don't eat, and what you usually eat in a day
7. Your work hours and sleep times
8. Any supplements or medicines you take

As soon as I have them, I start building your workout and meal plan.$w$;
  ar text := $w$أهلًا بك في التدريب الخاص مع هيما! سعيد بانضمامك.

لأبدأ في بناء خطتك، أرسل لي هنا في المحادثة:
1. هدفك: خسارة الدهون أم بناء العضل أم الاثنان معًا، والوزن الذي تريد الوصول إليه
2. وزنك وطولك وعمرك اليوم
3. ثلاث صور: من الأمام ومن الجانب ومن الخلف (بالإضاءة نفسها وبملابس ضيقة)
4. كم يومًا في الأسبوع تستطيع التمرين، وأين: في النادي أم في البيت
5. أي إصابة أو ألم أو حالة صحية
6. الأكلات التي تحبها، وما لا تأكله، وما تأكله عادة في يومك
7. مواعيد عملك ونومك
8. أي مكملات أو أدوية تتناولها

بمجرد أن تصلني، أبدأ في تجهيز خطة التمرين والتغذية الخاصة بك.$w$;
  card text := '{"type":"tour","tour":"hima"}';
begin
  if new.role <> 'client' or not coalesce(new.coached, false) or new.package_start is null then return new; end if;
  if tg_op = 'UPDATE' and old.package_start is not distinct from new.package_start
     and old.coached is not distinct from new.coached then return new; end if;
  coach := coalesce(new.coach_id, (select p.id from public.profiles p where p.role = 'coach' order by p.created_at limit 1));
  if coach is null then return new; end if;
  -- the welcome (either language), once
  if not exists (select 1 from public.messages m where m.client_id = new.id and m.sender_id = coach
                  and (left(m.body, 30) = left(en, 30) or left(m.body, 20) = left(ar, 20))) then
    insert into public.messages(client_id, sender_id, body)
    values (new.id, coach, case when new.lang = 'ar' then ar else en end);
  end if;
  -- the tour card, once. Only after the app update that can show it is on phones (an older app would show
  -- a broken card): switched on with app_config hima_tour_card = 'on'.
  if exists (select 1 from public.app_config c where c.key = 'hima_tour_card' and c.value = 'on')
     and not exists (select 1 from public.messages m where m.client_id = new.id and m.kind = 'card' and m.body like '%"tour":"hima"%') then
    insert into public.messages(client_id, sender_id, body, kind, created_at)
    values (new.id, coach, card, 'card', now() + interval '1 second');
  end if;
  return new;
exception when others then
  -- never block a sign-up, an activation or a purchase
  raise warning 'welcome_hima_client: %', sqlerrm;
  return new;
end $$;

drop trigger if exists welcome_hima_client on public.profiles;
create trigger welcome_hima_client
  after insert or update of coached, package_start on public.profiles
  for each row execute function private.welcome_hima_client();

-- off until the app update with the tour card is published
insert into public.app_config(key, value) values ('hima_tour_card', 'off') on conflict (key) do nothing;
