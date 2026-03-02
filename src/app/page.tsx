"use client";

import { useEffect, useState } from "react";
import { motion, useAnimation, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

const AI_STATUSES = [
  "XO sedang mengamati polamu...",
  "XO mengingat opening terakhirmu.",
  "XO siap membalas dendam.",
  "XO mendeteksi pola defensifmu.",
  "XO tidak pernah lupa.",
  "XO menganalisis strategi barumu.",
  "XO sudah tahu langkah berikutmu.",
];

const BOARD_PREVIEW = ["X", "", "O", "", "X", "", "O", "", ""];

export default function HomePage() {
  const router = useRouter();
  const [statusIndex, setStatusIndex] = useState(0);
  const [hoveredCell, setHoveredCell] = useState<number | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % AI_STATUSES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleQuit = () => {
    window.close();
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15, delayChildren: 0.2 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 32 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] },
    },
  };

  const floatVariants = {
    animate: {
      y: [-6, 6, -6],
      transition: { duration: 5, repeat: Infinity, ease: "easeInOut" },
    },
  };

  return (
    <main className="min-h-screen bg-[#0A0A0F] flex flex-col items-center justify-center px-6 py-16 overflow-hidden relative font-mono">

      {/* Background noise layer */}
      <div className="absolute inset-0 opacity-[0.03] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48ZmlsdGVyIGlkPSJhIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iLjc1IiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIzMDAiIGZpbHRlcj0idXJsKCNhKSIgb3BhY2l0eT0iMSIvPjwvc3ZnPg==')] pointer-events-none" />

      {/* Radial glow top */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full bg-[#00D4FF] opacity-[0.04] blur-[120px] pointer-events-none" />

      {/* Radial glow bottom */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[400px] h-[200px] rounded-full bg-[#FF4D6D] opacity-[0.05] blur-[100px] pointer-events-none" />

      {/* Horizontal scan line */}
      <motion.div
        className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#00D4FF] to-transparent opacity-20 pointer-events-none"
        animate={{ top: ["10%", "90%", "10%"] }}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
      />

      <motion.div
        className="relative z-10 flex flex-col items-center gap-10 max-w-lg w-full"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Logo / Brand */}
        <motion.div variants={itemVariants} className="flex flex-col items-center gap-2">
          <motion.div
            className="flex items-center gap-1 text-5xl md:text-7xl font-black tracking-tighter select-none"
            variants={floatVariants}
            animate="animate"
          >
            <span className="text-[#E8EAF0]">RIVAL</span>
            <span className="text-[#00D4FF] drop-shadow-[0_0_20px_#00D4FF]"> </span>
            <span className="text-[#FF4D6D] drop-shadow-[0_0_20px_#FF4D6D]">XO</span>
          </motion.div>
          <div className="h-px w-24 bg-gradient-to-r from-[#00D4FF] to-[#FF4D6D] opacity-60" />
        </motion.div>

        {/* Headline */}
        <motion.div variants={itemVariants} className="text-center space-y-3 px-2">
          <h1 className="text-2xl md:text-3xl font-bold text-[#E8EAF0] leading-tight tracking-tight">
            Ini bukan{" "}
            <span className="text-[#4A5568] line-through">tic tac toe.</span>
            <br />
            <span className="text-[#00D4FF] drop-shadow-[0_0_12px_#00D4FF40]">
              Ini duel personal.
            </span>
          </h1>
          <p className="text-sm md:text-base text-[#4A5568] leading-relaxed max-w-sm mx-auto">
            Tiap rematch bukan reset.{" "}
            <span className="text-[#E8EAF0] opacity-70">
              AI menyimpan opening favoritmu, pola agresifmu, waktu responmu.
            </span>{" "}
            Dia belajar. Dia bereaksi. Dia tidak pernah lupa.
          </p>
        </motion.div>

        {/* Board Preview */}
        <motion.div variants={itemVariants}>
          <motion.div
            className="relative p-1"
            whileHover={{ scale: 1.03 }}
            transition={{ duration: 0.3 }}
          >
            {/* Outer glow frame */}
            <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#00D4FF20] to-[#FF4D6D10] blur-md" />

            {/* Glass panel */}
            <div className="relative bg-[#0D1117] border border-[#FFFFFF08] rounded-xl p-5 backdrop-blur-sm">
              <div className="grid grid-cols-3 gap-2 w-48 md:w-56">
                {BOARD_PREVIEW.map((cell, i) => (
                  <motion.div
                    key={i}
                    className="relative aspect-square rounded-lg border border-[#FFFFFF08] bg-[#FFFFFF05] flex items-center justify-center cursor-pointer overflow-hidden"
                    onHoverStart={() => setHoveredCell(i)}
                    onHoverEnd={() => setHoveredCell(null)}
                    whileHover={{ borderColor: "#00D4FF40", backgroundColor: "#00D4FF08" }}
                    transition={{ duration: 0.2 }}
                  >
                    {/* Hover glow */}
                    <AnimatePresence>
                      {hoveredCell === i && !cell && (
                        <motion.div
                          className="absolute inset-0 bg-[#00D4FF] opacity-5 rounded-lg"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 0.05 }}
                          exit={{ opacity: 0 }}
                        />
                      )}
                    </AnimatePresence>

                    {cell && (
                      <motion.span
                        className={`text-xl md:text-2xl font-black ${
                          cell === "X"
                            ? "text-[#00D4FF] drop-shadow-[0_0_8px_#00D4FF]"
                            : "text-[#FF4D6D] drop-shadow-[0_0_8px_#FF4D6D]"
                        }`}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: i * 0.1, duration: 0.4, type: "spring" }}
                      >
                        {cell}
                      </motion.span>
                    )}
                  </motion.div>
                ))}
              </div>

              {/* Winning line overlay */}
              <motion.div
                className="absolute top-1/2 left-6 right-6 h-px bg-gradient-to-r from-transparent via-[#FFB347] to-transparent"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.6 }}
                transition={{ delay: 1.5, duration: 0.8, ease: "easeOut" }}
              />
            </div>
          </motion.div>
        </motion.div>

        {/* AI Status */}
        <motion.div
          variants={itemVariants}
          className="flex items-center gap-3 bg-[#FFFFFF08] border border-[#FFFFFF08] rounded-full px-5 py-2.5 backdrop-blur-sm"
        >
          {/* Pulse dot */}
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF4D6D] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF4D6D]" />
          </span>

          <AnimatePresence mode="wait">
            <motion.span
              key={statusIndex}
              className="text-xs md:text-sm text-[#4A5568] tracking-wide"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.4 }}
            >
              <span className="text-[#FF4D6D] font-semibold">
                {AI_STATUSES[statusIndex].split(" ")[0]}{" "}
              </span>
              {AI_STATUSES[statusIndex].split(" ").slice(1).join(" ")}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        {/* CTA Buttons */}
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 w-full max-w-xs">
          {/* Play Button */}
          <motion.button
            onClick={() => router.push("/login")}
            className="relative flex-1 py-4 px-8 rounded-xl font-bold text-base tracking-widest uppercase text-[#0A0A0F] bg-[#00D4FF] overflow-hidden group"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            {/* Glow layer */}
            <motion.div
              className="absolute inset-0 bg-[#00D4FF] opacity-0 group-hover:opacity-30 blur-xl transition-opacity duration-300"
            />
            {/* Shimmer sweep */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 -skew-x-12"
              animate={{ x: ["-100%", "200%"] }}
              transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 1 }}
            />
            <span className="relative z-10 drop-shadow-[0_0_8px_#00D4FF]">PLAY</span>
          </motion.button>

          {/* Quit Button */}
          <motion.button
            onClick={handleQuit}
            className="relative flex-1 py-4 px-8 rounded-xl font-bold text-base tracking-widest uppercase text-[#4A5568] bg-[#0D1117] border border-[#FFFFFF08] overflow-hidden group"
            whileHover={{ scale: 1.02, borderColor: "#FF4D6D30" }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="absolute inset-0 bg-[#FF4D6D] opacity-0 group-hover:opacity-5 transition-opacity duration-300"
            />
            <span className="relative z-10 group-hover:text-[#FF4D6D40] transition-colors duration-300">
              QUIT
            </span>
          </motion.button>
        </motion.div>

        {/* Footer badge */}
        <motion.div
          variants={itemVariants}
          className="flex items-center gap-2 text-[#4A5568] text-xs tracking-widest uppercase"
        >
          <span className="h-px w-8 bg-[#4A5568] opacity-40" />
          <span>AI learns every match</span>
          <span className="h-px w-8 bg-[#4A5568] opacity-40" />
        </motion.div>
      </motion.div>
    </main>
  );
}