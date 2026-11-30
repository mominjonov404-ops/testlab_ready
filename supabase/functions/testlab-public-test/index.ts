const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });
  try {
    const { public_code } = await req.json();
    if (typeof public_code !== "string" || !/^[0-9a-f-]{36}$/i.test(public_code)) return new Response(JSON.stringify({ error: "Test havolasi noto‘g‘ri." }), { status: 400, headers: cors });
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration is incomplete");
    const headers = { apikey: key, Authorization: `Bearer ${key}` };
    const tr = await fetch(`${url}/rest/v1/tl_tests?public_code=eq.${public_code}&status=eq.active&select=id,title,subject,grade,description,duration_minutes,closes_at`, { headers });
    if (!tr.ok) throw new Error("Test ma’lumotini olishda xatolik");
    const tests = await tr.json();
    if (!tests.length) return new Response(JSON.stringify({ error: "Test yopilgan yoki mavjud emas." }), { status: 404, headers: cors });
    const test = tests[0];
    if (test.closes_at && new Date(test.closes_at).getTime() <= Date.now()) return new Response(JSON.stringify({ error: "Test muddati tugagan." }), { status: 410, headers: cors });
    const qr = await fetch(`${url}/rest/v1/tl_questions?test_id=eq.${test.id}&select=id,position,prompt,options,points&order=position.asc`, { headers });
    if (!qr.ok) throw new Error("Savollarni olishda xatolik");
    return new Response(JSON.stringify({ test, questions: await qr.json() }), { status: 200, headers: cors });
  } catch (e) { return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Server xatoligi" }), { status: 500, headers: cors }); }
});
