import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy } from "lucide-react";
import type { PRResult } from "@/hooks/usePRCheck";
import { formatPRTime, formatPRWeight } from "@/lib/pr-constants";

interface Props {
  prResult: PRResult | null;
  onDismiss: () => void;
}

function formatValue(pr: PRResult): { oldStr: string; newStr: string } {
  if (pr.prType === "time") {
    return {
      oldStr: pr.oldValue ? formatPRTime(pr.oldValue) : "—",
      newStr: formatPRTime(pr.newValue),
    };
  }
  const fmt = pr.prType === "volume" ? (v: number) => `${v.toFixed(0)} kg` : (v: number) => formatPRWeight(v);
  return {
    oldStr: pr.oldValue ? fmt(pr.oldValue) : "—",
    newStr: fmt(pr.newValue),
  };
}

const PARTICLE_COUNT = 20;

const PRCelebration = ({ prResult, onDismiss }: Props) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (prResult) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(onDismiss, 400);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [prResult, onDismiss]);

  if (!prResult) return null;

  const { oldStr, newStr } = formatValue(prResult);
  const prLabel =
    prResult.prType === "1rm"
      ? "1 Rep Max"
      : prResult.prType === "3rm"
      ? "3 Rep Max"
      : prResult.prType === "volume"
      ? "Volume"
      : "Time";

  const categoryEmoji =
    prResult.category === "swim" ? "🏊" :
    prResult.category === "bike" ? "🚴" :
    prResult.category === "run" ? "🏃" : "🏋️";

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm"
          onClick={() => {
            setVisible(false);
            setTimeout(onDismiss, 400);
          }}
        >
          {/* Confetti particles */}
          {Array.from({ length: PARTICLE_COUNT }).map((_, i) => {
            const x = Math.random() * 100;
            const delay = Math.random() * 0.5;
            const size = 4 + Math.random() * 8;
            const colors = [
              "hsl(var(--primary))",
              "hsl(48, 96%, 53%)",
              "hsl(142, 71%, 45%)",
              "hsl(280, 65%, 60%)",
              "hsl(199, 89%, 48%)",
            ];
            const color = colors[i % colors.length];
            return (
              <motion.div
                key={i}
                initial={{ y: -20, x: `${x}vw`, opacity: 1, scale: 1 }}
                animate={{
                  y: "100vh",
                  rotate: Math.random() * 720 - 360,
                  opacity: 0,
                }}
                transition={{
                  duration: 2 + Math.random() * 2,
                  delay,
                  ease: "easeIn",
                }}
                className="absolute top-0 rounded-sm"
                style={{
                  width: size,
                  height: size,
                  backgroundColor: color,
                  left: 0,
                }}
              />
            );
          })}

          {/* Trophy card */}
          <motion.div
            initial={{ scale: 0.5, y: 40 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 20, opacity: 0 }}
            transition={{ type: "spring", damping: 15, stiffness: 200 }}
            className="relative bg-card border border-primary/30 rounded-2xl p-8 text-center max-w-sm mx-4 shadow-2xl"
          >
            <motion.div
              animate={{ rotate: [0, -10, 10, -5, 5, 0], scale: [1, 1.1, 1] }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              <Trophy className="h-16 w-16 text-yellow-400 mx-auto mb-4" />
            </motion.div>

            <p className="text-3xl font-bold text-foreground mb-1">New PR! 🎉</p>
            <p className="text-lg text-muted-foreground mb-4">
              {categoryEmoji} {prResult.eventName} — {prLabel}
            </p>

            <div className="flex items-center justify-center gap-3 text-lg">
              {prResult.oldValue !== null && (
                <>
                  <span className="text-muted-foreground line-through">{oldStr}</span>
                  <span className="text-muted-foreground">→</span>
                </>
              )}
              <span className="text-primary font-bold text-2xl">{newStr}</span>
            </div>

            <p className="text-xs text-muted-foreground mt-4">Tap to dismiss</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PRCelebration;
