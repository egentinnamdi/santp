"use client";

import { motion, MotionConfig, type Transition } from "motion/react";

export const STANDARD_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 22,
};

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.36, ease: STANDARD_EASE }}
    >
      {children}
    </MotionConfig>
  );
}

interface FadeUpProps {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function FadeUp({
  children,
  delay = 0,
  y = 14,
  className,
}: FadeUpProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay, ease: STANDARD_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ScalePopProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function ScalePop({ children, delay = 0, className }: ScalePopProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.86 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...SPRING_BOUNCY, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerListProps {
  children: React.ReactNode;
  delay?: number;
  stagger?: number;
  className?: string;
}

export function StaggerList({
  children,
  delay = 0.05,
  stagger = 0.06,
  className,
}: StaggerListProps) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delay,
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.34, ease: STANDARD_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
