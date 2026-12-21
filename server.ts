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
