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
    const { public_code, student_name, client_attempt_key, answers } = await req.json();
    if (typeof public_code !== "string" || !/^[0-9a-f-]{36}$/i.test(public_code)) return new Response(JSON.stringify({ error: "Test havolasi noto‘g‘ri." }), { status: 400, headers: cors });
    if (typeof student_name !== "string" || student_name.trim().length < 2 || student_name.trim().length > 100) return new Response(JSON.stringify({ error: "Ism-familiyani to‘g‘ri kiriting." }), { status: 400, headers: cors });
    if (typeof client_attempt_key !== "string" || !/^[0-9a-f-]{36}$/i.test(client_attempt_key) || !Array.isArray(answers) || answers.length > 200) return new Response(JSON.stringify({ error: "Javoblar formati noto‘g‘ri." }), { status: 400, headers: cors });
    const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Server configuration is incomplete");
    const response = await fetch(`${url}/rest/v1/rpc/tl_submit_attempt`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_public_code: public_code, p_student_name: student_name.trim(), p_client_attempt_key: client_attempt_key, p_answers: answers })
    });
    const result = await response.json();
    if (!response.ok) return new Response(JSON.stringify({ error: result?.message || "Testni yuborib bo‘lmadi." }), { status: 409, headers: cors });
    return new Response(JSON.stringify({ success: true, result }), { status: 200, headers: cors });
  } catch (e) { return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Server xatoligi" }), { status: 500, headers: cors }); }
});
