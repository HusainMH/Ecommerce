// Edge function: suggests a budget category for a transaction description.
// The OpenRouter key is read from the Supabase secret OPENROUTER_API_KEY; it never reaches the browser.
//
// POST { "description": "Uber to the airport" }  ->  { "category": "Transport" }
// Needs the publishable key (apikey header) and a signed-in user's token (Authorization: Bearer ...).

const CATEGORIES = ["Food", "Transport", "Bills", "Entertainment", "Health", "Shopping", "Other"] as const;

// Free models, tried one after another until one gives a real category (free models are often busy).
const MODELS = [
  "nvidia/nemotron-3.5-lightning:free",
  "z-ai/glm-5.3:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
];
const TOTAL_BUDGET_MS = 16000; // stay under the browser's 20 s wait

const INSTRUCTION =
  "You sort personal spending into budget categories. " +
  `Reply with exactly one word from this list and nothing else: ${CATEGORIES.join(", ")}. ` +
  "Food = groceries, restaurants, cafes, takeaway. Transport = fuel, taxis, transit, flights, parking. " +
  "Bills = rent, utilities, phone, internet, insurance, subscriptions for services. " +
  "Entertainment = movies, games, streaming, concerts, hobbies. Health = pharmacy, doctor, gym, dental. " +
  "Shopping = clothes, electronics, household items, gifts. Other = anything else or unclear.";

const ALLOWED_ORIGINS = ["https://budget-tracker-psi-nine-41.vercel.app"];

function cors(origin: string | null): HeadersInit {
  const allow =
    origin &&
    (ALLOWED_ORIGINS.includes(origin) ||
      /^https:\/\/budget-tracker-[a-z0-9-]+\.vercel\.app$/.test(origin) ||
      /^http:\/\/localhost:\d+$/.test(origin))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

/** Accept only calls that carry this project's publishable key (verify_jwt is off for the new key format). */
function hasProjectKey(req: Request): boolean {
  const given = req.headers.get("apikey");
  if (!given) return false;
  try {
    const keys = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"));
    return keys.includes(given) || given === Deno.env.get("SUPABASE_ANON_KEY");
  } catch {
    return given === Deno.env.get("SUPABASE_ANON_KEY");
  }
}

/** Only signed-in users: Supabase Auth checks the user's access token from the Authorization header. */
async function isSignedIn(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization") ?? "";
  const apikey = req.headers.get("apikey") ?? "";
  if (!/^Bearer\s+\S+\.\S+\.\S+$/.test(auth)) return false; // a user token, not a bare key
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { apikey, Authorization: auth },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return false;
    const user = await res.json();
    return typeof user?.id === "string" && user?.role === "authenticated";
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405, origin);
  if (!hasProjectKey(req)) return json({ error: "Missing or wrong apikey" }, 401, origin);
  if (!(await isSignedIn(req))) return json({ error: "Please sign in" }, 401, origin);

  let description = "";
  try {
    const body = await req.json();
    description = String(body?.description ?? "").trim().slice(0, 200);
  } catch {
    return json({ error: "Send JSON like {\"description\": \"...\"}" }, 400, origin);
  }
  if (!description) return json({ error: "description is required" }, 400, origin);

  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) return json({ error: "OPENROUTER_API_KEY secret is not set" }, 500, origin);

  const started = Date.now();
  const problems: string[] = [];
  for (const model of MODELS) {
    const left = TOTAL_BUDGET_MS - (Date.now() - started);
    if (left < 1500) break;
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "X-Title": "Budget Tracker",
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          // Room for models that "think" first; we only keep the final answer.
          max_tokens: 400,
          reasoning: { effort: "low", exclude: true },
          messages: [
            { role: "system", content: INSTRUCTION },
            { role: "user", content: `Transaction: ${description}` },
          ],
        }),
        signal: AbortSignal.timeout(Math.min(left, 9000)),
      });
      if (!res.ok) {
        // OpenRouter's own reason (never contains the key).
        const reason = await res.json().then((b) => b?.error?.message ?? "").catch(() => "");
        problems.push(`${model}: ${res.status} ${String(reason).slice(0, 120)}`);
        continue;
      }
      const data = await res.json();
      const reply = String(data?.choices?.[0]?.message?.content ?? "");
      const category = CATEGORIES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(reply));
      if (!category) {
        problems.push(`${model}: unclear answer "${reply.slice(0, 40)}"`);
        continue;
      }
      return json({ category, model }, 200, origin);
    } catch (e) {
      problems.push(`${model}: ${(e as Error).message}`);
    }
  }
  return json({ error: "No AI model could answer right now", problems }, 502, origin);
});
