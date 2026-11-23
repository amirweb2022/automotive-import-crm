"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ComponentProps } from "react";
export function MotionContent(props: ComponentProps<typeof motion.main>) {
  const reduceMotion = useReducedMotion();
  return <motion.main initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18 }} {...props}/>;
}
