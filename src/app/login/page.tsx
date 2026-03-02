"use client";

import { useState } from "react";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { useRouter } from "next/navigation";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import Cookies from "js-cookie";

export default function LoginPage() {
  const router = useRouter();
  const [guestName, setGuestName] = useState("");
  const [showGuestInput, setShowGuestInput] = useState(false);
  const [loading, setLoading] = useState<"google" | "guest" | null>(null);
  const [error, setError] = useState("");

  const handleGoogle = async () => {
    setLoading("google");
    setError("");
    try {
      await signInWithPopup(auth, googleProvider);
      Cookies.set("rival_session", "1", { expires: 7 });
      router.push("/game");
    } catch {
      setError("Login gagal. Coba lagi.");
      setLoading(null);
    }
  };

  const handleGuest = () => {
    if (!showGuestInput) {
      setShowGuestInput(true);
      return;
    }
    if (!guestName.trim()) {
      setError("Masukkan namamu dulu.");
      return;
    }
    setLoading("guest");
    setError("");
    sessionStorage.setItem("guest_name", guestName.trim());
    Cookies.set("guest_session", "1", { expires: 1 });
    router.push("/game");
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.12, delayChildren: 0.1 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: "easeOut" },
    },
  };

  return (
    <main className="min-h-screen bg-[#0A0A0F] flex items-center justify-center px-6 overflow-hidden relative">

      {/* Ambient glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[200px] bg-[#00D4FF] opacity-[0.04] blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[300px] h-[150px] bg-[#FF4D6D] opacity-[0.05] blur-[80px] rounded-full pointer-events-none" />

      {/* Scan line */}
      <motion.div
        className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#00D4FF] to-transparent opacity-10 pointer-events-none"
        animate={{ top: ["0%", "100%", "0%"] }}
        transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
      />

      <motion.div
        className="relative z-10 w-full max-w-sm flex flex-col items-center gap-8"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Back */}
        <motion.button
          variants={itemVariants}
          onClick={() => router.push("/")}
          className="self-start text-xs text-[#4A5568] tracking-widest uppercase hover:text-[#00D4FF] transition-colors duration-200 flex items-center gap-2"
        >
          <span>←</span>
          <span>Kembali</span>
        </motion.button>

        {/* Header */}
        <motion.div variants={itemVariants} className="text-center space-y-3 w-full">
          <div className="flex items-center justify-center gap-1 text-4xl font-black tracking-tighter select-none">
            <span className="text-[#E8EAF0]">RIVAL</span>
            <span className="text-[#FF4D6D] drop-shadow-[0_0_16px_#FF4D6D]">XO</span>
          </div>
          <p className="text-[#4A5568] text-sm tracking-wide">
            Identifikasi dirimu sebelum duel dimulai.
          </p>
          <div className="h-px w-full bg-gradient-to-r from-transparent via-[#FFFFFF08] to-transparent" />
        </motion.div>

        {/* Panel */}
        <motion.div
          variants={itemVariants}
          className="w-full bg-[#0D1117] border border-[#FFFFFF08] rounded-2xl p-6 flex flex-col gap-5 backdrop-blur-sm relative overflow-hidden"
        >
          {/* Corner accents */}
          <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[#00D4FF08] to-transparent rounded-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-12 h-12 bg-gradient-to-tr from-[#FF4D6D08] to-transparent rounded-2xl pointer-events-none" />

          {/* Label */}
          <div className="flex items-center gap-2">
            <span className="h-px flex-1 bg-[#FFFFFF08]" />
            <span className="text-[#4A5568] text-xs tracking-[0.2em] uppercase">Pilih identitas</span>
            <span className="h-px flex-1 bg-[#FFFFFF08]" />
          </div>

          {/* Google Login */}
          <motion.button
            onClick={handleGoogle}
            disabled={loading !== null}
            className="relative w-full py-4 px-5 rounded-xl bg-[#FFFFFF05] border border-[#FFFFFF0A] flex items-center justify-center gap-3 group overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed"
            whileHover={!loading ? { borderColor: "#00D4FF30", backgroundColor: "#00D4FF08" } : {}}
            whileTap={!loading ? { scale: 0.98 } : {}}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-[#00D4FF] to-transparent opacity-0 group-hover:opacity-5"
              animate={loading === "google" ? { x: ["-100%", "200%"] } : {}}
              transition={{ duration: 1, repeat: Infinity }}
            />

            {loading === "google" ? (
              <motion.div
                className="w-5 h-5 rounded-full border-2 border-[#00D4FF] border-t-transparent"
                animate={{ rotate: 360 }}
                transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
              />
            ) : (
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}

            <span className="text-[#E8EAF0] text-sm font-semibold tracking-wide group-hover:text-[#00D4FF] transition-colors duration-200">
              {loading === "google" ? "Menghubungkan..." : "Masuk dengan Google"}
            </span>
          </motion.button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-[#FFFFFF08]" />
            <span className="text-[#4A5568] text-xs">atau</span>
            <span className="h-px flex-1 bg-[#FFFFFF08]" />
          </div>

          {/* Guest Login */}
          <div className="flex flex-col gap-3">
            <AnimatePresence>
              {showGuestInput && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="overflow-hidden"
                >
                  <div className="relative">
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => { setGuestName(e.target.value); setError(""); }}
                      onKeyDown={(e) => e.key === "Enter" && handleGuest()}
                      placeholder="Nama rivalmu..."
                      maxLength={20}
                      autoFocus
                      className="w-full bg-[#FFFFFF05] border border-[#FFFFFF0A] focus:border-[#FF4D6D40] rounded-xl px-4 py-3.5 text-[#E8EAF0] text-sm placeholder-[#4A5568] outline-none transition-all duration-200 tracking-wide"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#4A5568]">
                      {guestName.length}/20
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              onClick={handleGuest}
              disabled={loading !== null}
              className="relative w-full py-4 px-5 rounded-xl bg-[#FFFFFF03] border border-[#FFFFFF08] flex items-center justify-center gap-3 group overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed"
              whileHover={!loading ? { borderColor: "#FF4D6D30", backgroundColor: "#FF4D6D05" } : {}}
              whileTap={!loading ? { scale: 0.98 } : {}}
              transition={{ duration: 0.2 }}
            >
              {loading === "guest" ? (
                <motion.div
                  className="w-5 h-5 rounded-full border-2 border-[#FF4D6D] border-t-transparent"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                />
              ) : (
                <span className="text-[#FF4D6D] text-base">◈</span>
              )}
              <span className="text-[#4A5568] text-sm font-semibold tracking-wide group-hover:text-[#FF4D6D] transition-colors duration-200">
                {loading === "guest"
                  ? "Memasuki arena..."
                  : showGuestInput
                  ? "Konfirmasi & Masuk"
                  : "Lanjut sebagai Tamu"}
              </span>
            </motion.button>
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3 }}
                className="text-[#FF4D6D] text-xs text-center tracking-wide"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Footer */}
        <motion.p
          variants={itemVariants}
          className="text-[#4A5568] text-xs text-center tracking-widest uppercase"
        >
          XO mengamati sejak langkah pertama.
        </motion.p>

      </motion.div>
    </main>
  );
}