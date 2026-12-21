import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "placeholder:text-muted-foreground/80 flex h-10 w-full rounded-[13px] border border-foreground/[0.09] bg-white/78 px-3.5 py-1 text-sm shadow-[inset_0_1px_0_0_#fff] transition-[border-color,box-shadow] file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:border-[#5B7CFF] focus-visible:shadow-[0_0_0_4px_rgba(91,124,255,0.18)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.14] dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] dark:focus-visible:shadow-[0_0_0_4px_rgba(91,124,255,0.22)]",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
