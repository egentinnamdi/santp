"use client";

import {
  formatNaira,
  formatPaymentDate,
  formatPaymentMethod,
  type PaymentTransactionRecord,
} from "./api";

/**
 * Renders a crisp high-DPI PNG receipt matching Figma Screen 63 (Receipt)
 * so users can download or natively share receipts without external PDF deps.
 */
export async function renderReceiptPngBlob(
  tx: PaymentTransactionRecord
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const width = 760;
  const height = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Outer canvas background (#f4f6fb)
  ctx.fillStyle = "#f4f6fb";
  ctx.fillRect(0, 0, width, height);

  // White ticket card
  const cardX = 48;
  const cardY = 48;
  const cardW = width - 96;
  const cardH = height - 96;
  const radius = 44;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, radius);
  ctx.fill();

  const cx = width / 2;
  const isFailed = tx.status === "failed";

  // Top status circle
  ctx.fillStyle = isFailed ? "#fdecec" : "#e6f6e6";
  ctx.beginPath();
  ctx.arc(cx, cardY + 124, 62, 0, Math.PI * 2);
  ctx.fill();

  // Check or X glyph
  ctx.strokeStyle = isFailed ? "#c62828" : "#1e6b1e";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (isFailed) {
    ctx.moveTo(cx - 20, cardY + 104);
    ctx.lineTo(cx + 20, cardY + 144);
    ctx.moveTo(cx + 20, cardY + 104);
    ctx.lineTo(cx - 20, cardY + 144);
  } else {
    ctx.moveTo(cx - 22, cardY + 126);
    ctx.lineTo(cx - 6, cardY + 142);
    ctx.lineTo(cx + 24, cardY + 108);
  }
  ctx.stroke();

  // Amount
  ctx.fillStyle = "#071a52";
  ctx.font = "800 68px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(formatNaira(tx.totalKobo), cx, cardY + 276);

  // Status label
  ctx.fillStyle = isFailed ? "#c62828" : "#1e6b1e";
  ctx.font = "700 26px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText(
    isFailed
      ? "Payment failed"
      : tx.status === "pending"
        ? "Payment pending"
        : "Payment successful",
    cx,
    cardY + 328
  );

  // Perforated divider + side semicircle cutouts
  const dividerY = cardY + 392;
  ctx.strokeStyle = "#e6e9f0";
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.moveTo(cardX + 36, dividerY);
  ctx.lineTo(cardX + cardW - 36, dividerY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#f4f6fb";
  ctx.beginPath();
  ctx.arc(cardX, dividerY, 24, 0, Math.PI * 2);
  ctx.arc(cardX + cardW, dividerY, 24, 0, Math.PI * 2);
  ctx.fill();

  // Detail rows
  const rows: Array<[string, string]> = [
    ["Item", tx.title],
    ["Paid by", tx.paidBy],
    ["Method", formatPaymentMethod(tx.method)],
    ["Date", formatPaymentDate(tx.paidAt || tx.createdAt, true)],
    ["Reference", tx.reference],
  ];

  let rowY = dividerY + 86;
  for (const [label, value] of rows) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#5b6472";
    ctx.font = "500 24px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(label, cardX + 48, rowY);

    ctx.textAlign = "right";
    ctx.fillStyle = "#111111";
    ctx.font = "700 24px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(value, cardX + cardW - 48, rowY);

    rowY += 76;
  }

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#5b6472";
  ctx.font = "500 22px 'Plus Jakarta Sans', system-ui, sans-serif";
  ctx.fillText("SANTP EdTech Academy · Official receipt", cx, cardY + cardH - 54);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function downloadReceiptPng(
  tx: PaymentTransactionRecord
): Promise<boolean> {
  const blob = await renderReceiptPngBlob(tx);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `SANTP-Receipt-${tx.reference}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export async function shareReceipt(
  tx: PaymentTransactionRecord
): Promise<"shared" | "downloaded" | "copied"> {
  const summaryText = `SANTP Receipt · ${formatNaira(tx.totalKobo)} for ${tx.title} · Ref: ${tx.reference}`;

  try {
    const blob = await renderReceiptPngBlob(tx);
    if (
      blob &&
      typeof navigator !== "undefined" &&
      "share" in navigator &&
      "canShare" in navigator
    ) {
      const file = new File([blob], `SANTP-Receipt-${tx.reference}.png`, {
        type: "image/png",
      });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Receipt · ${tx.reference}`,
          text: summaryText,
          files: [file],
        });
        return "shared";
      }
    }

    if (typeof navigator !== "undefined" && "share" in navigator) {
      await navigator.share({
        title: `Receipt · ${tx.reference}`,
        text: summaryText,
        url: window.location.href,
      });
      return "shared";
    }
  } catch {
    // Fall through to direct download / copy
  }

  const downloaded = await downloadReceiptPng(tx);
  if (downloaded) return "downloaded";

  if (typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(summaryText).catch(() => {});
  }
  return "copied";
}
