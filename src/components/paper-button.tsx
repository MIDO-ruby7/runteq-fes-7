import Link from "next/link";
import type { ComponentProps } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tones = {
  red: "bg-[#b11b3d] text-white hover:bg-[#961832]",
  green: "bg-[#168a45] text-white hover:bg-[#12753b]",
  cream: "bg-white text-[#222222] hover:bg-[#f6f6f6]",
  yellow: "bg-[#ffd23f] text-[#222222] hover:bg-[#f0c22a]",
  sky: "bg-transparent text-[#222222] hover:bg-[#f6f6f6]",
} as const;

export type PaperTone = keyof typeof tones;

const shape = "h-12 rounded-sm border-0 px-6 text-sm font-medium tracking-wide shadow-none";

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
