"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import Cookies from "js-cookie";

// ─── TYPES ────────────────────────────────────────────────────────────────────

type Cell = "X" | "O" | null;
type GameStatus = "idle" | "playing" | "ai_thinking" | "win" | "lose" | "draw";

interface EngineState {
  awakening_stage: string;
  attack_mode:     string;
  threat_level:    string;
  player_pattern:  string;
  win_rate:        number;
  tilt_risk:       number;
}

interface LeaderboardEntry {
  player_id:      string;
  player_name:    string;
  result:         string;
  rematch_streak: number;
  created_at:     string;
}

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

const STAGE_COLOR: Record<string, string> = {
  DORMANT:   "#4A5568",
  STAGE_I:   "#00D4FF",
  STAGE_II:  "#FFB347",
  STAGE_III: "#FF4D6D",
  SOVEREIGN: "#FF4D6D",
};

const IDLE_LINES = [
  "Pilihanmu membuka dirimu.",
  "Aku sudah tahu kamu akan ke situ.",
  "Pattern-mu terlalu mudah dibaca.",
  "Kamu tidak bisa menyembunyikan apapun.",
  "Mulai jika berani.",
];

// ─── UTILS ────────────────────────────────────────────────────────────────────

function getWinner(board: Cell[]): { winner: string | null; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c])
      return { winner: board[a], line };
  }
  return { winner: null, line: null };
}

