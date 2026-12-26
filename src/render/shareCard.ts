import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ARENA_CATALOG, CAR_CATALOG, MODE_CONFIG } from '../core/config';
import type { GameState } from '../core/types';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function createResultShareCard(
  gameCanvas: HTMLCanvasElement,
  state: GameState
): Promise<Blob | null> {
  if (!state.result) return null;
  const r = state.result;

  const w = 1080;
  const h = 608;
  const card = document.createElement('canvas');
  card.width = w;
  card.height = h;
  const ctx = card.getContext('2d');
  if (!ctx) return null;

  // Draw live game canvas snapshot as background
  ctx.drawImage(gameCanvas, 0, 0, w, h);

  // Dark translucent overlay for readability
  const overlay = ctx.createLinearGradient(0, 0, 0, h);
  overlay.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
  overlay.addColorStop(0.5, 'rgba(15, 23, 42, 0.68)');
  overlay.addColorStop(1, 'rgba(2, 6, 23, 0.92)');
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, w, h);

  // Border frame
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Header
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PUSH CAR', 64, 96);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  const modeLabel = MODE_CONFIG[r.mode].label;
  ctx.fillText(`${modeLabel} · ${r.success ? 'FINISH!' : 'CUT-OFF'}`, 64, 134);

  if (r.isNewBest) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(w - 256, 62, 192, 48, 24);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEW BEST!', w - 160, 94);
  }

  // Stats grid
  const stats = [
    { label: 'JARAK', value: `${r.distanceM.toFixed(1)} m`, color: '#f8fafc' },
    { label: 'WAKTU', value: `${r.elapsedSec.toFixed(2)} s`, color: '#fbbf24' },
    { label: 'TOP SPEED', value: `${(r.maxSpeedMs * 3.6).toFixed(0)} km/h`, color: '#38bdf8' },
    { label: 'BEST MODE', value: r.bestLabel, color: '#4ade80' }
  ];

  const cardW = 220;
  const cardH = 140;
  const gap = 24;
  const startX = (w - (cardW * 4 + gap * 3)) / 2;
  const startY = 230;

  stats.forEach((s, idx) => {
    const x = startX + idx * (cardW + gap);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, startY, cardW, cardH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, x + cardW / 2, startY + 46);

    ctx.fillStyle = s.color;
    ctx.font = '900 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(s.value, x + cardW / 2, startY + 102);
  });

  // Footer info
  const carName = CAR_CATALOG.find((c) => c.id === state.carId)?.name ?? state.carId;
  const arenaName = ARENA_CATALOG.find((a) => a.id === state.arenaId)?.name ?? state.arenaId;

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Mobil: ${carName}   •   Arena: ${arenaName}`, 64, h - 64);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Tap: ${r.tapCount}`, w - 64, h - 64);

  return new Promise<Blob | null>((resolve) => {
    card.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareResultImage(
  gameCanvas: HTMLCanvasElement,
  state: GameState
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await createResultShareCard(gameCanvas, state);
  if (!blob || !state.result) return 'failed';

  const r = state.result;
  const text = `Hasil balap Push Car (${MODE_CONFIG[r.mode].label}): ${r.distanceM.toFixed(1)} m dalam ${r.elapsedSec.toFixed(2)}s · Top Speed ${(r.maxSpeedMs * 3.6).toFixed(0)} km/h!`;

  // Native Android / iOS share sheet (WhatsApp, Instagram, TikTok, Facebook, etc.)
  if (Capacitor.isNativePlatform()) {
    try {
      const base64Data = await blobToBase64(blob);
      const fileName = `push-car-result-${Date.now()}.png`;
      const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache
      });
      await Share.share({
        title: 'Push Car — Hasil Balap',
        text,
        files: [saved.uri],
        dialogTitle: 'Bagikan hasil balap ke...'
      });
      return 'shared';
    } catch {
      return 'failed';
    }
  }

  const file = new File([blob], 'push-car-result.png', { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({
        title: 'Push Car — Hasil Balap',
        text,
        files: [file]
      });
      return 'shared';
    } catch {
      // User cancelled share sheet or platform rejected; fall through cleanly
      return 'failed';
    }
  }

  // Fallback: download PNG image
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'push-car-result.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
