import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const AI_MODEL = "gemini-3.5-flash-lite";
const AI_MODEL_LABEL = "Gemini Flash Lite";

let firebaseProjectId =
  process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || "";
try {
  const configPath = path.resolve(__dirname, "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    const parsedConfig = JSON.parse(fs.readFileSync(configPath, "utf8")) as {
      projectId?: string;
    };
    if (parsedConfig.projectId) {
      firebaseProjectId = parsedConfig.projectId;
    }
  }
} catch {
  // Keep env fallback if config file cannot be read
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(
        firebaseProjectId ? { projectId: firebaseProjectId } : undefined
      );

interface AuthenticatedRequest extends Request {
  uid?: string;
  userEmail?: string;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Autentikasi diperlukan. Silakan masuk terlebih dahulu.",
    });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      error: "Token autentikasi tidak ditemukan.",
    });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.uid = decoded.uid;
    req.userEmail = decoded.email;
    next();
  } catch {
    res.status(401).json({
      error:
        "Sesi login tidak valid atau telah kedaluwarsa. Silakan masuk kembali.",
    });
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface IncomingTask {
  id: string;
  title: string;
  description?: string;
  courseCode: string;
  courseName?: string;
  dueDate: string;
  status: string;
  progress: number;
  estimatedHours?: number | null;
  isTeamTask?: boolean;
  gradeWeightPercent?: number | null;
  smartScore: number;
  priority: string;
  scores?: Record<string, number>;
}

const SMART_CRITERIA_DATA = [
  {
    code: "C1",
    name: "Deadline / Urgensi",
    description: "Seberapa dekat batas waktu pengumpulan tugas.",
    type: "benefit",
    default_weight: 0.35,
    sort_order: 1,
    scales: [
      { score: 1, label: "> 14 hari", description: "Sangat longgar, masih lebih dari dua minggu." },
      { score: 2, label: "8–14 hari", description: "Cukup longgar, sekitar satu hingga dua minggu." },
      { score: 3, label: "4–7 hari", description: "Sedang, tersisa kurang dari seminggu." },
      { score: 4, label: "2–3 hari", description: "Mendesak, tersisa beberapa hari lagi." },
      { score: 5, label: "≤ 24 jam", description: "Sangat mendesak, jatuh tempo hari ini atau besok." },
    ],
  },
  {
    code: "C2",
    name: "Bobot Nilai",
    description: "Besarnya kontribusi tugas terhadap nilai akhir mata kuliah.",
    type: "benefit",
    default_weight: 0.25,
    sort_order: 2,
    scales: [
      { score: 1, label: "< 5%", description: "Pengaruh sangat kecil terhadap nilai akhir." },
      { score: 2, label: "5–9%", description: "Tugas latihan rutin atau kuis ringan." },
      { score: 3, label: "10–19%", description: "Tugas terstruktur atau praktikum menengah." },
      { score: 4, label: "20–29%", description: "Komponen besar seperti proyek atau UTS." },
      { score: 5, label: "≥ 30%", description: "Komponen krusial penentu nilai akhir mata kuliah." },
    ],
  },
  {
    code: "C3",
    name: "Kompleksitas",
    description: "Tingkat kesulitan teknis atau kedalaman analisis tugas.",
    type: "benefit",
    default_weight: 0.15,
    sort_order: 3,
    scales: [
      { score: 1, label: "Sangat ringan", description: "Bisa dikerjakan langsung dalam satu langkah." },
      { score: 2, label: "Ringan", description: "Butuh pemahaman dasar tanpa riset berat." },
      { score: 3, label: "Menengah", description: "Perlu referensi, analisis, atau debugging ringan." },
      { score: 4, label: "Tinggi", description: "Melibatkan integrasi beberapa konsep atau modul." },
      { score: 5, label: "Sangat tinggi", description: "Proyek besar, riset mendalam, atau multi-komponen." },
    ],
  },
  {
    code: "C4",
    name: "Estimasi Waktu",
    description: "Perkiraan total jam fokus yang diperlukan hingga selesai.",
    type: "benefit",
    default_weight: 0.15,
    sort_order: 4,
    scales: [
      { score: 1, label: "< 1 jam", description: "Selesai dalam satu sesi singkat." },
      { score: 2, label: "1–2 jam", description: "Butuh satu sesi belajar fokus." },
      { score: 3, label: "3–5 jam", description: "Memerlukan sekitar setengah hari pengerjaan." },
      { score: 4, label: "6–10 jam", description: "Perlu dicicil dalam beberapa sesi kerja." },
      { score: 5, label: "> 10 jam", description: "Butuh perencanaan bertahap beberapa hari." },
    ],
  },
  {
    code: "C5",
    name: "Dampak Tim",
    description: "Seberapa besar keterlambatan tugas menghambat anggota kelompok lain.",
    type: "benefit",
    default_weight: 0.10,
    sort_order: 5,
    scales: [
      { score: 1, label: "Mandiri penuh", description: "Hanya memengaruhi diri sendiri." },
      { score: 2, label: "Koordinasi ringan", description: "Tugas individu dengan diskusi singkat." },
      { score: 3, label: "Berbagi hasil", description: "Output dipakai sebagai bahan diskusi kelompok." },
      { score: 4, label: "Menghambat sebagian", description: "Keterlambatan menunda bagian anggota tim lain." },
      { score: 5, label: "Kritis bagi tim", description: "Jalur utama presentasi atau proyek kelompok." },
    ],
  },
];

function getApiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return {
      status: 400,
      message:
        "Kunci API Gemini tidak valid. Periksa pengaturan API key di panel Settings > Secrets.",
    };
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message:
        "Akses ke Gemini API ditolak. Pastikan API key aktif di panel Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message:
        "Kuota Gemini API sedang penuh (429). Coba lagi beberapa saat lagi atau periksa tier API key.",
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message:
        "GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan melalui panel Settings > Secrets.",
    };
  }
  return {
    status: 502,
    message: `Gagal terhubung ke Gemini AI: ${raw}`,
  };
}

