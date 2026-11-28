import Link from "next/link";
import type { ComponentProps } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tones = {
  red: "border-[#2a2118] bg-[#e23b2f] text-white hover:bg-[#cf2f24]",
  green: "border-[#2a2118] bg-[#1e3a34] text-[#f4f7f1] hover:bg-[#16302b]",
  cream: "border-[#2a2118] bg-[#fffaf2] text-[#2a2118] hover:bg-white",
  yellow: "border-[#2a2118] bg-[#f0b429] text-[#2a2118] hover:bg-[#e0a61c]",
  sky: "border-[#2a2118] bg-[#2f8ec4] text-white hover:bg-[#257eaf]",
} as const;

export type PaperTone = keyof typeof tones;

const shape =
  "h-11 rounded-xl border-2 px-4 text-base font-bold shadow-[4px_4px_0_#2a2118] hover:-translate-y-px hover:shadow-[5px_5px_0_#2a2118] active:translate-y-px active:shadow-none";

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
