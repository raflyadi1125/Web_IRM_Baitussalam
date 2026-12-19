import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

const certDir = fileURLToPath(new URL("./certs/", import.meta.url));

/** Buat ulang sertifikat mkcert kalau daftar IP laptop berubah. */
function siapkanSertifikat() {
  const key = join(certDir, "dev-key.pem");
  const cert = join(certDir, "dev.pem");
  const penanda = join(certDir, ".hosts");

  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i!.address)
    .sort();
  const hosts = ["localhost", "127.0.0.1", "::1", ...ips];

  const lama = existsSync(penanda) ? readFileSync(penanda, "utf8") : "";
  const perluBuat = !existsSync(key) || !existsSync(cert) || lama !== hosts.join(",");

  if (perluBuat) {
    try {
      mkdirSync(certDir, { recursive: true });
      execFileSync("mkcert", ["-cert-file", cert, "-key-file", key, ...hosts], { stdio: "inherit" });
      writeFileSync(penanda, hosts.join(","));
    } catch {
      console.warn("[vite] mkcert gagal dijalankan, memakai sertifikat lama kalau ada.");
    }
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "0.0.0.0",
    https: siapkanSertifikat(),
    proxy: {
      "/api": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/health": { target: "http://127.0.0.1:3000", changeOrigin: true },
    },
  },
});