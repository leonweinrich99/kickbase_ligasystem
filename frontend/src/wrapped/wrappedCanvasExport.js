// ============================================================================
// Hinrunde Wrapped – High-Res 9:16 Story PNG Generator (1080x1920)
//
// Rendert ein scharfes, im Oktagon/Hexagon-App-Design gehaltenes Share-Poster
// direkt per HTML5 Canvas (keine externen Dependencies, funktioniert offline
// und mit Web Share API auf iOS/Android sowie Direkt-Download am Desktop).
// ============================================================================

import { formatMoneyShort, formatPoints } from './wrappedData';

function drawOctagonPath(ctx, x, y, w, h, cut) {
  const c = Math.min(cut, w / 3, h / 3);
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function drawHexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawOctCard(ctx, x, y, w, h, cut = 22, fill = 'rgba(23,23,28,0.82)', stroke = 'rgba(255,255,255,0.12)') {
  drawOctagonPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function loadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderWrappedPosterBlob(wrapped, avatarUrl) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const accent = wrapped.leagueColor || '#ff5c3e';
  const personaAccent = wrapped.persona?.accent || accent;

  // 1. Deep Obsidian Background + Dual Ambient Glows
  ctx.fillStyle = '#050508';
  ctx.fillRect(0, 0, W, H);

  const g1 = ctx.createRadialGradient(W * 0.18, H * 0.12, 40, W * 0.18, H * 0.12, 760);
  g1.addColorStop(0, `${accent}55`);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.85, H * 0.78, 40, W * 0.85, H * 0.78, 720);
  g2.addColorStop(0, `${personaAccent}44`);
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative hex wireframes
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 2;
  drawHexPath(ctx, W - 90, 210, 220);
  ctx.stroke();
  drawHexPath(ctx, 90, H - 240, 260);
  ctx.stroke();
  ctx.restore();

  // 2. Top Brand Header
  ctx.fillStyle = '#8b92a5';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText('KICKBASE LIGASYSTEM · SAISON 26/27', 80, 120);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.fillText('SEASON 1', 80, 205);
  ctx.fillStyle = accent;
  ctx.fillText('WRAPPED', 80, 282);

  // Matchday Pill
  const mdText = `ST 1–${wrapped.latestMatchday}`;
  drawOctCard(ctx, W - 260, 145, 180, 58, 12, 'rgba(255,255,255,0.08)', `${accent}88`);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(mdText, W - 170, 183);
  ctx.textAlign = 'left';

  // 3. Manager Identity Hero Card
  drawOctCard(ctx, 80, 345, W - 160, 220, 28, 'rgba(20,21,27,0.88)', `${accent}66`);

  const avatarImg = await loadImageSafe(avatarUrl);
  ctx.save();
  drawHexPath(ctx, 185, 455, 68);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, 117, 387, 136, 136);
  } else {
    ctx.fillStyle = '#1f212a';
    ctx.fillRect(117, 387, 136, 136);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((wrapped.name || '?').charAt(0).toUpperCase(), 185, 474);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  drawHexPath(ctx, 185, 455, 68);
  ctx.lineWidth = 4;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '900 24px Inter, system-ui, sans-serif';
  ctx.fillText(`${wrapped.leagueName}  ·  PLATZ ${wrapped.rank}  ·  TOP ${wrapped.topPercent}%`, 290, 412);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px Inter, system-ui, sans-serif';
  const displayName = wrapped.name.length > 18 ? `${wrapped.name.slice(0, 17)}…` : wrapped.name;
  ctx.fillText(displayName, 290, 475);

  ctx.fillStyle = personaAccent;
  ctx.font = '800 26px Inter, system-ui, sans-serif';
  ctx.fillText(`${wrapped.persona.title.toUpperCase()}`, 290, 524);

  // 4. 2x2 Big KPI Grid
  const kpis = [
    { label: 'GESAMTPUNKTE', value: formatPoints(wrapped.points), sub: `Ø ${formatPoints(wrapped.avgPoints)} / ST`, color: accent },
    { label: 'MANAGER-RATING', value: String(wrapped.rating?.score ?? '—'), sub: `${wrapped.rating?.level || 'Bewertet'} · #${wrapped.overallRank}/${wrapped.overallTotal} gesamt`, color: '#f4c542' },
    {
      label: 'TRADING-PROFIT',
      value: wrapped.transfers.weightedProfit != null ? formatMoneyShort(wrapped.transfers.weightedProfit, { signed: true }) : `${wrapped.transfers.totalCount} Deals`,
      sub: `${wrapped.transfers.totalCount} Transfers`,
      color: '#22d3ee',
    },
    {
      label: 'GLÜCK VS. xP',
      value: `${wrapped.xp.delta >= 0 ? '+' : ''}${formatPoints(wrapped.xp.delta)}`,
      sub: wrapped.xp.verdictTitle,
      color: wrapped.xp.delta >= 0 ? '#34d399' : '#818cf8',
    },
  ];

  const cardW = (W - 160 - 28) / 2;
  const cardH = 225;
  kpis.forEach((k, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = 80 + col * (cardW + 28);
    const cy = 605 + row * (cardH + 28);
    drawOctCard(ctx, cx, cy, cardW, cardH, 24, 'rgba(20,21,27,0.85)', 'rgba(255,255,255,0.12)');

    ctx.fillStyle = '#8b92a5';
    ctx.font = '800 22px Inter, system-ui, sans-serif';
    ctx.fillText(k.label, cx + 34, cy + 58);

    ctx.fillStyle = k.color;
    ctx.font = '900 62px Inter, system-ui, sans-serif';
    ctx.fillText(k.value, cx + 34, cy + 138);

    ctx.fillStyle = '#c9d0df';
    ctx.font = '700 23px Inter, system-ui, sans-serif';
    ctx.fillText(k.sub.slice(0, 30), cx + 34, cy + 188);
  });

  // 5. Top 3 Players Card
  const topY = 1110;
  drawOctCard(ctx, 80, topY, W - 160, 415, 28, 'rgba(20,21,27,0.88)', 'rgba(255,255,255,0.12)');
  ctx.fillStyle = '#8b92a5';
  ctx.font = '800 24px Inter, system-ui, sans-serif';
  ctx.fillText('DEINE TOP 3 PUNKTEBRINGER', 120, topY + 62);

  const top3 = (wrapped.players?.topPlayers || []).slice(0, 3);
  top3.forEach((p, idx) => {
    const ry = topY + 135 + idx * 92;
    ctx.fillStyle = idx === 0 ? '#f4c542' : '#8b92a5';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.fillText(`#${idx + 1}`, 120, ry);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px Inter, system-ui, sans-serif';
    ctx.fillText(p.name.slice(0, 22), 205, ry - 4);

    ctx.fillStyle = '#8b92a5';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillText(`${p.teamName || 'Bundesliga'} · ${p.starts} Einsätze`, 205, ry + 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? '#34d399' : '#ffffff';
    ctx.font = '900 38px Inter, system-ui, sans-serif';
    ctx.fillText(`${formatPoints(p.totalPoints)} Pkt`, W - 120, ry + 4);
    ctx.textAlign = 'left';
  });

  // 6. Highlight Strip: Sahne-Spieltag + Pokal
  const footY = 1560;
  drawOctCard(ctx, 80, footY, cardW, 180, 22, 'rgba(20,21,27,0.85)', 'rgba(245,158,11,0.38)');
  ctx.fillStyle = '#f59e0b';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText('SAHNE-SPIELTAG', 114, footY + 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.fillText(
    wrapped.bestMatchday ? `${formatPoints(wrapped.bestMatchday.points)} Pkt` : '—',
    114,
    footY + 114
  );
  ctx.fillStyle = '#a1a8b8';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText(
    wrapped.bestMatchday ? `Spieltag ${wrapped.bestMatchday.day}` : '—',
    114,
    footY + 152
  );

  drawOctCard(ctx, 80 + cardW + 28, footY, cardW, 180, 22, 'rgba(20,21,27,0.85)', 'rgba(168,85,247,0.42)');
  ctx.fillStyle = '#a855f7';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText('POKAL-RUN', 80 + cardW + 62, footY + 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px Inter, system-ui, sans-serif';
  ctx.fillText(
    wrapped.pokal?.furthestRound || 'Kein Start',
    80 + cardW + 62,
    footY + 112
  );
  ctx.fillStyle = '#c4b5fd';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText(
    wrapped.pokal?.isChampion
      ? 'POKAL-SIEGER!'
      : wrapped.pokal?.isStillAlive
        ? 'Noch im Rennen!'
        : `${wrapped.pokal?.winsCount || 0} K.-o.-Siege`,
    80 + cardW + 62,
    footY + 152
  );

  // 7. Footer URL
  ctx.textAlign = 'center';
  ctx.fillStyle = '#626978';
  ctx.font = '800 22px Inter, system-ui, sans-serif';
  ctx.fillText('kickbase-ligasystem.vercel.app', W / 2, H - 90);
  ctx.textAlign = 'left';

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}

export async function shareOrDownloadWrappedPoster(wrapped, avatarUrl) {
  const blob = await renderWrappedPosterBlob(wrapped, avatarUrl);
  if (!blob) return { ok: false, method: 'none' };

  const safeName = String(wrapped.name || 'manager')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `kickbase-wrapped-${safeName}-26-27.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: `${wrapped.name} – Hinrunde Wrapped 26/27`,
        text: `Mein Kickbase Ligasystem Hinrunde Wrapped: ${formatPoints(wrapped.points)} Punkte (${wrapped.persona.title})`,
        files: [file],
      });
      return { ok: true, method: 'share' };
    } catch (err) {
      if (err?.name === 'AbortError') return { ok: false, method: 'cancelled' };
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { ok: true, method: 'download' };
}
