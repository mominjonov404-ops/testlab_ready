-- Additive TestLab safeguards. Existing rows and unrelated application schemas are untouched.
ALTER TABLE public.tl_tests
  ADD COLUMN IF NOT EXISTS max_attempts smallint NOT NULL DEFAULT 1
  CHECK (max_attempts BETWEEN 1 AND 20);

CREATE OR REPLACE FUNCTION public.tl_submit_attempt(
  p_public_code uuid,
  p_student_name text,
  p_client_attempt_key uuid,
  p_answers jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
  v_test public.tl_tests%rowtype;
  v_question_count integer;
  v_key_count integer;
  v_score integer;
  v_max_score integer;
  v_attempt_id uuid;
  v_percentage numeric(5,2);
  v_prior_attempts integer;
begin
  if p_student_name is null or char_length(trim(p_student_name)) < 2 or char_length(trim(p_student_name)) > 100 then
    raise exception 'Ism va familiyani to‘g‘ri kiriting';
  end if;
  if p_client_attempt_key is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Test javoblari noto‘g‘ri yuborildi';
  end if;
  select * into v_test from public.tl_tests where public_code = p_public_code for update;
  if not found or v_test.status <> 'active' then raise exception 'Bu test yopilgan yoki mavjud emas'; end if;
  if v_test.closes_at is not null and v_test.closes_at <= now() then raise exception 'Test muddati tugagan'; end if;

  -- The row lock serializes concurrent submissions for this test. This is a name-based cap,
  -- not strong identity verification; student accounts or teacher-issued access codes are needed
  -- when students may freely change their names.
  select count(*) into v_prior_attempts from public.tl_attempts a
    where a.test_id=v_test.id and lower(btrim(a.student_name))=lower(btrim(p_student_name));
  if v_prior_attempts >= v_test.max_attempts then raise exception 'Bu ism uchun urinishlar limiti tugagan'; end if;

  select count(*) into v_question_count from public.tl_questions where test_id = v_test.id;
  select count(*) into v_key_count from public.tl_answer_keys where test_id = v_test.id;
  if v_question_count = 0 or v_question_count <> v_key_count or jsonb_array_length(p_answers) <> v_question_count then
    raise exception 'Test savollari yoki javoblari to‘liq emas';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_answers) as a(question_id uuid, selected_option integer)
    left join public.tl_questions q on q.id=a.question_id and q.test_id=v_test.id
    where q.id is null or a.selected_option is null or a.selected_option<0
      or a.selected_option>=jsonb_array_length(q.options)
  ) then raise exception 'Javob variantlaridan biri noto‘g‘ri'; end if;
  if (select count(distinct x.question_id) from jsonb_to_recordset(p_answers) as x(question_id uuid,selected_option integer)) <> v_question_count then
    raise exception 'Savol javoblari takrorlangan yoki yetishmayapti';
  end if;
  select coalesce(sum(case when a.selected_option=k.correct_option then q.points else 0 end),0),coalesce(sum(q.points),0)
    into v_score,v_max_score
    from jsonb_to_recordset(p_answers) as a(question_id uuid,selected_option integer)
    join public.tl_questions q on q.id=a.question_id and q.test_id=v_test.id
    join public.tl_answer_keys k on k.question_id=q.id and k.test_id=v_test.id;
  if v_max_score=0 then raise exception 'Test javob kaliti to‘liq emas'; end if;
  v_percentage:=round((v_score::numeric/v_max_score::numeric)*100,2);
  insert into public.tl_attempts(test_id,student_name,client_attempt_key,status,score,max_score,percentage,submitted_at)
    values(v_test.id,trim(p_student_name),p_client_attempt_key,'submitted',v_score,v_max_score,v_percentage,now())
    returning id into v_attempt_id;
  insert into public.tl_attempt_answers(attempt_id,question_id,selected_option,is_correct,points_earned)
    select v_attempt_id,q.id,a.selected_option,(a.selected_option=k.correct_option),case when a.selected_option=k.correct_option then q.points else 0 end
    from jsonb_to_recordset(p_answers) as a(question_id uuid,selected_option integer)
    join public.tl_questions q on q.id=a.question_id and q.test_id=v_test.id
    join public.tl_answer_keys k on k.question_id=q.id and k.test_id=v_test.id;

  -- The public submission endpoint must never return the score or answer correctness.
  return jsonb_build_object('attempt_id',v_attempt_id,'submitted_at',now());
end;
$function$;