async function runWithRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (retries <= 0 || /API_KEY_INVALID|PERMISSION_DENIED|RESOURCE_EXHAUSTED|400|403|404|429/i.test(raw)) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 500));
    return runWithRetry(fn, retries - 1);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Mirror visnuiii/Taskwise-AI_ GET /api/health
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      app: "TaskWise AI",
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
      model: AI_MODEL,
      model_label: AI_MODEL_LABEL,
      timestamp: new Date().toISOString(),
    });
  });

  // Mirror visnuiii/Taskwise-AI_ GET /api/criteria
  app.get("/api/criteria", (_req: Request, res: Response) => {
    res.json({ data: SMART_CRITERIA_DATA });
  });

  // Protected AI endpoints (require valid Firebase ID Token)
  app.get("/api/ai/status", requireFirebaseAuth, (_req: Request, res: Response) => {
    res.json({
      data: {
        configured: Boolean(process.env.GEMINI_API_KEY),
        model: AI_MODEL,
        modelLabel: AI_MODEL_LABEL,
      },
    });
  });

  // === SIMAK UNIKMA Read-Only Sync Endpoints (Ephemeral HTTPS, Zero Credential/Cookie Persistence) ===
  const SIMAK_API_BASE = "https://simak.unikma.ac.id/api.php";
  const SIMAK_TIMEOUT_MS = 10_000;
  const SIMAK_MAX_CLASSES = 25;

  function parseSetCookieHeader(
    res: globalThis.Response,
    jar: Map<string, string>
  ): void {
    const hdrs = res.headers as Headers & { getSetCookie?: () => string[] };
    let cookies: string[] = [];
    if (typeof hdrs.getSetCookie === "function") {
      cookies = hdrs.getSetCookie();
    } else {
      const single = res.headers.get("set-cookie");
      if (single) {
        cookies = single.split(/,(?=\s*[^;=]+=)/);
      }
    }
    for (const raw of cookies) {
      const firstPart = raw.split(";")[0]?.trim();
      if (!firstPart) continue;
      const eqIdx = firstPart.indexOf("=");
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (!name || /[\r\n;]/.test(name) || /[\r\n;]/.test(val)) continue;
      if (val === "deleted" || val === "") {
        jar.delete(name);
      } else {
        jar.set(name, val);
      }
    }
  }

  function buildCookieHeader(jar: Map<string, string>): string {
    const parts: string[] = [];
    for (const [k, v] of jar.entries()) {
      parts.push(`${k}=${v}`);
    }
    return parts.join("; ");
  }

  function isCloudflareChallenge(
    res: globalThis.Response,
    bodyText: string
  ): boolean {
    const mitigated = res.headers.get("cf-mitigated") ?? "";
    if (mitigated.toLowerCase().includes("challenge")) return true;
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    const isHtml =
      contentType.includes("text/html") || bodyText.trimStart().startsWith("<!DOCTYPE") || bodyText.trimStart().startsWith("<html");
    if (isHtml) {
      const lower = bodyText.toLowerCase();
      if (
        lower.includes("cloudflare") ||
        lower.includes("just a moment") ||
        lower.includes("cf-browser-verification") ||
        lower.includes("challenges.cloudflare.com") ||
        lower.includes("attention required") ||
        res.status === 403 ||
        res.status === 503
      ) {
        return true;
      }
    }
    return false;
  }

  function sanitizeSessionCookieInput(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed || /[\r\n]/.test(trimmed) || trimmed.length > 512) return null;
    const value = trimmed.startsWith("SIMAKSPA=")
      ? trimmed.slice("SIMAKSPA=".length).trim()
      : trimmed;
    if (!value || /[;\s]/.test(value)) return null;
    return value;
  }

  interface SimakJsonEnvelope {
    success?: boolean;
    data?: Record<string, unknown>;
    message?: string;
    code?: string | number;
    csrf_token?: string;
  }

  async function simakRequest(
    route: string,
    opts: {
      method?: "GET" | "POST";
      body?: Record<string, unknown>;
      query?: Record<string, string>;
      timeoutMs?: number;
    },
    jar: Map<string, string>,
    csrfHolder: { token: string }
  ): Promise<{
    status: number;
    ok: boolean;
    cloudflareBlocked: boolean;
    isJson: boolean;
    payload: SimakJsonEnvelope | null;
  }> {
    const url = new URL(SIMAK_API_BASE);
    url.searchParams.set("r", route);
    if (opts.query) {
      for (const [k, v] of Object.entries(opts.query)) {
        url.searchParams.set(k, v);
      }
    }

    const method = opts.method ?? "GET";
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "TaskWiseAI-CampusSync/1.0 (+read-only)",
    };

    const cookieHdr = buildCookieHeader(jar);
    if (cookieHdr) {
      headers.Cookie = cookieHdr;
    }

    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      if (csrfHolder.token) {
        headers["X-CSRF-Token"] = csrfHolder.token;
      }
    }

    const res = await fetch(url.toString(), {
      method,
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(opts.timeoutMs ?? SIMAK_TIMEOUT_MS),
    });

    parseSetCookieHeader(res, jar);
    const headerCsrf = res.headers.get("x-csrf-token");
    if (headerCsrf) {
      csrfHolder.token = headerCsrf.trim();
    }

    const bodyText = await res.text();
    if (isCloudflareChallenge(res, bodyText)) {
      return {
        status: res.status,
        ok: false,
        cloudflareBlocked: true,
        isJson: false,
        payload: null,
      };
    }

    let payload: SimakJsonEnvelope | null = null;
    let isJson = false;
    try {
      const parsed = JSON.parse(bodyText) as SimakJsonEnvelope;
      if (parsed && typeof parsed === "object") {
        payload = parsed;
        isJson = true;
        const bodyCsrf =
          (typeof parsed.csrf_token === "string" && parsed.csrf_token) ||
          (typeof parsed.data?.csrf_token === "string" && (parsed.data.csrf_token as string)) ||
          (typeof parsed.data?.csrf === "string" && (parsed.data.csrf as string));
        if (bodyCsrf) {
          csrfHolder.token = bodyCsrf.trim();
        }
      }
    } catch {
      payload = null;
      isJson = false;
    }

    return {
      status: res.status,
      ok: res.ok && isJson && payload?.success !== false,
      cloudflareBlocked: false,
      isJson,
      payload,
    };
  }

  app.get("/api/sync/simak/check", requireFirebaseAuth, async (_req: Request, res: Response) => {
    const checkedAt = new Date().toISOString();
    const jar = new Map<string, string>();
    const csrfHolder = { token: "" };
    try {
      const probe = await simakRequest("auth/me", { method: "GET" }, jar, csrfHolder);
      jar.clear();
      csrfHolder.token = "";

      if (probe.cloudflareBlocked) {
        res.json({
          reachable: false,
          cloudflareBlocked: true,
          httpStatus: probe.status,
          message:
            "Akses server ke SIMAK diblokir oleh proteksi Cloudflare. Gunakan JSON Importer sebagai fallback aman.",
          checkedAt,
        });
        return;
      }

      if (probe.isJson && (probe.status === 401 || probe.status === 200)) {
        res.json({
          reachable: true,
          cloudflareBlocked: false,
          httpStatus: probe.status,
          message:
            "Endpoint API SIMAK UNIKMA dapat dijangkau oleh server (belum menguji login akun).",
          checkedAt,
        });
        return;
      }

      res.json({
        reachable: false,
        cloudflareBlocked: false,
        httpStatus: probe.status,
        message:
          `SIMAK merespons status ${probe.status} dengan format tak terduga. Gunakan JSON Importer jika sinkronisasi otomatis gagal.`,
        checkedAt,
      });
    } catch (err) {
      jar.clear();
      csrfHolder.token = "";
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      res.status(isTimeout ? 504 : 502).json({
        reachable: false,
        cloudflareBlocked: false,
        httpStatus: isTimeout ? 504 : 502,
        message: isTimeout
          ? "Koneksi ke SIMAK UNIKMA melebihi batas waktu (10 detik)."
          : "Tidak dapat menghubungi server SIMAK UNIKMA dari server saat ini.",
        checkedAt,
      });
    }
  });

  app.post("/api/sync/simak", requireFirebaseAuth, async (req: Request, res: Response) => {
    const body = req.body as {
      username?: unknown;
      password?: unknown;
      role?: unknown;
      sessionCookie?: unknown;
    };

    const rawUsername = typeof body?.username === "string" ? body.username.trim() : "";
    const rawPassword = typeof body?.password === "string" ? body.password : "";
    const rawCookie = typeof body?.sessionCookie === "string" ? body.sessionCookie.trim() : "";

    const useCookieMode = Boolean(rawCookie);
    if (!useCookieMode && (!rawUsername || !rawPassword)) {
      res.status(400).json({
        error: "Masukkan NIM/Username dan Password SIMAK (atau gunakan JSON Importer untuk Google SSO).",
      });
      return;
    }

    if (!useCookieMode && (rawUsername.length > 100 || rawPassword.length > 200)) {
      res.status(400).json({
        error: "Format kredensial tidak valid.",
      });
      return;
    }

    // Strict ephemeral session held ONLY in local variables (never persisted or logged)
    const jar = new Map<string, string>();
    const csrfHolder = { token: "" };
    let createdSessionViaLogin = false;

    try {
      if (useCookieMode) {
        const cleanVal = sanitizeSessionCookieInput(rawCookie);
        if (!cleanVal) {
          res.status(400).json({
            error: "Format cookie sesi SIMAKSPA tidak valid.",
          });
          return;
        }
        jar.set("SIMAKSPA", cleanVal);
        const meCheck = await simakRequest("auth/me", { method: "GET" }, jar, csrfHolder);
        if (meCheck.cloudflareBlocked) {
          res.status(422).json({
            cloudflareBlocked: true,
            error:
              "Koneksi ke SIMAK diblokir Cloudflare. Proses dihentikan dengan aman; silakan gunakan JSON Importer.",
          });
          return;
        }
        if (!meCheck.ok) {
          res.status(401).json({
            error: "Cookie sesi SIMAK sudah tidak aktif atau ditolak oleh server kampus.",
          });
          return;
        }
      } else {
        // Step 1: Prime ephemeral session & optional CSRF token
        const prime = await simakRequest("auth/me", { method: "GET" }, jar, csrfHolder);
        if (prime.cloudflareBlocked) {
          res.status(422).json({
            cloudflareBlocked: true,
            error:
              "Koneksi ke SIMAK diblokir Cloudflare. Proses dihentikan dengan aman; silakan gunakan JSON Importer.",
          });
          return;
        }

        // Step 2: Ephemeral login (read-only mahasiswa role)
        const loginRes = await simakRequest(
          "auth/login",
          {
            method: "POST",
            body: {
              username: rawUsername,
              password: rawPassword,
              role: "mahasiswa",
            },
          },
          jar,
          csrfHolder
        );

        if (loginRes.cloudflareBlocked) {
          res.status(422).json({
            cloudflareBlocked: true,
            error:
              "Login diblokir Cloudflare. Proses dihentikan dengan aman; silakan gunakan JSON Importer.",
          });
          return;
        }

        if (!loginRes.ok) {
          const serverMsg =
            typeof loginRes.payload?.message === "string" && loginRes.payload.message.trim()
              ? loginRes.payload.message.trim().slice(0, 180)
              : "Login ke SIMAK UNIKMA gagal. Periksa kembali NIM/Username dan Password kamu.";
          res.status(loginRes.status === 429 ? 429 : 401).json({
            error: serverMsg,
          });
          return;
        }

        createdSessionViaLogin = true;
      }

      // Step 3: Read-only course list fetch
      const kelasRes = await simakRequest("mhs/kelas", { method: "GET" }, jar, csrfHolder);
      if (kelasRes.cloudflareBlocked) {
        res.status(422).json({
          cloudflareBlocked: true,
          error:
            "Pengambilan daftar kelas diblokir Cloudflare. Silakan gunakan JSON Importer.",
        });
        return;
      }
      if (kelasRes.status === 401) {
        res.status(401).json({
          error: "Sesi SIMAK tidak diizinkan mengakses daftar kelas mahasiswa.",
        });
        return;
      }
      if (!kelasRes.ok || !kelasRes.payload?.data) {
        res.status(502).json({
          error: "Server SIMAK mengembalikan respons daftar kelas yang tidak valid.",
        });
        return;
      }

      const kelasData = kelasRes.payload.data as {
        mahasiswa?: { nama?: string; nim?: string };
        rows?: Array<Record<string, unknown>>;
      };
      const allRows = Array.isArray(kelasData.rows) ? kelasData.rows : [];
      const rows = allRows.slice(0, SIMAK_MAX_CLASSES);
      const details: Record<string, { tugas: unknown[] }> = {};
      const warnings: string[] = [];

      if (allRows.length > SIMAK_MAX_CLASSES) {
        warnings.push(
          `Hanya ${SIMAK_MAX_CLASSES} dari ${allRows.length} kelas yang ditarik dalam satu sesi demi keamanan koneksi.`
        );
      }

      // Step 4: Sequential read-only class detail fetch (tugas per kelas)
      for (const row of rows) {
        const idjadwal =
          row?.idjadwal !== undefined && row?.idjadwal !== null
            ? String(row.idjadwal).trim()
            : "";
        if (!idjadwal) continue;

        const detailRes = await simakRequest(
          "mhs/kelas/detail",
          {
            method: "GET",
            query: { idjadwal },
          },
          jar,
          csrfHolder
        );

        if (detailRes.cloudflareBlocked) {
          res.status(422).json({
            cloudflareBlocked: true,
            error:
              "Pengambilan detail tugas diblokir Cloudflare di tengah proses. Silakan gunakan JSON Importer.",
          });
          return;
        }

        if (detailRes.status === 401) {
          res.status(401).json({
            error: "Sesi SIMAK berakhir saat mengambil detail tugas.",
          });
          return;
        }

        if (detailRes.ok && detailRes.payload?.data) {
          const d = detailRes.payload.data as { tugas?: unknown[] };
          details[idjadwal] = {
            tugas: Array.isArray(d.tugas) ? d.tugas : [],
          };
        } else {
          details[idjadwal] = { tugas: [] };
          const codeLabel = typeof row?.kodemk === "string" ? row.kodemk : idjadwal;
          warnings.push(`Detail tugas kelas ${codeLabel} gagal dibaca dan dilewati.`);
        }
      }

      res.json({
        mode: "auto_express",
        fetchedAt: new Date().toISOString(),
        mahasiswa: kelasData.mahasiswa ?? null,
        rows,
        details,
        warnings,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? "Koneksi ke SIMAK UNIKMA melebihi batas waktu. Coba lagi atau gunakan JSON Importer."
          : "Gagal terhubung ke SIMAK UNIKMA. Gunakan JSON Importer sebagai fallback aman.",
      });
    } finally {
      // Best-effort logout when we opened a session via username/password
      if (createdSessionViaLogin && jar.size > 0) {
        try {
          await simakRequest(
            "auth/logout",
            { method: "POST", body: {}, timeoutMs: 5_000 },
            jar,
            csrfHolder
          );
        } catch {
          // Ignore logout errors; session cookie is discarded below regardless
        }
      }
      jar.clear();
      csrfHolder.token = "";
    }
  });

  // Mirror visnuiii/Taskwise-AI_ priorityInsight contract via Gemini Interactions API
  app.post("/api/ai/priority-analysis", requireFirebaseAuth, async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan melalui panel Settings > Secrets.",
      });
      return;
    }

    const body = req.body as { tasks?: IncomingTask[] };
    const tasks = Array.isArray(body?.tasks) ? body.tasks : [];

    if (tasks.length === 0) {
      res.status(400).json({
        error: "Belum ada tugas aktif untuk dianalisis.",
      });
      return;
    }

    const sanitizedTasks = tasks.slice(0, 10).map((t) => ({
      id: String(t.id ?? ""),
      title: String(t.title ?? ""),
      description: String(t.description ?? ""),
      courseCode: String(t.courseCode ?? ""),
      courseName: String(t.courseName ?? ""),
      dueDate: String(t.dueDate ?? ""),
      status: String(t.status ?? ""),
      progress: Number(t.progress ?? 0),
      estimatedHours: t.estimatedHours ?? null,
      isTeamTask: Boolean(t.isTeamTask),
      gradeWeightPercent: t.gradeWeightPercent ?? null,
      smartScore: Number(t.smartScore ?? 0),
      priority: String(t.priority ?? ""),
      scores: t.scores ?? {},
    }));

    try {
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: AI_MODEL,
          system_instruction:
            "Kamu adalah asisten produktivitas akademik untuk mahasiswa di Indonesia. Analisis daftar tugas kuliah berdasarkan metode SMART (skala 1-5: C1 Urgensi 35%, C2 Bobot Nilai 25%, C3 Kompleksitas 15%, C4 Estimasi Waktu 15%, C5 Dampak Tim 10%) dan tenggat waktu WIB. Berikan respons terstruktur dalam Bahasa Indonesia yang ringkas, realistis, dan langsung bisa dieksekusi.",
          input: `Waktu saat ini (UTC): ${new Date().toISOString()} (zona waktu mahasiswa: Asia/Jakarta / WIB).
Berikut tugas akademik aktif milik mahasiswa:
${JSON.stringify(sanitizedTasks, null, 2)}

Berikan insight prioritas dalam JSON dengan:
- overview: ringkasan singkat situasi beban tugas (1-2 kalimat)
- risk_alerts: daftar 1-3 peringatan risiko tenggat/beban tim (kalimat pendek)
- recommended_order: urutan eksekusi 3 hingga 5 tugas teratas (gunakan task_id, title, course_code, score persis dari data, beserta reason dan suggested_action)
- weekly_focus: daftar 2-3 poin fokus mingguan yang praktis
- history_title: judul singkat riwayat
- history_summary: ringkasan 1 kalimat untuk arsip riwayat`,
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                overview: { type: "string" },
                risk_alerts: { type: "array", items: { type: "string" } },
                recommended_order: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      task_id: { type: "string" },
                      title: { type: "string" },
                      course_code: { type: "string" },
                      score: { type: "number" },
                      reason: { type: "string" },
                      suggested_action: { type: "string" },
                    },
                    required: [
                      "task_id",
                      "title",
                      "course_code",
                      "score",
                      "reason",
                      "suggested_action",
                    ],
                  },
                },
                weekly_focus: { type: "array", items: { type: "string" } },
                history_title: { type: "string" },
                history_summary: { type: "string" },
              },
              required: [
                "overview",
                "risk_alerts",
                "recommended_order",
                "weekly_focus",
                "history_title",
                "history_summary",
              ],
            },
          },
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({
          error: "Gemini AI mengembalikan konten teks yang kosong.",
        });
        return;
      }

      const parsed = JSON.parse(text) as Record<string, unknown>;
      res.json({
        model: AI_MODEL,
        modelLabel: AI_MODEL_LABEL,
        generatedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err) {
      const { status, message } = getApiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Mirror visnuiii/Taskwise-AI_ task breakdown contract via Gemini Interactions API
  app.post("/api/ai/breakdown", requireFirebaseAuth, async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY belum dikonfigurasi di server. Tambahkan melalui panel Settings > Secrets.",
      });
      return;
    }

    const body = req.body as { task?: IncomingTask };
    const task = body?.task;

    if (!task || !task.title) {
      res.status(400).json({
        error: "Pilih tugas terlebih dahulu untuk membuat breakdown subtugas.",
      });
      return;
    }

    try {
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: AI_MODEL,
          system_instruction:
            "Kamu adalah asisten akademik mahasiswa Informatika di Indonesia. Pecah sebuah tugas kuliah kompleks menjadi 4 hingga 6 subtugas eksekusi berurutan yang spesifik, teknis, realistis, dan terukur dalam Bahasa Indonesia.",
          input: `Pecah tugas kuliah berikut menjadi langkah eksekusi terukur:
- Kode MK: ${String(task.courseCode ?? "")} (${String(task.courseName ?? "")})
- Judul Tugas: ${String(task.title)}
- Deskripsi: ${String(task.description ?? "-")}
- Tenggat (WIB): ${String(task.dueDate ?? "-")}
- Estimasi Jam: ${task.estimatedHours ?? "-"} jam
- Bobot Nilai: ${task.gradeWeightPercent ?? "-"}%
- Tugas Kelompok/Tim: ${task.isTeamTask ? "Ya" : "Tidak (Mandiri)"}
- Skor SMART: ${Number(task.smartScore ?? 0)} (${String(task.priority ?? "")})
- Rincian Skor (1-5): ${JSON.stringify(task.scores ?? {})}

Kembalikan JSON dengan:
- summary: ringkasan strategi pemecahan tugas (1 kalimat)
- estimated_total_hours: total estimasi jam (angka, 1 desimal)
- subtasks: array 4-5 objek { step, title, description, estimated_minutes, priority ("high"|"medium"|"low") }
- tips: array 2-3 tips eksekusi singkat
- history_summary: ringkasan 1 kalimat untuk arsip riwayat`,
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                estimated_total_hours: { type: "number" },
                subtasks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      step: { type: "integer" },
                      title: { type: "string" },
                      description: { type: "string" },
                      estimated_minutes: { type: "integer" },
                      priority: { type: "string" },
                    },
                    required: [
                      "step",
                      "title",
                      "description",
                      "estimated_minutes",
                      "priority",
                    ],
                  },
                },
                tips: { type: "array", items: { type: "string" } },
                history_summary: { type: "string" },
              },
              required: [
                "summary",
                "estimated_total_hours",
                "subtasks",
                "tips",
                "history_summary",
              ],
            },
          },
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({
          error: "Gemini AI mengembalikan konten teks yang kosong.",
        });
        return;
      }

      const parsed = JSON.parse(text) as {
        summary: string;
        estimated_total_hours: number;
        subtasks: Array<{
          step: number;
          title: string;
          description: string;
          estimated_minutes: number;
          priority: string;
        }>;
        tips: string[];
        history_summary: string;
      };

      const normalizedSubtasks = (parsed.subtasks ?? []).map((item, idx) => {
        const prioRaw = String(item.priority ?? "medium").toLowerCase();
        const priority: "high" | "medium" | "low" =
          prioRaw === "high" || prioRaw === "low" ? prioRaw : "medium";
        return {
          id: `st-${Date.now()}-${idx}`,
          step: item.step > 0 ? item.step : idx + 1,
          title: item.title,
          description: item.description,
          estimatedMinutes: Math.max(15, Math.round(Number(item.estimated_minutes) || 30)),
          priority,
          completed: false,
        };
      });

      res.json({
        model: AI_MODEL,
        modelLabel: AI_MODEL_LABEL,
        generatedAt: new Date().toISOString(),
        summary: parsed.summary,
        estimated_total_hours: parsed.estimated_total_hours,
        tips: Array.isArray(parsed.tips) ? parsed.tips : [],
        history_summary: parsed.history_summary,
        subtasks: normalizedSubtasks,
      });
    } catch (err) {
      const { status, message } = getApiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TaskWise AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
