import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

// DESIGN.md components: button-key (the one primary action), button, and the rail header button. Square corners only.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:text-disabled",
  {
    variants: {
      variant: {
        key: "h-14 bg-key px-6 font-display text-[1.375rem] leading-[1.15] font-bold tracking-[0.05em] text-on-key hover:bg-key-hover",
        default: "h-11 bg-sunk px-4 text-base text-ink",
        // Header buttons on the black rail (DESIGN.md Navigation). Amber focus ring on dark surfaces.
        rail: "h-11 min-w-11 border border-header-edge bg-transparent px-2.5 text-header-fg hover:bg-header-edge-soft focus-visible:outline-focus-on-dark",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

export function Button({ className, variant, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonVariants({ variant, className }))} {...props} />;
}
