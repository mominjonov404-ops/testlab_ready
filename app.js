import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PUBLIC_TEST_FUNCTION, SUBMIT_TEST_FUNCTION } from "./config.js";

const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const state = { user:null, profile:null, isAdmin:false, tests:[], page:"dashboard", student:null, timer:null, questions:[], submitting:false };

function toast(message){ const el=$("#toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2800); }
function guardAsync(fn){return(...args)=>{try{return Promise.resolve(fn(...args)).catch(err=>{console.error("TestLab async error:",err);toast(err?.message||"Xatolik yuz berdi.");});}catch(err){console.error("TestLab async error:",err);toast(err?.message||"Xatolik yuz berdi.");}};}
function money(n){ return new Intl.NumberFormat("uz-UZ").format(Number(n||0))+" so‘m"; }
function escapeHtml(v=""){ return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function shortDate(v){ return v ? new Date(v).toLocaleDateString("uz-UZ",{day:"2-digit",month:"short",year:"numeric"}) : "—"; }
function publicUrl(code){ return location.origin+location.pathname+"?test="+code; }

async function boot(){
  const params = new URLSearchParams(location.search);
  if(params.has("test")){ $("#public-root").classList.remove("hidden"); await renderPublicTest(params.get("test")); return; }
  const {data:{session}} = await db.auth.getSession();
  if(session?.user){ state.user=session.user; await enterApp(); } else showAuth();
}
function showAuth(){ $("#auth-screen").classList.remove("hidden"); $("#app-screen").classList.add("hidden"); }
function showApp(){ $("#auth-screen").classList.add("hidden"); $("#app-screen").classList.remove("hidden"); }
async function enterApp(){
  showApp();
  $("#user-email").textContent=state.user.email||"";
  $("#user-name").textContent=state.user.user_metadata?.full_name||state.user.email?.split("@")[0]||"O‘qituvchi";
  $("#user-avatar").textContent=($("#user-name").textContent[0]||"T").toUpperCase();
  const {data:adminData,error:adminError}=await db.rpc("tl_is_admin");
  state.isAdmin=!adminError && adminData===true;
  $(".admin-only").classList.toggle("hidden",!state.isAdmin);
  await loadTests();
  await renderPage("dashboard");
}
function authReturnUrl(){
  const url=new URL(".",window.location.href);
  url.search="";url.hash="";
  return url.toString();
}
async function loadTests(){
  const {data,error}=await db.from("tl_tests").select("*").order("created_at",{ascending:false});
  if(error){toast(error.message);return;}
  state.tests=data||[];
}
function showAuthMode(signup){
  $("#auth-title").textContent=signup?"Hisob yarating":"Xush kelibsiz";
  $("#auth-subtitle").textContent=signup?"O‘qituvchi kabinetini ochish uchun ma’lumotlarni kiriting.":"Testlaringizni yarating, tarqating va natijalarni boshqaring.";
  $("#name-wrap").classList.toggle("hidden",!signup);
  $("#auth-name").required=signup;
  $("#auth-submit").textContent=signup?"Ro‘yxatdan o‘tish":"Kirish";
  $("#auth-toggle").textContent=signup?"Hisobingiz bormi? Kirish":"Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting";
  $("#auth-form").dataset.mode=signup?"signup":"login";
}
$("#auth-toggle").addEventListener("click",()=>showAuthMode($("#auth-form").dataset.mode!=="signup"));
$("#forgot-password").addEventListener("click",guardAsync(async()=>{
  const email=$("#auth-email").value.trim();
  if(!email){toast("Avval email manzilingizni kiriting.");return;}
  const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:authReturnUrl()});
  if(error)toast(error.message);else toast("Parolni tiklash havolasi emailingizga yuborildi.");
}));

showAuthMode(false);
$("#auth-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const email=$("#auth-email").value.trim(), password=$("#auth-password").value;
  const signup=$("#auth-form").dataset.mode==="signup";
  $("#auth-submit").disabled=true;
  try{
    if(signup){
      const full_name=$("#auth-name").value.trim();
      const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name},emailRedirectTo:authReturnUrl()}});
      if(error) throw error;
      if(!data.session){toast("Tasdiqlash havolasi emailingizga yuborildi. Emailni tasdiqlang, keyin kiring.");showAuthMode(false);}
      else{state.user=data.user;await enterApp();}
    }else{
      const {data,error}=await db.auth.signInWithPassword({email,password});
      if(error) throw error; state.user=data.user; await enterApp();
    }
  }catch(err){toast(err.message||"Xatolik yuz berdi");}
  finally{$("#auth-submit").disabled=false;}
});
$("#signout").addEventListener("click",guardAsync(async()=>{const {error}=await db.auth.signOut();if(error)throw error;state.user=null;showAuth();}));
$("#main-nav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)guardAsync(renderPage)(b.dataset.page);});
$("#new-test-top").addEventListener("click",openCreate);
$("#close-create").addEventListener("click",closeCreate);
$("#cancel-create").addEventListener("click",closeCreate);
$("#add-question").addEventListener("click",()=>addQuestionEditor());
function openCreate(){ $("#create-test-form").reset(); $("#question-editor").innerHTML=""; addQuestionEditor(); $("#create-dialog").showModal(); }
function closeCreate(){ $("#create-dialog").close(); }
function addQuestionEditor(){
  const n=$$("#question-editor .question-box").length+1;
  const box=document.createElement("div");box.className="question-box";
  box.innerHTML=`<div class="question-top"><b>Savol ${n}</b><button type="button" class="text-btn danger remove-question">O‘chirish</button></div>
    <label class="field">Savol matni<input class="q-prompt" required maxlength="2000" placeholder="Savolni kiriting"></label>
    <div class="option-list">${[0,1,2,3].map((i)=>`<div class="option-line"><input type="radio" name="correct-${n}" value="${i}" ${i===0?"checked":""} aria-label="To‘g‘ri javob"><input class="q-option" type="text" required placeholder="Javob ${i+1}"></div>`).join("")}</div>
    <small class="muted tiny">Chapdagi doira orqali to‘g‘ri javobni belgilang.</small>`;
  box.querySelector(".remove-question").addEventListener("click",()=>{box.remove();renumberQuestions();});
  $("#question-editor").append(box);
}
function renumberQuestions(){$$("#question-editor .question-box").forEach((b,i)=>{b.querySelector(".question-top b").textContent="Savol "+(i+1);b.querySelectorAll('input[type="radio"]').forEach(r=>r.name=`correct-${i+1}`);});}
$("#create-test-form").addEventListener("submit",guardAsync(async e=>{
  e.preventDefault();
  const boxes=$$("#question-editor .question-box");
  const questions=boxes.map(box=>{
    const options=$$(".q-option",box).map(i=>i.value.trim());
    const selected=$('input[type="radio"]:checked',box);
    return {prompt:box.querySelector(".q-prompt").value.trim(),options,correct:Number(selected?.value??0)};
  });
  if(!questions.length||questions.some(q=>!q.prompt||q.options.some(x=>!x))){toast("Savollar va barcha javob variantlarini to‘ldiring.");return;}
  const payload={teacher_id:state.user.id,title:$("#test-title").value.trim(),subject:$("#test-subject").value.trim(),grade:$("#test-grade").value.trim(),description:$("#test-description").value.trim(),duration_minutes:$("#test-duration").value?Number($("#test-duration").value):null,max_attempts:Number($("#test-max-attempts").value||1),status:"draft"};
  const {data:test,error}=await db.from("tl_tests").insert(payload).select().single();
  if(error){toast(error.message);return;}
  for(let i=0;i<questions.length;i++){
    const q=questions[i];
    const {data:row,error:qerr}=await db.from("tl_questions").insert({test_id:test.id,position:i+1,prompt:q.prompt,options:q.options,points:1}).select().single();
    if(qerr){toast("Savol saqlanmadi: "+qerr.message);return;}
    const {error:kerr}=await db.from("tl_answer_keys").insert({test_id:test.id,question_id:row.id,correct_option:q.correct});
    if(kerr){toast("Javob kaliti saqlanmadi: "+kerr.message);return;}
  }
  closeCreate();toast("Test muvaffaqiyatli saqlandi.");await loadTests();await renderPage("tests");
}));
async function renderPage(page){
  state.page=page;
  $$(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  $("#page-title").textContent=({dashboard:"Boshqaruv",tests:"Testlarim",payments:"Tariflar va to‘lov",admin:"Admin panel"})[page]||"Boshqaruv";
  if(page==="admin"&&!state.isAdmin){toast("Admin ruxsati kerak.");return renderPage("dashboard");}
  if(page==="dashboard")return renderDashboard();
  if(page==="tests")return renderTestsPage();
  if(page==="payments")return renderPayments();
  if(page==="admin")return renderAdmin();
}
function statCard(label,value,icon){return `<div class="stat-card"><span>${label}</span><div class="stat-icon">${icon}</div><strong>${value}</strong></div>`;}
async function currentPlan(){
  const {data}=await db.from("tl_subscriptions").select("plan_code,ends_at,status").eq("user_id",state.user.id).eq("status","active").gt("ends_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(1).maybeSingle();
  return data;
}
async function renderDashboard(){
  const total=state.tests.length, active=state.tests.filter(t=>t.status==="active").length, closed=state.tests.filter(t=>t.status==="closed").length;
  const plan=await currentPlan();$("#plan-chip").textContent=(plan?.plan_code||"FREE").toUpperCase()+" TARIF";
  $("#page-content").innerHTML=`<div class="welcome"><div><span class="eyebrow">SHAXSIY KABINET</span><h1>Assalomu alaykum, ${escapeHtml(state.user.user_metadata?.full_name||"ustoz")}!</h1><p>Testlaringiz va o‘quvchilar natijalarini bir joydan boshqaring.</p></div><button class="btn primary" id="create-from-dash">＋ Test yaratish</button></div>
  <div class="stats-grid">${statCard("Jami testlar",total,"▤")}${statCard("Faol testlar",active,"◉")}${statCard("Yopilgan testlar",closed,"✓")}${statCard("Tarif",escapeHtml((plan?.plan_code||"Free").toUpperCase()),"◈")}</div>
  <div class="section-head"><div><h3>So‘nggi testlar</h3><p>Oxirgi yaratilgan testlaringiz</p></div><button class="btn soft" id="view-all-tests">Barchasi →</button></div><div id="recent-tests"></div>`;
  $("#create-from-dash").onclick=openCreate;$("#view-all-tests").onclick=guardAsync(()=>renderPage("tests"));
  renderTestCards($("#recent-tests"),state.tests.slice(0,4));
}
function renderTestCards(root,tests){
  if(!tests.length){root.innerHTML=`<div class="empty"><strong>Hali test yaratilmagan</strong>Birinchi testingizni yaratib, o‘quvchilaringiz bilan ulashing.</div>`;return;}
  root.innerHTML=`<div class="test-grid">${tests.map(t=>`<article class="test-card"><div class="test-meta"><span class="pill ${t.status}">${t.status==="active"?"FAOL":t.status==="closed"?"YOPILGAN":"QORALAMA"}</span><span>${escapeHtml(t.subject||"Fan belgilanmagan")}</span><span>${shortDate(t.created_at)}</span></div><h3>${escapeHtml(t.title)}</h3><div class="test-meta">${escapeHtml(t.grade||"")}${t.duration_minutes?` · ${t.duration_minutes} daqiqa`:""}</div><div class="test-actions">${t.status==="draft"?`<button class="btn primary activate-test" data-id="${t.id}">Faollashtirish</button>`:""}${t.status==="active"?`<button class="btn ghost close-test" data-id="${t.id}">Testni yopish</button><button class="btn soft copy-test" data-code="${t.public_code}">Linkni nusxalash</button>`:""}<button class="btn soft results-test" data-id="${t.id}">Natijalar</button></div></article>`).join("")}</div>`;
  root.onclick=guardAsync(handleTestActions);
}
async function handleTestActions(e){
  const activate=e.target.closest(".activate-test"),close=e.target.closest(".close-test"),copy=e.target.closest(".copy-test"),results=e.target.closest(".results-test");
  if(copy){await navigator.clipboard.writeText(publicUrl(copy.dataset.code));toast("Test havolasi nusxalandi.");return;}
  if(activate){const {error}=await db.from("tl_tests").update({status:"active"}).eq("id",activate.dataset.id);if(error)toast(error.message);else{toast("Test faollashtirildi.");await loadTests();await renderPage(state.page);}return;}
  if(close){if(!confirm("Testni yopasizmi? Havola ishlamaydi va test qayta ochilmaydi. Natijalar tarixda qoladi."))return;const {error}=await db.from("tl_tests").update({status:"closed"}).eq("id",close.dataset.id);if(error)toast(error.message);else{toast("Test yopildi. Natijalar tarixda saqlandi.");await loadTests();await renderPage(state.page);}return;}
  if(results){await renderResults(results.dataset.id);}
}
async function renderTestsPage(){
  $("#page-content").innerHTML=`<div class="welcome"><div><span class="eyebrow">TEST LIBRARY</span><h1>Testlarim</h1><p>Faol, qoralama va tarixdagi testlaringiz.</p></div><button class="btn primary" id="create-test-page">＋ Yangi test</button></div><div id="all-tests"></div>`;
  $("#create-test-page").onclick=openCreate;renderTestCards($("#all-tests"),state.tests);
}
async function renderResults(testId){
  const test=state.tests.find(t=>t.id===testId);if(!test)return;
  const {data:attempts,error}=await db.from("tl_attempts").select("*").eq("test_id",testId).eq("status","submitted").order("score",{ascending:false}).order("submitted_at",{ascending:true});
  if(error){toast(error.message);return;}
  const rows=attempts||[], avg=rows.length?Math.round(rows.reduce((s,a)=>s+Number(a.percentage),0)/rows.length):0;
  const top=rows.slice(0,3);
  const announcement=`📊 ${test.title} — TEST NATIJALARI\n\nJami qatnashchilar: ${rows.length} nafar\nO‘rtacha natija: ${avg}%\n\n🏆 TOP o‘quvchilar:\n${top.map((a,i)=>`${i+1}. ${a.student_name} — ${a.score}/${a.max_score} (${a.percentage}%)`).join("\n")||"Hozircha natija yo‘q"}\n\nBarcha qatnashchilarga rahmat!`;
  $("#page-content").innerHTML=`<div class="welcome"><div><span class="eyebrow">TEST NATIJALARI</span><h1>${escapeHtml(test.title)}</h1><p>${test.status==="closed"?"Yopilgan test · Tarixda saqlangan":"Faol test"}</p></div><button class="btn ghost" id="back-tests">← Orqaga</button></div>
  <div class="stats-grid">${statCard("Qatnashchilar",rows.length,"♙")}${statCard("O‘rtacha natija",avg+"%","◉")}${statCard("Eng yuqori",rows[0]?rows[0].percentage+"%":"—","★")}${statCard("Holat",test.status==="closed"?"Yopilgan":test.status,"✓")}</div>
  <div class="section-head"><div><h3>Qatnashchilar</h3><p>Natijalar eng yuqori balldan boshlab saralangan.</p></div><button class="btn primary" id="copy-announcement">Matnni nusxalash</button></div>
  <div class="panel" style="margin-bottom:15px"><h3>Natijalarni e’lon qilish matni</h3><textarea id="announcement-text" rows="7" style="width:100%;margin-top:10px;border:1px solid var(--line);border-radius:12px;padding:12px;font:13px/1.6 'DM Sans'">${escapeHtml(announcement)}</textarea></div>
  <div class="table-wrap"><table><thead><tr><th>#</th><th>O‘quvchi</th><th>Natija</th><th>Foiz</th><th>Topshirilgan vaqt</th></tr></thead><tbody>${rows.map((a,i)=>`<tr><td>${i+1}</td><td>${escapeHtml(a.student_name)}</td><td>${a.score}/${a.max_score}</td><td>${a.percentage}%</td><td>${new Date(a.submitted_at).toLocaleString("uz-UZ")}</td></tr>`).join("")||`<tr><td colspan="5">Hali topshirilgan test yo‘q.</td></tr>`}</tbody></table></div>`;
  $("#back-tests").onclick=guardAsync(()=>renderPage("tests"));$("#copy-announcement").onclick=guardAsync(async()=>{await navigator.clipboard.writeText($("#announcement-text").value);toast("E’lon matni nusxalandi.");});
}
async function renderPayments(){
  const [{data:plans,error:pErr},{data:methods,error:mErr},{data:subs}]=await Promise.all([
    db.from("tl_plans").select("*").eq("is_active",true).order("sort_order"),
    db.from("tl_payment_methods").select("*").eq("is_active",true).order("sort_order"),
    db.from("tl_subscriptions").select("*").eq("user_id",state.user.id).order("created_at",{ascending:false}).limit(5)
  ]);
  if(pErr||mErr){toast((pErr||mErr).message);return;}
  $("#page-content").innerHTML=`<div class="welcome"><div><span class="eyebrow">SUBSCRIPTION</span><h1>Tariflar va to‘lov</h1><p>Pro imkoniyatlarini faollashtirish uchun to‘lov chekini yuboring.</p></div></div>
  <div class="payment-grid">${(plans||[]).map(p=>`<div class="payment-card"><span class="pill">${p.code.toUpperCase()}</span><h3>${escapeHtml(p.name)}</h3><div class="card-number">${p.price_uzs?money(p.price_uzs):"Bepul"}</div><p class="muted tiny">${p.duration_days} kun · ${p.test_limit? p.test_limit+" ta test/oy":"Testlar cheklanmagan"}</p>${p.code!=="free"?`<button class="btn primary choose-plan" data-plan="${p.code}" data-price="${p.price_uzs}">Tarifni tanlash</button>`:""}</div>`).join("")}</div>
  <div class="section-head"><div><h3>To‘lov usullari</h3><p>To‘lovni amalga oshirib, chekni yuboring.</p></div></div>
  <div class="payment-grid">${(methods||[]).map(m=>`<div class="payment-card"><h3>${escapeHtml(m.title)}</h3><div class="muted tiny">${escapeHtml(m.bank_name)}</div><div class="card-number">${escapeHtml(m.card_number)}</div><div class="muted tiny">${escapeHtml(m.card_holder)}</div><p class="tiny muted">${escapeHtml(m.instructions)}</p><button class="btn soft copy-card" data-card="${escapeHtml(m.card_number)}">Karta raqamini nusxalash</button></div>`).join("")||`<div class="empty">Hozircha to‘lov usuli qo‘shilmagan.</div>`}</div>
  <div class="panel" style="margin-top:16px"><h3>Chek yuborish</h3><form id="payment-form"><label class="field">Tarif<select id="payment-plan" required>${(plans||[]).filter(p=>p.code!=="free").map(p=>`<option value="${p.code}" data-price="${p.price_uzs}">${escapeHtml(p.name)} — ${money(p.price_uzs)}</option>`).join("")}</select></label><label class="field">To‘lov summasi<input id="payment-amount" type="number" min="1" required readonly aria-readonly="true"></label><label class="field">To‘lov cheki (JPG, PNG yoki PDF)<input id="payment-receipt" type="file" accept="image/jpeg,image/png,application/pdf" required></label><label class="field">Izoh (ixtiyoriy)<textarea id="payment-note" rows="2"></textarea></label><button class="btn primary" type="submit">Chekni yuborish</button></form></div>
  <div class="section-head"><div><h3>To‘lovlar tarixi</h3><p>Yuborgan cheklar va tekshiruv holati.</p></div></div><div id="my-payments"></div>`;
  $("#payment-plan").addEventListener("change",()=>{$("#payment-amount").value=$("#payment-plan").selectedOptions[0]?.dataset.price||"";});
  $("#payment-amount").value=$("#payment-plan").selectedOptions[0]?.dataset.price||"";
  $$(".copy-card").forEach(b=>b.onclick=guardAsync(async()=>{await navigator.clipboard.writeText(b.dataset.card);toast("Karta raqami nusxalandi.");}));
  $$(".choose-plan").forEach(b=>b.onclick=()=>{$("#payment-plan").value=b.dataset.plan;$("#payment-amount").value=b.dataset.price;$("#payment-form").scrollIntoView({behavior:"smooth"});});
  const {data:payments}=await db.from("tl_payment_submissions").select("*").eq("user_id",state.user.id).order("submitted_at",{ascending:false});
  $("#my-payments").innerHTML=(payments||[]).length?`<div class="table-wrap"><table><thead><tr><th>Tarif</th><th>Summa</th><th>Holat</th><th>Sana</th><th>Admin izohi</th></tr></thead><tbody>${payments.map(p=>`<tr><td>${escapeHtml(p.plan_code)}</td><td>${money(p.amount_uzs)}</td><td><span class="pill ${p.status==="approved"?"active":p.status==="rejected"?"closed":"draft"}">${p.status}</span></td><td>${shortDate(p.submitted_at)}</td><td>${escapeHtml(p.admin_note||"—")}</td></tr>`).join("")}</tbody></table></div>`:`<div class="empty">Hozircha to‘lov yuborilmagan.</div>`;
  $("#payment-form").onsubmit=guardAsync(submitPayment);
}
async function submitPayment(e){
  e.preventDefault();const file=$("#payment-receipt").files[0];if(!file)return;
  if(file.size>5*1024*1024){toast("Fayl hajmi 5 MB dan oshmasin.");return;}
  const allowed=["image/jpeg","image/png","application/pdf"];if(!allowed.includes(file.type)){toast("Faqat JPG, PNG yoki PDF yuborish mumkin.");return;}
  const plan=$("#payment-plan").value, amount=Number($("#payment-amount").value);
  const ext=file.name.split(".").pop().toLowerCase(),path=`${state.user.id}/${crypto.randomUUID()}.${ext}`;
  const {error:upErr}=await db.storage.from("receipts").upload(path,file,{contentType:file.type,upsert:false});
  if(upErr){toast(upErr.message);return;}
  const {error}=await db.from("tl_payment_submissions").insert({user_id:state.user.id,plan_code:plan,amount_uzs:amount,receipt_path:path,user_note:$("#payment-note").value.trim(),status:"pending"});
  if(error){toast(error.message);return;}
  toast("Chek yuborildi. Admin tekshiruvini kuting.");await renderPayments();
}
async function renderAdmin(){
  const [{count:users},{count:tests},{count:pending},{data:payments},{data:profiles},{data:plans}]=await Promise.all([
    db.from("tl_profiles").select("*",{count:"exact",head:true}),
    db.from("tl_tests").select("*",{count:"exact",head:true}),
    db.from("tl_payment_submissions").select("*",{count:"exact",head:true}).eq("status","pending"),
    db.from("tl_payment_submissions").select("*").order("submitted_at",{ascending:false}).limit(40),
    db.from("tl_profiles").select("*").order("created_at",{ascending:false}).limit(50),
    db.from("tl_plans").select("*").order("sort_order")
  ]);
  $("#page-content").innerHTML=`<div class="welcome"><div><span class="eyebrow">SUPER ADMINISTRATION</span><h1>Admin panel</h1><p>Foydalanuvchilar, to‘lovlar, tariflar va karta ma’lumotlarini boshqaring.</p></div><span class="pill active">ADMIN ACCESS</span></div>
  <div class="stats-grid">${statCard("Foydalanuvchilar",users??0,"♙")}${statCard("Testlar",tests??0,"▤")}${statCard("Kutilayotgan to‘lovlar",pending??0,"◷")}${statCard("Tariflar",(plans||[]).length,"◈")}</div>
  <div class="section-head"><div><h3>To‘lovlarni tekshirish</h3><p>Chekni ko‘rib, xizmatni faollashtiring yoki rad eting.</p></div></div>
  <div class="table-wrap"><table><thead><tr><th>Foydalanuvchi</th><th>Tarif</th><th>Summa</th><th>Chek</th><th>Holat</th><th>Amal</th></tr></thead><tbody id="admin-payments">${(payments||[]).map(p=>`<tr data-payment="${p.id}"><td>${escapeHtml(profiles?.find(u=>u.id===p.user_id)?.email||p.user_id.slice(0,8))}</td><td>${escapeHtml(p.plan_code)}</td><td>${money(p.amount_uzs)}</td><td><button class="text-btn view-receipt" data-path="${escapeHtml(p.receipt_path)}">Ko‘rish</button></td><td><span class="pill ${p.status==="approved"?"active":p.status==="rejected"?"closed":"draft"}">${p.status}</span></td><td>${p.status==="pending"?`<div class="inline-actions"><button class="btn primary approve-payment" data-id="${p.id}">Tasdiqlash</button><button class="btn ghost reject-payment" data-id="${p.id}">Rad etish</button></div>`:"—"}</td></tr>`).join("")||`<tr><td colspan="6">To‘lovlar yo‘q.</td></tr>`}</tbody></table></div>
  <div class="section-head"><div><h3>To‘lov kartalarini boshqarish</h3><p>Bu ma’lumotlar foydalanuvchilarga to‘lov sahifasida ko‘rinadi.</p></div></div>
  <div class="panel"><form id="card-form" class="form-grid"><input id="card-id" type="hidden"><label class="field">Karta nomi<input id="card-title" required placeholder="Uzcard / Humo"></label><label class="field">Bank<input id="card-bank" placeholder="Bank nomi"></label><label class="field">Karta egasi<input id="card-holder" required placeholder="F.I.Sh."></label><label class="field">Karta raqami<input id="card-number" required inputmode="numeric" maxlength="32" placeholder="8600 0000 0000 0000"></label><label class="field">To‘lov izohi<input id="card-instructions" placeholder="To‘lov maqsadi"></label><div class="field" style="justify-content:end;gap:8px"><button class="btn primary" id="card-submit" type="submit">＋ Kartani qo‘shish</button><button class="btn ghost hidden" id="card-cancel" type="button">Bekor qilish</button></div></form><div id="admin-cards"></div></div>
  <div class="section-head"><div><h3>Tarif narxlari</h3><p>Pro tarif narxi va amal qilish muddatini sozlang.</p></div></div>
  <div class="panel" id="plan-settings">${(plans||[]).map(p=>`<form class="plan-edit form-grid" data-code="${p.code}"><label class="field">${escapeHtml(p.name)} narxi (so‘m)<input type="number" min="0" value="${p.price_uzs}" name="price"></label><label class="field">Amal qilish muddati (kun)<input type="number" min="1" value="${p.duration_days}" name="days"></label><div class="field"><button class="btn soft" type="submit">Saqlash</button></div></form>`).join("")}</div>
  <div class="section-head"><div><h3>Foydalanuvchilar</h3><p>Ro‘yxatdan o‘tgan o‘qituvchilar.</p></div></div>
  <div class="table-wrap"><table><thead><tr><th>Ism</th><th>Email</th><th>Ro‘yxatdan o‘tgan</th></tr></thead><tbody>${(profiles||[]).map(u=>`<tr><td>${escapeHtml(u.full_name||"—")}</td><td>${escapeHtml(u.email)}</td><td>${shortDate(u.created_at)}</td></tr>`).join("")}</tbody></table></div>`;
  $("#admin-payments").addEventListener("click",guardAsync(handleAdminPayment));
  $("#card-form").onsubmit=guardAsync(addPaymentMethod);
  $("#card-cancel").onclick=resetPaymentMethodForm;
  $("#plan-settings").addEventListener("submit",guardAsync(savePlan));
  await loadAdminCards();
}
async function handleAdminPayment(e){
  const view=e.target.closest(".view-receipt"),approve=e.target.closest(".approve-payment"),reject=e.target.closest(".reject-payment");
  if(view){const {data,error}=await db.storage.from("receipts").createSignedUrl(view.dataset.path,90);if(error){toast(error.message);return;}window.open(data.signedUrl,"_blank","noopener");return;}
  if(approve||reject){
    const ok=!!approve;const note=prompt(ok?"Tasdiqlash izohi (ixtiyoriy):":"Rad etish sababini kiriting:","")??"";
    if(!ok&&!note.trim())return;
    const {error}=await db.rpc("tl_admin_review_payment",{p_payment_id:(approve||reject).dataset.id,p_approve:ok,p_note:note});
    if(error){toast(error.message);return;}toast(ok?"To‘lov tasdiqlandi, xizmat faollashtirildi.":"To‘lov rad etildi.");await renderAdmin();
  }
}
async function addPaymentMethod(e){
  e.preventDefault();
  const payload={title:$("#card-title").value.trim(),bank_name:$("#card-bank").value.trim(),card_holder:$("#card-holder").value.trim(),card_number:$("#card-number").value.trim(),instructions:$("#card-instructions").value.trim()};
  const id=$("#card-id").value;const {error}=id?await db.from("tl_payment_methods").update(payload).eq("id",id):await db.from("tl_payment_methods").insert({...payload,is_active:true});
  if(error)throw error;toast(id?"To‘lov kartasi yangilandi.":"To‘lov kartasi qo‘shildi.");resetPaymentMethodForm();await loadAdminCards();
}
function resetPaymentMethodForm(){$("#card-form").reset();$("#card-id").value="";$("#card-submit").textContent="＋ Kartani qo‘shish";$("#card-cancel").classList.add("hidden");}
async function loadAdminCards(){
  const {data,error}=await db.from("tl_payment_methods").select("*").order("created_at",{ascending:false});if(error)return;
  $("#admin-cards").innerHTML=(data||[]).map(c=>`<div class="test-card" style="margin-top:9px;display:flex;justify-content:space-between;align-items:center;gap:10px"><div><b>${escapeHtml(c.title)}</b><div class="muted tiny">${escapeHtml(c.card_number)} · ${escapeHtml(c.card_holder)}</div></div><div class="inline-actions"><button class="btn soft edit-card" data-id="${c.id}">Tahrirlash</button><button class="btn ghost toggle-card" data-id="${c.id}" data-active="${c.is_active}">${c.is_active?"O‘chirish":"Yoqish"}</button><button class="btn ghost danger delete-card" data-id="${c.id}">Butunlay o‘chirish</button></div></div>`).join("")||`<p class="muted tiny">Hali karta qo‘shilmagan.</p>`;
  $$(".edit-card").forEach(b=>b.onclick=()=>{const c=data.find(x=>x.id===b.dataset.id);if(!c)return;$("#card-id").value=c.id;$("#card-title").value=c.title;$("#card-bank").value=c.bank_name||"";$("#card-holder").value=c.card_holder;$("#card-number").value=c.card_number;$("#card-instructions").value=c.instructions||"";$("#card-submit").textContent="Saqlash";$("#card-cancel").classList.remove("hidden");$("#card-form").scrollIntoView({behavior:"smooth"});});
  $$(".toggle-card").forEach(b=>b.onclick=guardAsync(async()=>{const {error}=await db.from("tl_payment_methods").update({is_active:b.dataset.active!=="true"}).eq("id",b.dataset.id);if(error)throw error;await loadAdminCards();}));
  $$(".delete-card").forEach(b=>b.onclick=guardAsync(async()=>{if(!confirm("Bu to‘lov kartasini butunlay o‘chirasizmi?"))return;const {error}=await db.from("tl_payment_methods").delete().eq("id",b.dataset.id);if(error)throw error;toast("To‘lov kartasi o‘chirildi.");await loadAdminCards();}));
}
async function savePlan(e){
  const form=e.target.closest(".plan-edit");if(!form)return;e.preventDefault();
  const code=form.dataset.code,fd=new FormData(form);
  const {error}=await db.from("tl_plans").update({price_uzs:Number(fd.get("price")),duration_days:Number(fd.get("days"))}).eq("code",code);
  if(error)toast(error.message);else toast("Tarif saqlandi.");
}

async function renderPublicTest(code){
  $("#public-root").innerHTML=`<div class="public-card"><div class="public-brand"><div class="brand-mark">T</div>TestLab</div><div class="muted tiny">TEST YUKLANMOQDA...</div></div>`;
  try{
    const response=await fetch(PUBLIC_TEST_FUNCTION,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({public_code:code})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Testni ochib bo‘lmadi.");
    state.student={code,test:data.test,questions:data.questions};
    renderStudentStart();
  }catch(err){$("#public-root").innerHTML=`<div class="public-card"><div class="public-brand"><div class="brand-mark">T</div>TestLab</div><h1>Test ochilmadi</h1><p class="muted">${escapeHtml(err.message)}</p><p class="tiny muted">Havola eskirgan yoki o‘qituvchi testni yopgan bo‘lishi mumkin.</p></div>`;}
}
function renderStudentStart(){
  const t=state.student.test;
  $("#public-root").innerHTML=`<div class="public-card"><div class="public-brand"><div class="brand-mark">T</div>TestLab</div><span class="pill active">TEST FAOL</span><h1>${escapeHtml(t.title)}</h1><p class="muted">${escapeHtml(t.subject||"")} ${t.grade?"· "+escapeHtml(t.grade):""}</p><p class="muted tiny">${state.student.questions.length} ta savol ${t.duration_minutes?"· "+t.duration_minutes+" daqiqa":""}</p><form id="student-start"><label class="field">Ism<input id="student-first-name" required minlength="2" maxlength="50" autocomplete="given-name"></label><label class="field">Familiya<input id="student-last-name" required minlength="2" maxlength="50" autocomplete="family-name"></label><button class="btn primary wide" type="submit">Testni boshlash →</button></form><p class="tiny muted">Urinish limiti serverda nazorat qilinadi. U shu testdagi kiritilgan ism-familiyaga bog‘liq.</p></div>`;
  $("#student-start").onsubmit=e=>{e.preventDefault();const key=`testlab-attempt-${state.student.code}`;if(localStorage.getItem(key+"-done")){toast("Bu qurilmada test allaqachon topshirilgan.");return;}state.student.name=`${$("#student-first-name").value.trim()} ${$("#student-last-name").value.trim()}`.trim();state.student.attemptKey=localStorage.getItem(key)||crypto.randomUUID();localStorage.setItem(key,state.student.attemptKey);renderStudentQuestions();};
}
function renderStudentQuestions(){
  const {test,questions}=state.student;
  $("#public-root").innerHTML=`<div class="public-card"><div class="public-brand"><div class="brand-mark">T</div>TestLab <span class="pill active">TEST</span></div><h1>${escapeHtml(test.title)}</h1><p class="muted tiny">${escapeHtml(state.student.name)} · ${questions.length} ta savol</p><div id="timer" class="pill" style="margin:8px 0">Vaqt: ${test.duration_minutes?test.duration_minutes+":00":"Cheklanmagan"}</div><form id="student-answers">${questions.map((q,i)=>`<div class="public-question"><p>${i+1}. ${escapeHtml(q.prompt)}</p>${q.options.map((o,j)=>`<label class="answer-option"><input type="radio" name="q-${q.id}" value="${j}" required> ${escapeHtml(o)}</label>`).join("")}</div>`).join("")}<button class="btn primary wide" style="margin-top:20px" type="submit">Javoblarni yuborish</button></form></div>`;
  if(test.duration_minutes){let remaining=test.duration_minutes*60;state.timer=setInterval(()=>{remaining--;$("#timer").textContent="Vaqt: "+Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");if(remaining<=0){clearInterval(state.timer);submitStudentAnswers(true);}},1000);}
  $("#student-answers").onsubmit=e=>{e.preventDefault();submitStudentAnswers(false);};
}
async function submitStudentAnswers(auto){
  const form=$("#student-answers");if(!form||state.submitting)return;
  const answers=state.student.questions.map(q=>{const v=$(`input[name="q-${q.id}"]:checked`,form);return v?{question_id:q.id,selected_option:Number(v.value)}:null;});
  if(answers.some(a=>!a)){if(!auto){toast("Barcha savollarga javob bering.");return;}state.student.questions.forEach(q=>{if(!answers.find(a=>a?.question_id===q.id))answers[answers.findIndex(a=>a===null)]={question_id:q.id,selected_option:0};});}
  state.submitting=true;$$("input,button",form).forEach(el=>el.disabled=true);
  try{
    const response=await fetch(SUBMIT_TEST_FUNCTION,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({public_code:state.student.code,student_name:state.student.name,client_attempt_key:state.student.attemptKey,answers})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Yuborishda xatolik.");
    clearInterval(state.timer);try{localStorage.setItem(`testlab-attempt-${state.student.code}-done`,"1");}catch{}
    $("#public-root").innerHTML=`<div class="public-card public-result"><div class="public-brand" style="justify-content:center"><div class="brand-mark">T</div>TestLab</div><span class="pill active">TEST YAKUNLANDI</span><h1>Rahmat, ${escapeHtml(state.student.name)}!</h1><p class="muted">Javoblaringiz qabul qilindi va xavfsiz saqlandi.</p><p class="tiny muted">Natijani o‘qituvchingiz ko‘rib chiqadi.</p></div>`;
  }catch(err){toast(err.message||"Tarmoq xatosi. Javoblaringizni qayta yuboring.");$$("input,button",form).forEach(el=>el.disabled=false);}
  finally{state.submitting=false;}
}
guardAsync(boot)();