function isFull(board: Cell[]): boolean {
  return board.every((c) => c !== null);
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function GamePage() {
  const router = useRouter();

  // Auth
  const [playerId,   setPlayerId]   = useState("");
  const [playerName, setPlayerName] = useState("");
  const playerSymbol: "X" = "X";
  const aiSymbol:     "O" = "O";

  // Game
  const [board,        setBoard]        = useState<Cell[]>(Array(9).fill(null));
  const [status,       setStatus]       = useState<GameStatus>("idle");
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [winLine,      setWinLine]      = useState<number[] | null>(null);
  const [moveNumber,   setMoveNumber]   = useState(0);

  // Score
  const [wins,          setWins]          = useState(0);
  const [losses,        setLosses]        = useState(0);
  const [draws,         setDraws]         = useState(0);
  const [rematchStreak, setRematchStreak] = useState(0);

  // AI
  const [commentary,    setCommentary]    = useState("XO mengamati. Mulai jika berani.");
  const [engine,        setEngine]        = useState<EngineState | null>(null);
  const [historyCache,  setHistoryCache]  = useState<any[]>([]);

  // Result
  const [showResult,    setShowResult]    = useState(false);
  const [resultMessage, setResultMessage] = useState("");

  // Leaderboard
  const [leaderboard,  setLeaderboard]  = useState<LeaderboardEntry[]>([]);
  const [lbLoading,    setLbLoading]    = useState(false);
  const [resetting,    setResetting]    = useState(false);
  const [showConfirm,  setShowConfirm]  = useState(false);

  // ── AUTH ────────────────────────────────────────────────────────────────

  useEffect(() => {
    const guestName = sessionStorage.getItem("guest_name");
    if (guestName) {
      setPlayerName(guestName);
      setPlayerId(`guest_${guestName.toLowerCase().replace(/\s/g, "_")}`);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) { router.push("/login"); return; }
      setPlayerId(user.uid);
      setPlayerName(user.displayName ?? "Pemain");
    });
    return () => unsub();
  }, [router]);

  // ── LOAD HISTORY ────────────────────────────────────────────────────────

  const loadHistory = useCallback(async (pid: string) => {
    try {
      const res = await fetch("/api/crud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "getProfile", payload: { player_id: pid } }),
      });
      const json = await res.json();
      if (json.success) setHistoryCache(json.data ?? []);
    } catch {}
  }, []);

  useEffect(() => { if (playerId) loadHistory(playerId); }, [playerId, loadHistory]);

  // ── LOAD LEADERBOARD ────────────────────────────────────────────────────

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const res = await fetch("/api/crud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "getLeaderboard", payload: {} }),
      });
      const json = await res.json();
      if (json.success) setLeaderboard(json.data ?? []);
    } catch {}
    setLbLoading(false);
  }, []);

  useEffect(() => { loadLeaderboard(); }, [loadLeaderboard]);

  // ── RESET LEADERBOARD ───────────────────────────────────────────────────

  const handleReset = async () => {
    setResetting(true);
    setShowConfirm(false);
    try {
      await fetch("/api/crud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetLeaderboard", payload: {} }),
      });
      setLeaderboard([]);
    } catch {}
    setResetting(false);
  };

  // ── IDLE COMMENTARY ─────────────────────────────────────────────────────

  useEffect(() => {
    if (status !== "idle") return;
    const t = setInterval(() => {
      setCommentary(IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)]);
    }, 3500);
    return () => clearInterval(t);
  }, [status]);

  // ── SAVE MATCH ──────────────────────────────────────────────────────────

  const saveMatch = useCallback(async (
    finalBoard: Cell[], result: string, pattern: string,
    moves: number, lastCommentary: string
  ) => {
    try {
      await fetch("/api/crud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "saveMatch",
          payload: {
            player_id:      playerId,
            player_name:    playerName,
            result,
            board_final:    finalBoard.map((c) => c ?? "_").join(""),
            ai_commentary:  lastCommentary,
            player_pattern: pattern,
            move_count:     moves,
            rematch_streak: rematchStreak,
          },
        }),
      });
      loadLeaderboard();
    } catch {}
  }, [playerId, playerName, rematchStreak, loadLeaderboard]);

  // ── AI TURN ─────────────────────────────────────────────────────────────

  const runAI = useCallback(async (currentBoard: Cell[], currentMoveNum: number) => {
    setStatus("ai_thinking");
    try {
      const res = await fetch("/api/ai/core", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          board:          currentBoard,
          player_symbol:  playerSymbol,
          ai_symbol:      aiSymbol,
          move_number:    currentMoveNum,
          profile: {
            player_id:   playerId,
            player_name: playerName,
            history:     historyCache,
          },
        }),
      });
      const data = await res.json();
      if (typeof data.move !== "number") throw new Error("bad move");

      const newBoard     = [...currentBoard] as Cell[];
      newBoard[data.move] = aiSymbol;
      const newMoveNum   = currentMoveNum + 1;
      const newCommentary = data.commentary ?? "...";

      setBoard(newBoard);
      setMoveNumber(newMoveNum);
      setCommentary(newCommentary);
      setEngine(data.engine ?? null);

      const { winner, line } = getWinner(newBoard);
      if (winner === aiSymbol) {
        setWinLine(line); setStatus("lose"); setLosses((p) => p + 1);
        setResultMessage("XO menang. Lagi?"); setShowResult(true);
        saveMatch(newBoard, "lose", data.engine?.player_pattern ?? "unknown", newMoveNum, newCommentary);
      } else if (isFull(newBoard)) {
        setStatus("draw"); setDraws((p) => p + 1);
        setResultMessage("Seri. Penasaran?"); setShowResult(true);
        saveMatch(newBoard, "draw", data.engine?.player_pattern ?? "unknown", newMoveNum, newCommentary);
      } else {
        setStatus("playing"); setIsPlayerTurn(true);
      }
    } catch {
      setStatus("playing"); setIsPlayerTurn(true);
    }
  }, [playerId, playerName, playerSymbol, aiSymbol, historyCache, saveMatch]);

  // ── PLAYER MOVE ─────────────────────────────────────────────────────────

  const handleCellClick = useCallback((i: number) => {
    if (!isPlayerTurn || board[i] || status !== "playing") return;

    const newBoard   = [...board] as Cell[];
    newBoard[i]      = playerSymbol;
    const newMoveNum = moveNumber + 1;
    setBoard(newBoard); setMoveNumber(newMoveNum); setIsPlayerTurn(false);

    const { winner, line } = getWinner(newBoard);
    if (winner === playerSymbol) {
      setWinLine(line); setStatus("win"); setWins((p) => p + 1);
      setResultMessage("Kamu menang. Tapi jangan senang dulu."); setShowResult(true);
      saveMatch(newBoard, "win", "unknown", newMoveNum, commentary);
      return;
    }
    if (isFull(newBoard)) {
      setStatus("draw"); setDraws((p) => p + 1);
      setResultMessage("Seri. Coba lagi."); setShowResult(true);
      saveMatch(newBoard, "draw", "unknown", newMoveNum, commentary);
      return;
    }
    setTimeout(() => runAI(newBoard, newMoveNum), 500);
  }, [isPlayerTurn, board, status, moveNumber, playerSymbol, commentary, runAI, saveMatch]);

  // ── START / REMATCH ─────────────────────────────────────────────────────

  const startGame = () => {
    setBoard(Array(9).fill(null)); setStatus("playing");
    setIsPlayerTurn(true); setWinLine(null);
    setMoveNumber(0); setShowResult(false);
    setCommentary("Permainan dimulai. Aku sudah siap.");
  };

  const handleRematch = () => {
    setRematchStreak((p) => p + 1);
    if (playerId) loadHistory(playerId);
    startGame();
  };

  const handleLogout = async () => {
    await signOut(auth).catch(() => {});
    sessionStorage.removeItem("guest_name");
    Cookies.remove("rival_session");
    Cookies.remove("guest_session");
    router.push("/");
  };

  // ── DERIVED ─────────────────────────────────────────────────────────────

  const stageColor = engine ? (STAGE_COLOR[engine.awakening_stage] ?? "#4A5568") : "#4A5568";

  const statusLabel =
    status === "idle"                    ? "Tekan START"    :
    status === "playing" && isPlayerTurn ? "Giliranmu"      :
    status === "ai_thinking"             ? "XO berpikir..." :
    status === "win"                     ? "Kamu menang"    :
    status === "lose"                    ? "XO menang"      : "Seri";

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <main className="min-h-screen bg-[#0A0A0F] flex flex-col items-center px-4 py-6 overflow-x-hidden relative font-mono">

      {/* Ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[200px] bg-[#00D4FF] opacity-[0.03] blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[300px] h-[150px] bg-[#FF4D6D] opacity-[0.04] blur-[100px] rounded-full pointer-events-none" />

      {/* Scan line */}
      <motion.div
        className="fixed left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#00D4FF] to-transparent opacity-10 pointer-events-none z-0"
        animate={{ top: ["0%", "100%", "0%"] }}
        transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
      />

      <div className="relative z-10 w-full max-w-sm flex flex-col gap-6">

        {/* ── TOP BAR ── */}
        <motion.div
          className="flex items-center justify-between"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex flex-col">
            <span className="text-[#E8EAF0] text-xs font-bold tracking-widest uppercase">{playerName || "—"}</span>
            <span className="text-[#00D4FF] text-xs tracking-wide">{wins}W · {losses}L · {draws}D</span>
          </div>
          <div className="flex items-center gap-1 text-xl font-black tracking-tighter select-none">
            <span className="text-[#E8EAF0]">RIVAL</span>
            <span className="text-[#FF4D6D] drop-shadow-[0_0_10px_#FF4D6D]">XO</span>
          </div>
          <button
            onClick={handleLogout}
            className="text-[#4A5568] text-xs tracking-widest uppercase hover:text-[#FF4D6D] transition-colors duration-200"
          >
            EXIT
          </button>
        </motion.div>

        {/* ── AI COMMENTARY ── */}
        <motion.div
          className="w-full bg-[#0D1117] border border-[#FFFFFF08] rounded-2xl px-5 py-4 relative overflow-hidden"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <motion.div
            className="absolute top-0 left-0 right-0 h-px"
            style={{ backgroundColor: stageColor }}
            animate={{ opacity: [0.4, 0.9, 0.4] }}
            transition={{ duration: 2.5, repeat: Infinity }}
          />
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-[#FF4D6D12] border border-[#FF4D6D30] flex items-center justify-center">
              <span className="text-[#FF4D6D] text-xs font-black">XO</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.p
                key={commentary}
                className="text-[#E8EAF0] text-sm leading-relaxed pt-1 flex-1"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
              >
                {status === "ai_thinking" ? (
                  <span className="flex items-center gap-1.5 pt-1">
                    {[0, 0.2, 0.4].map((d, i) => (
                      <motion.span key={i}
                        className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF4D6D]"
                        animate={{ scale: [1, 1.6, 1] }}
                        transition={{ duration: 0.7, repeat: Infinity, delay: d }}
                      />
                    ))}
                  </span>
                ) : commentary}
              </motion.p>
            </AnimatePresence>
          </div>
          {engine && (
            <motion.div
              className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-[#FFFFFF06]"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            >
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFFFFF05] border border-[#FFFFFF08]" style={{ color: stageColor }}>
                {engine.awakening_stage}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFFFFF05] border border-[#FFFFFF08] text-[#4A5568]">
                {engine.attack_mode.replace(/_/g, " ")}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFFFFF05] border border-[#FFFFFF08] text-[#FFB347]">
                TILT {(engine.tilt_risk * 100).toFixed(0)}%
              </span>
            </motion.div>
          )}
        </motion.div>

        {/* ── TURN INDICATOR ── */}
        <div className="flex items-center justify-center gap-2">
          <motion.div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: isPlayerTurn && status === "playing" ? "#00D4FF" : "#FF4D6D" }}
            animate={{ scale: status === "ai_thinking" ? [1, 1.5, 1] : 1 }}
            transition={{ duration: 0.7, repeat: status === "ai_thinking" ? Infinity : 0 }}
          />
          <span className="text-xs text-[#4A5568] tracking-widest uppercase">{statusLabel}</span>
        </div>

        {/* ── BOARD ── */}
        <motion.div
          className="relative self-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <div className="absolute inset-0 bg-[#00D4FF06] rounded-2xl blur-xl" />
          <div className="relative bg-[#0D1117] border border-[#FFFFFF08] rounded-2xl p-4">
            <div className="grid grid-cols-3 gap-2.5 w-64 md:w-72">
              {board.map((cell, i) => {
                const isWin    = winLine?.includes(i);
                const canClick = status === "playing" && isPlayerTurn && !cell;
                return (
                  <motion.button
                    key={i}
                    onClick={() => handleCellClick(i)}
                    disabled={!canClick}
                    className="relative aspect-square rounded-xl border flex items-center justify-center overflow-hidden"
                    style={{
                      borderColor:     isWin ? (cell === playerSymbol ? "#00D4FF" : "#FF4D6D") : "#FFFFFF0A",
                      backgroundColor: isWin ? (cell === playerSymbol ? "#00D4FF12" : "#FF4D6D12") : "#FFFFFF04",
                    }}
                    whileHover={canClick ? { borderColor: "#00D4FF30", backgroundColor: "#00D4FF08", scale: 1.04 } : {}}
                    whileTap={canClick ? { scale: 0.94 } : {}}
                    transition={{ duration: 0.12 }}
                  >
                    {isWin && (
                      <motion.div
                        className="absolute inset-0 rounded-xl"
                        style={{ backgroundColor: cell === playerSymbol ? "#00D4FF" : "#FF4D6D" }}
                        animate={{ opacity: [0.05, 0.18, 0.05] }}
                        transition={{ duration: 1.2, repeat: Infinity }}
                      />
                    )}
                    <AnimatePresence>
                      {cell && (
                        <motion.span
                          className="text-2xl md:text-3xl font-black select-none"
                          style={{
                            color:  cell === playerSymbol ? "#00D4FF" : "#FF4D6D",
                            filter: `drop-shadow(0 0 8px ${cell === playerSymbol ? "#00D4FF" : "#FF4D6D"})`,
                          }}
                          initial={{ scale: 0, rotate: -20, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 20 }}
                        >
                          {cell}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* ── START BUTTON ── */}
        <AnimatePresence>
          {status === "idle" && (
            <motion.button
              key="start"
              onClick={startGame}
              className="w-full py-4 rounded-xl bg-[#00D4FF] text-[#0A0A0F] font-black text-sm tracking-widest uppercase relative overflow-hidden group"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 -skew-x-12"
                animate={{ x: ["-100%", "200%"] }}
                transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 0.5 }}
              />
              START DUEL
            </motion.button>
          )}
        </AnimatePresence>

        {/* ── SYMBOLS LEGEND ── */}
        <div className="flex items-center justify-center gap-6 text-xs text-[#4A5568] tracking-widest">
          <span className="flex items-center gap-1.5">
            <span className="text-[#00D4FF] font-black">X</span>
            <span>KAMU</span>
          </span>
          <span className="h-px w-6 bg-[#FFFFFF08]" />
          <span className="flex items-center gap-1.5">
            <span className="text-[#FF4D6D] font-black">O</span>
            <span>XO</span>
          </span>
        </div>

        {/* ── LEADERBOARD ── */}
        <motion.div
          className="w-full"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[#FFB347] text-xs font-black tracking-widest uppercase">Leaderboard</span>
              <span className="text-[#4A5568] text-xs">— rematch streak</span>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-3">
              {/* Refresh */}
              <motion.button
                onClick={loadLeaderboard}
                disabled={lbLoading}
                className="text-[#4A5568] text-xs hover:text-[#00D4FF] transition-colors duration-200 tracking-widest uppercase disabled:opacity-40"
                whileTap={{ scale: 0.9 }}
              >
                {lbLoading ? (
                  <motion.span
                    className="inline-block"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                  >↻</motion.span>
                ) : "↻"}
              </motion.button>

              {/* Separator */}
              <span className="text-[#FFFFFF08]">|</span>

              {/* Reset button */}
              <motion.button
                onClick={() => setShowConfirm(true)}
                disabled={resetting || leaderboard.length === 0}
                className="text-xs tracking-widest uppercase transition-colors duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
                style={{ color: showConfirm ? "#FF4D6D" : "#4A5568" }}
                whileHover={leaderboard.length > 0 ? { color: "#FF4D6D" } : {}}
                whileTap={{ scale: 0.9 }}
              >
                {resetting ? (
                  <motion.span
                    className="inline-block text-[#FF4D6D]"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                  >↻</motion.span>
                ) : "RESET"}
              </motion.button>
            </div>
          </div>

          {/* Confirm reset inline */}
          <AnimatePresence>
            {showConfirm && (
              <motion.div
                className="w-full bg-[#FF4D6D0A] border border-[#FF4D6D20] rounded-xl px-4 py-3 flex items-center justify-between mb-3"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3 }}
              >
                <span className="text-[#FF4D6D] text-xs tracking-wide">
                  Hapus semua data leaderboard?
                </span>
                <div className="flex items-center gap-3">
                  <motion.button
                    onClick={handleReset}
                    className="text-[#FF4D6D] text-xs font-black tracking-widest uppercase"
                    whileTap={{ scale: 0.9 }}
                  >
                    YA
                  </motion.button>
                  <motion.button
                    onClick={() => setShowConfirm(false)}
                    className="text-[#4A5568] text-xs tracking-widest uppercase hover:text-[#E8EAF0] transition-colors"
                    whileTap={{ scale: 0.9 }}
                  >
                    BATAL
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Table */}
          <div className="bg-[#0D1117] border border-[#FFFFFF08] rounded-2xl overflow-hidden">

            {/* Column headers */}
            <div className="flex items-center gap-3 px-4 py-2.5 border-b border-[#FFFFFF06]">
              <span className="w-6 text-[#4A5568] text-xs text-center">#</span>
              <span className="flex-1 text-[#4A5568] text-xs tracking-widest uppercase">Pemain</span>
              <span className="text-[#4A5568] text-xs tracking-widest uppercase w-16 text-center">Streak</span>
              <span className="text-[#4A5568] text-xs tracking-widest uppercase w-12 text-right">Hasil</span>
            </div>

            {lbLoading ? (
              <div className="flex items-center justify-center py-8">
                <motion.div
                  className="w-5 h-5 rounded-full border-2 border-[#FFB347] border-t-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                />
              </div>
            ) : leaderboard.length === 0 ? (
              <motion.div
                className="py-10 flex flex-col items-center gap-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
              >
                <span className="text-[#FFFFFF08] text-3xl font-black select-none">—</span>
                <span className="text-[#4A5568] text-xs tracking-wide">Belum ada data. Jadilah yang pertama.</span>
              </motion.div>
            ) : (
              <AnimatePresence>
                {leaderboard.map((entry, idx) => {
                  const isMe        = entry.player_id === playerId;
                  const rankColor   = idx === 0 ? "#FFB347" : idx === 1 ? "#E8EAF0" : idx === 2 ? "#FF4D6D" : "#4A5568";
                  const resultColor = entry.result === "win" ? "#00D4FF" : entry.result === "lose" ? "#FF4D6D" : "#FFB347";

                  return (
                    <motion.div
                      key={`${entry.player_id}-${idx}`}
                      className="flex items-center gap-3 px-4 py-3 border-b border-[#FFFFFF04] last:border-0 relative overflow-hidden"
                      style={{ backgroundColor: isMe ? "#00D4FF06" : "transparent" }}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 16 }}
                      transition={{ duration: 0.35, delay: idx * 0.05 }}
                    >
                      {isMe && (
                        <motion.div
                          className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#00D4FF]"
                          animate={{ opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 1.8, repeat: Infinity }}
                        />
                      )}
                      <span className="w-6 text-center text-xs font-black" style={{ color: rankColor }}>
                        {idx + 1}
                      </span>
                      <div className="flex-1 flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-semibold truncate" style={{ color: isMe ? "#E8EAF0" : "#4A5568" }}>
                          {entry.player_name}
                        </span>
                        {isMe && <span className="text-[#00D4FF] text-xs flex-shrink-0">← kamu</span>}
                      </div>
                      <div className="w-16 flex items-center justify-center gap-1">
                        <span className="text-[#FFB347] text-sm font-black">{entry.rematch_streak}</span>
                        <span className="text-[#4A5568] text-xs">×</span>
                      </div>
                      <span className="w-12 text-right text-xs font-bold uppercase tracking-wide" style={{ color: resultColor }}>
                        {entry.result}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>

          <p className="text-[#4A5568] text-xs text-center mt-2 tracking-wide">
            Ranked by rematch streak — semakin sering kembali, semakin tinggi.
          </p>
        </motion.div>

        {/* Bottom spacer */}
        <div className="h-8" />
      </div>

      {/* ── RESULT OVERLAY ── */}
      <AnimatePresence>
        {showResult && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0F] bg-opacity-90 backdrop-blur-sm px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.div
              className="w-full max-w-sm bg-[#0D1117] border border-[#FFFFFF08] rounded-2xl p-8 flex flex-col items-center gap-5 relative overflow-hidden"
              initial={{ scale: 0.85, y: 32 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, y: 32 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
            >
              <motion.div
                className="absolute top-0 left-0 right-0 h-px"
                style={{
                  backgroundColor:
                    status === "win" ? "#00D4FF" :
                    status === "lose" ? "#FF4D6D" : "#FFB347",
                }}
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
              <motion.div
                className="text-6xl font-black"
                style={{
                  color:  status === "win" ? "#00D4FF" : status === "lose" ? "#FF4D6D" : "#FFB347",
                  filter: `drop-shadow(0 0 24px ${status === "win" ? "#00D4FF" : status === "lose" ? "#FF4D6D" : "#FFB347"})`,
                }}
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.1 }}
              >
                {status === "win" ? "X" : status === "lose" ? "O" : "—"}
              </motion.div>
              <div className="text-center space-y-1">
                <p className="text-[#E8EAF0] text-base font-bold tracking-wide">{resultMessage}</p>
                {rematchStreak > 0 && (
                  <p className="text-[#FFB347] text-xs tracking-widest">STREAK {rematchStreak}×</p>
                )}
              </div>
              <p className="text-[#4A5568] text-sm text-center italic border-t border-[#FFFFFF08] pt-4 w-full leading-relaxed">
                "{commentary}"
              </p>
              <div className="flex gap-8 text-center">
                <div>
                  <p className="text-[#00D4FF] text-xl font-black">{wins}</p>
                  <p className="text-[#4A5568] text-xs uppercase tracking-wider">Menang</p>
                </div>
                <div>
                  <p className="text-[#FF4D6D] text-xl font-black">{losses}</p>
                  <p className="text-[#4A5568] text-xs uppercase tracking-wider">Kalah</p>
                </div>
                <div>
                  <p className="text-[#FFB347] text-xl font-black">{draws}</p>
                  <p className="text-[#4A5568] text-xs uppercase tracking-wider">Seri</p>
                </div>
              </div>
              <div className="flex gap-3 w-full">
                <motion.button
                  onClick={handleRematch}
                  className="flex-1 py-3.5 rounded-xl bg-[#FF4D6D] text-[#0A0A0F] font-black text-xs tracking-widest uppercase relative overflow-hidden group"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <motion.div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-10 transition-opacity duration-200" />
                  REMATCH
                </motion.button>
                <motion.button
                  onClick={() => router.push("/")}
                  className="flex-1 py-3.5 rounded-xl bg-[#FFFFFF05] border border-[#FFFFFF08] text-[#4A5568] font-bold text-xs tracking-widest uppercase"
                  whileHover={{ borderColor: "#FFFFFF15" }}
                  whileTap={{ scale: 0.97 }}
                >
                  KELUAR
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}