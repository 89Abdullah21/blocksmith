import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-transparent text-sm font-semibold tracking-[-0.01em] transition-[transform,box-shadow,background-color,border-color,color,filter] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Navy primary with a light sweep.
        default:
          "btn-shine border-[#2E5F93] bg-gradient-to-b from-[#2A5A8E] to-[#183C64] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_28px_-14px_rgba(28,69,113,0.9)] hover:brightness-110",
        // White pill for dark surfaces.
        white:
          "bg-white text-[#0D0E11] shadow-[0_0_0_6px_rgba(255,255,255,0.06),0_14px_40px_-12px_rgba(140,160,255,0.55)] hover:bg-white/90",
        destructive:
          "border-[#E5484D]/35 bg-[#E5484D]/12 text-[#B4232A] hover:bg-[#E5484D]/20 dark:text-[#FF8F92]",
        outline:
          "border-white/95 bg-white/78 text-foreground shadow-[inset_0_1px_0_#fff] backdrop-blur-lg hover:bg-white dark:border-white/[0.13] dark:bg-white/[0.07] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] dark:hover:bg-white/[0.12]",
        secondary:
          "border-foreground/[0.09] bg-white/78 text-foreground shadow-[inset_0_1px_0_#fff] backdrop-blur-lg hover:bg-white dark:border-white/10 dark:bg-white/[0.07] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] dark:hover:bg-white/[0.12]",
        ghost:
          "font-medium text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground dark:hover:bg-white/[0.06]",
        link: "rounded-md font-semibold text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-[18px]",
        sm: "h-8 px-3.5 text-[13px]",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
