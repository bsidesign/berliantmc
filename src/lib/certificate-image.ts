// Renders a winner certificate to a PNG and downloads it.
// Drawn straight onto a canvas (no DOM screenshot library), so the output is
// identical on every device and always 1920x1080.

const W = 1920;
const H = 1080;
const FONT = "Onest, 'Plus Jakarta Sans', system-ui, sans-serif";

export type CertificateData = {
  category: string; // e.g. "Prepared Speech"
  names: string[]; // one name, or several on a tie
  clubName: string;
  dateLabel: string;
};

function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`;
}

// Largest font size (<= max) at which every line fits within maxWidth.
function fitSize(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  weight: number,
  max: number,
  min: number,
  maxWidth: number,
) {
  let size = max;
  while (size > min) {
    ctx.font = font(weight, size);
    if (lines.every((l) => ctx.measureText(l).width <= maxWidth)) break;
    size -= 2;
  }
  return size;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Award rosette, matching lucide's "Award" icon used on screen.
function drawAward(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(12, 8, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.stroke(
    new Path2D(
      "m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526",
    ),
  );
  ctx.restore();
}

// Big trophy for the right-hand side, drawn from lucide's "Trophy" paths.
function drawTrophy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 24, s / 24);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of [
    "M6 9H4.5a2.5 2.5 0 0 1 0-5H6",
    "M18 9h1.5a2.5 2.5 0 0 0 0-5H18",
    "M4 22h16",
    "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22",
    "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22",
    "M18 2H6v7a6 6 0 0 0 12 0V2Z",
  ]) {
    ctx.stroke(new Path2D(d));
  }
  ctx.restore();
}

export async function renderCertificate(data: CertificateData): Promise<Blob> {
  // Make sure the web font is ready before drawing, otherwise the canvas
  // silently falls back to a system font.
  if (document.fonts) {
    await Promise.all(
      [400, 500, 600, 800].map((w) => document.fonts.load(font(w, 40)).catch(() => undefined)),
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  // Background: same 157deg brand gradient as the on-screen certificate.
  const angle = ((157 - 90) * Math.PI) / 180;
  const len = Math.abs(W * Math.cos(angle)) + Math.abs(H * Math.sin(angle));
  const dx = (Math.cos(angle) * len) / 2;
  const dy = (Math.sin(angle) * len) / 2;
  const bg = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
  bg.addColorStop(0.2, "#2182c3");
  bg.addColorStop(1, "#203481");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft decorative circles.
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.beginPath();
  ctx.arc(W - 120, 80, 340, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(80, H + 40, 260, 0, Math.PI * 2);
  ctx.fill();

  // Thin inner frame.
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2;
  roundRect(ctx, 48, 48, W - 96, H - 96, 32);
  ctx.stroke();

  // Right-hand trophy panel.
  const panelSize = 520;
  const panelX = W - 160 - panelSize;
  const panelY = (H - panelSize) / 2;
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  roundRect(ctx, panelX, panelY, panelSize, panelSize, 56);
  ctx.fill();
  drawTrophy(ctx, panelX + 90, panelY + 90, panelSize - 180);

  // Left-hand text column.
  const left = 160;
  const textWidth = panelX - left - 80;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  let y = 160;
  drawAward(ctx, left - 8, y, 88);
  y += 160;

  ctx.font = font(600, 56);
  ctx.fillText("Congratulations!", left, y);
  y += 50;

  // Outlined pill: "YOU'RE THE BEST PREPARED SPEECH"
  const pill = `YOU\u2019RE THE BEST ${data.category.toUpperCase()}`;
  ctx.font = font(500, 30);
  const pillW = Math.min(ctx.measureText(pill).width + 56, textWidth);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2;
  roundRect(ctx, left, y, pillW, 64, 12);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText(pill, left + 28, y + 43);
  y += 64;

  // Winner name(s) — shrink to fit, up to three lines for ties.
  const names = data.names.slice(0, 3);
  const nameSize = fitSize(ctx, names, 800, names.length > 1 ? 76 : 104, 40, textWidth);
  ctx.fillStyle = "#fff";
  ctx.font = font(800, nameSize);
  y += 40;
  for (const n of names) {
    y += nameSize * 1.1;
    ctx.fillText(n, left, y);
  }

  y += 64;
  ctx.font = font(400, 30);
  ctx.fillText("Keep practicing, keep growing,", left, y);
  y += 44;
  ctx.fillText("and keep inspiring others with your voice.", left, y);

  // Club + date pinned to the bottom.
  ctx.font = font(600, 32);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText(data.clubName, left, H - 170);
  ctx.font = font(400, 26);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(data.dateLabel, left, H - 128);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), "image/png"),
  );
}

function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function downloadCertificate(data: CertificateData) {
  const blob = await renderCertificate(data);
  const filename = `best-${slug(data.category)}-${slug(data.names.join(" "))}.png`;

  // On phones, the share sheet is the easiest way to save to Photos / send on WhatsApp.
  const file = new File([blob], filename, { type: "image/png" });
  if (
    typeof navigator !== "undefined" &&
    navigator.canShare?.({ files: [file] }) &&
    /Android|iPhone|iPad/i.test(navigator.userAgent)
  ) {
    try {
      await navigator.share({ files: [file], title: `Best ${data.category}` });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // user closed the sheet
      // otherwise fall through to a normal download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
