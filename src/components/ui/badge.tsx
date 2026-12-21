import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#1C4571] text-white hover:bg-[#2A5A8E]",
        secondary:
          "border-foreground/[0.09] bg-white/78 text-secondary-foreground hover:bg-white dark:border-white/10 dark:bg-white/[0.07]",
        destructive:
          "border-[#E5484D]/30 bg-[#E5484D]/12 text-[#B4232A] dark:text-[#FF9EA1]",
        outline:
          "border-foreground/[0.09] bg-white/50 text-foreground/80 dark:border-white/10 dark:bg-white/[0.04]",
        success:
          "border-[#3DDC97]/30 bg-[#3DDC97]/14 text-[#1E6B45] dark:text-[#6BE9B1]",
        warning:
          "border-[#F5A623]/30 bg-[#F5A623]/16 text-[#8A5300] dark:text-[#FFC46B]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
