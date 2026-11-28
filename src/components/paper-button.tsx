import Link from "next/link";
import type { ComponentProps } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tones = {
  red: "border-[#161616] bg-[#e1063a] text-white hover:bg-[#c10532]",
  green: "border-[#161616] bg-[#161616] text-white hover:bg-[#2a2a2a]",
  cream: "border-[#161616] bg-white text-[#161616] hover:bg-[#fff6f8]",
  yellow: "border-[#161616] bg-[#ffc83d] text-[#161616] hover:bg-[#ffb800]",
  sky: "border-[#161616] bg-[#2f9bff] text-white hover:bg-[#1a86ea]",
} as const;

export type PaperTone = keyof typeof tones;

const shape =
  "h-11 rounded-full border-2 px-5 text-base font-bold shadow-[4px_4px_0_#161616] hover:-translate-y-px hover:shadow-[5px_5px_0_#e1063a] active:translate-y-px active:shadow-none";

export function paperClass(tone: PaperTone = "red", className?: string) {
  return cn(buttonVariants({ size: "lg" }), shape, tones[tone], className);
}

export function PaperButton({
  tone = "red",
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "className"> & { tone?: PaperTone; className?: string }) {
  return <Button className={paperClass(tone, className)} {...props} />;
}

export function PaperLink({
  tone = "red",
  className,
  ...props
}: ComponentProps<typeof Link> & { tone?: PaperTone }) {
  return <Link className={paperClass(tone, className)} {...props} />;
}
