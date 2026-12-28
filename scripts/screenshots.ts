// Mengambil screenshot ukuran HP untuk README, lewat Chrome DevTools Protocol
// (CDP) memakai Chrome/Chromium yang sudah terpasang. Tanpa library tambahan:
// Node 22 sudah punya fetch dan WebSocket bawaan.
//
// Jalankan terhadap database demo, jangan data asli:
//   npm run db:demo
//   npm run build
//   DATABASE_URL=mysql://root@127.0.0.1:3306/mymoney_demo npx next start -p 3100
//   CHROME_PATH="C:/path/ke/chrome.exe" npm run screenshots
import "../src/db/load-env";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DEMO_LOGIN } from "./demo-login";

const CHROME_PATH = process.env.CHROME_PATH;
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3100";
const OUT_DIR = "docs/screenshots";
const PORT = 9333;

type Shot = {
  file: string;
  path: string;
  /** Skrip di halaman sebelum dipotret, misalnya mengklik sesuatu. */
  before?: string;
  /** Tinggi layar (default 844), untuk halaman yang perlu terlihat lebih panjang. */
  height?: number;
};

const SHOTS: Shot[] = [
  { file: "dasbor.png", path: "/", height: 1640 },
  {
    file: "catat.png",
    path: "/catat",
    // Tampilkan form yang sudah terisi dari tombol cepat.
    before: `[...document.querySelectorAll("button")].find((b) => b.textContent === "Makan siang")?.click()`,
  },
  { file: "riwayat.png", path: "/riwayat" },
  {
    file: "detail-transfer.png",
    path: "/riwayat",
    before: `[...document.querySelectorAll('a[href^="/riwayat/"]')].find((a) => a.textContent.includes("Menabung"))?.click()`,
  },
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Klien CDP kecil: kirim perintah, tunggu balasan dengan id yang sama. */
function connect(url: string) {
  const ws = new WebSocket(url);
  let nextId = 1;
  const pending = new Map<number, (result: unknown) => void>();
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      if (msg.error) throw new Error(`CDP: ${msg.error.message}`);
      pending.get(msg.id)!(msg.result);
      pending.delete(msg.id);
    }
  });
  const ready = new Promise((resolve) => ws.addEventListener("open", resolve));
  return {
    ready,
    send<T = Record<string, unknown>>(method: string, params: object = {}): Promise<T> {
      const id = nextId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((resolve) => pending.set(id, resolve as (r: unknown) => void));
    },
    close: () => ws.close(),
  };
}

async function main() {
  if (!CHROME_PATH) throw new Error("Isi CHROME_PATH dengan lokasi chrome.exe/chromium.");

  // Profil Chrome sementara, dihapus setelah selesai.
  const profile = mkdtempSync(path.join(tmpdir(), "mymoney-shots-"));
  const chrome = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  try {
    let targets: { type: string; webSocketDebuggerUrl: string }[] = [];
    for (let i = 0; i < 50 && targets.length === 0; i++) {
      await sleep(200);
      targets = await fetch(`http://127.0.0.1:${PORT}/json/list`)
        .then((r) => r.json())
        .then((list) => list.filter((t: { type: string }) => t.type === "page"))
        .catch(() => []);
    }
    if (targets.length === 0) throw new Error("Chrome tidak bisa dihubungi lewat CDP.");

    const cdp = connect(targets[0].webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send("Page.enable");

    // Login lewat form dengan akun database demo. Kalau server ternyata memakai
    // database asli, login ini gagal dan data asli tidak ikut terpotret.
    await cdp.send("Page.navigate", { url: `${BASE_URL}/login` });
    await sleep(2500);
    await cdp.send("Runtime.evaluate", {
      expression: `
        document.querySelector("#username").value = ${JSON.stringify(DEMO_LOGIN.username)};
        document.querySelector("#password").value = ${JSON.stringify(DEMO_LOGIN.password)};
        document.querySelector("form").requestSubmit();
      `,
    });
    await sleep(4000);
    const { result } = await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
      expression: "location.pathname",
    });
    if (result.value !== "/") {
      throw new Error("Login demo gagal. Pastikan server memakai database dari `npm run db:demo`.");
    }

    mkdirSync(OUT_DIR, { recursive: true });
    for (const shot of SHOTS) {
      // Ukuran layar HP (lebar 390), dipotret 2× supaya tajam.
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: 390,
        height: shot.height ?? 844,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await cdp.send("Page.navigate", { url: BASE_URL + shot.path });
      await sleep(2500); // tunggu Suspense selesai mengalirkan data
      if (shot.before) {
        await cdp.send("Runtime.evaluate", { expression: shot.before });
        await sleep(1500);
      }
      const { data } = await cdp.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
      writeFileSync(path.join(OUT_DIR, shot.file), Buffer.from(data, "base64"));
      console.log(`✓ ${OUT_DIR}/${shot.file}`);
    }
    cdp.close();
  } finally {
    chrome.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
