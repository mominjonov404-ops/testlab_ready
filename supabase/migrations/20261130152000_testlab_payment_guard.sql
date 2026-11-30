-- Validate every client-created payment submission against the active plan and owner's storage path.
CREATE OR REPLACE FUNCTION public.tl_validate_payment_submission()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
  v_price integer;
begin
  if (select auth.uid()) is null or (select auth.uid()) <> new.user_id then
    raise exception 'Faqat o‘z nomingizdan to‘lov yuborishingiz mumkin';
  end if;
  if new.status <> 'pending' or new.reviewed_at is not null or new.reviewed_by is not null then
    raise exception 'To‘lov yangi va tekshirilmagan holatda bo‘lishi kerak';
  end if;
  select price_uzs into v_price from public.tl_plans
    where code=new.plan_code and is_active=true and code <> 'free';
  if not found then raise exception 'Tanlangan tarif mavjud emas yoki faol emas'; end if;
  if new.amount_uzs <> v_price then raise exception 'To‘lov summasi tarif narxiga mos emas'; end if;
  if new.receipt_path is null or split_part(new.receipt_path,'/',1) <> new.user_id::text then
    raise exception 'Chek faqat foydalanuvchining shaxsiy papkasida bo‘lishi mumkin';
  end if;
  return new;
end;
$function$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgrelid='public.tl_payment_submissions'::regclass and tgname='tl_payment_submission_guard') then
    create trigger tl_payment_submission_guard
      before insert on public.tl_payment_submissions
      for each row execute function public.tl_validate_payment_submission();
  end if;
end $$;
