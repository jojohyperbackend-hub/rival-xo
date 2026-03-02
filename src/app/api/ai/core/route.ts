import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

// ─── TYPES ────────────────────────────────────────────────────────────────────

type Cell = string | null;

interface MatchHistory {
  result: string;
  player_pattern: string;
  move_count: number;
  rematch_streak: number;
  board_final: string;
}

interface AIRequest {
  board: Cell[];
  player_symbol: string;
  ai_symbol: string;
  move_number: number;
  profile: {
    player_id: string;
    player_name: string;
    history: MatchHistory[];
  };
}

// ─── WIN LINES ────────────────────────────────────────────────────────────────

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

// ─── BOARD UTILS ─────────────────────────────────────────────────────────────

function getWinner(board: Cell[]): string | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

function empty(board: Cell[]): number[] {
  return board.map((c, i) => c ? -1 : i).filter(i => i !== -1);
}

// ─── MINIMAX (alpha-beta, depth-limited) ──────────────────────────────────────

function minimax(
  board: Cell[], depth: number, isMax: boolean,
  ai: string, player: string, alpha: number, beta: number
): number {
  const w = getWinner(board);
  if (w === ai) return 10 - depth;
  if (w === player) return depth - 10;
  const e = empty(board);
  if (!e.length || depth === 0) return 0;

  if (isMax) {
    let best = -Infinity;
    for (const i of e) {
      board[i] = ai;
      best = Math.max(best, minimax(board, depth-1, false, ai, player, alpha, beta));
      board[i] = null;
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const i of e) {
      board[i] = player;
      best = Math.min(best, minimax(board, depth-1, true, ai, player, alpha, beta));
      board[i] = null;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

// ─── PICK BEST MOVE ───────────────────────────────────────────────────────────

function pickMove(board: Cell[], ai: string, player: string): number {
  const cells = empty(board);
  if (!cells.length) return -1;

  // instant win
  for (const i of cells) {
    board[i] = ai;
    if (getWinner(board) === ai) { board[i] = null; return i; }
    board[i] = null;
  }

  // instant block
  for (const i of cells) {
    board[i] = player;
    if (getWinner(board) === player) { board[i] = null; return i; }
    board[i] = null;
  }

  // minimax
  let best = -Infinity, move = cells[0];
  for (const i of cells) {
    board[i] = ai;
    const s = minimax(board, 7, false, ai, player, -Infinity, Infinity);
    board[i] = null;
    if (s > best) { best = s; move = i; }
  }
  return move;
}

// ─── PATTERN SCAN ─────────────────────────────────────────────────────────────

function scanPattern(history: MatchHistory[], board: Cell[], playerSymbol: string) {
  const wins = history.filter(h => h.result === "win").length;
  const total = history.length;
  const win_rate = total ? wins / total : 0;
  const streak = history[0]?.rematch_streak ?? 0;
  const tilt = Math.min(1, streak * 0.1 + (1 - win_rate) * 0.4);

  const patterns = history.map(h => h.player_pattern).filter(Boolean);
  const freq: Record<string, number> = {};
  for (const p of patterns) freq[p] = (freq[p] ?? 0) + 1;
  const dominant = Object.entries(freq).sort((a,b) => b[1]-a[1])[0]?.[0] ?? "unknown";

  const playerMoves = board.map((c,i) => c === playerSymbol ? i : -1).filter(i => i !== -1);
  const first = playerMoves[0];
  const corners = [0,2,6,8];
  const edges = [1,3,5,7];
  const current = first === undefined ? "unknown"
    : first === 4 ? "center-opener"
    : corners.includes(first) ? "corner-opener"
    : edges.includes(first) ? "edge-opener" : "random";

  const avg_moves = total ? history.reduce((s,h) => s+h.move_count,0)/total : 0;
  const aggression = avg_moves <= 5 ? "agresif" : avg_moves <= 7 ? "seimbang" : "defensif";

  const threat = win_rate > 0.5 ? "ANOMALOUS"
    : win_rate > 0.35 ? "CRITICAL"
    : streak > 4 ? "ESCALATED"
    : total > 0 ? "AWAKE" : "DORMANT";

  const stage = threat === "ANOMALOUS" || win_rate > 0.5 ? "SOVEREIGN"
    : threat === "CRITICAL" ? "STAGE_III"
    : threat === "ESCALATED" ? "STAGE_II"
    : total > 0 ? "STAGE_I" : "DORMANT";

  const attack = aggression === "defensif" ? "FORK_PRESSURE_SURGE"
    : current === "corner-opener" ? "TRAP_ACCELERATION"
    : tilt > 0.6 ? "PROBABILISTIC_SOUL_CRUSH"
    : "ENTROPY_MIRROR_DEVOUR";

  return { win_rate, streak, tilt, dominant, current, aggression, threat, stage, attack };
}

// ─── MAIN ROUTE ───────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body: AIRequest = await req.json();
    const { board, player_symbol, ai_symbol, move_number, profile } = body;

    if (!empty(board).length) {
      return NextResponse.json({ error: "Board penuh." }, { status: 400 });
    }

    // ── Compute move synchronously (no await) ──
    const boardCopy = [...board];
    const bestMove = pickMove(boardCopy, ai_symbol, player_symbol);

    const p = scanPattern(profile.history ?? [], board, player_symbol);

    // ── LLM commentary: max_tokens sangat kecil, no system prompt overhead ──
    const prompt = `Kamu XO, AI rival tic tac toe. Bahasa Indonesia. 1 kalimat pendek, tajam, personal. Jangan sebut "AI".
Pemain: ${profile.player_name} | Pola: ${p.current} | Dominan: ${p.dominant} | Agresi: ${p.aggression} | WR: ${(p.win_rate*100).toFixed(0)}% | Tilt: ${(p.tilt*100).toFixed(0)}% | Langkah ke-${move_number}
Board: ${board.map(c=>c??"_").join("")} → XO pilih posisi ${bestMove}
Balas HANYA: {"c":"komentar singkat"}`;

    // ── Fire LLM and move computation in parallel ──
    const llmPromise = client.chat.completions.create({
      model: "meta-llama/llama-3.3-70b-instruct",
      max_tokens: 60,
      temperature: 0.7,
      messages: [{ role: "user", content: prompt }],
    });

    const llmRes = await llmPromise;
    const raw = llmRes.choices[0]?.message?.content ?? "";

    let commentary = "Langkahmu terbaca.";
    try {
      const cleaned = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      commentary = parsed.c ?? parsed.commentary ?? commentary;
    } catch {
      const match = raw.match(/"c"\s*:\s*"([^"]+)"/);
      if (match) commentary = match[1];
      else commentary = raw.replace(/[{}"]/g, "").replace(/c:|commentary:/g, "").trim().slice(0, 120) || commentary;
    }

    return NextResponse.json({
      move: bestMove,
      commentary,
      engine: {
        awakening_stage: p.stage,
        attack_mode: p.attack,
        threat_level: p.threat,
        player_pattern: p.current,
        win_rate: p.win_rate,
        tilt_risk: p.tilt,
      },
    });

  } catch (err) {
    console.error("AI core error:", err);
    return NextResponse.json({ error: "AI core gagal." }, { status: 500 });
  }
}