import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full text-[13px] font-semibold tracking-[0.01em] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-soft hover:bg-primary-700 hover:shadow-lift",
        secondary: "bg-forest text-white hover:bg-forest-700",
        clay: "bg-primary text-white hover:bg-primary-700",
        outline: "border border-border bg-transparent text-forest hover:border-primary hover:bg-primary/5 hover:text-primary",
        ghost: "text-forest hover:bg-primary/5 hover:text-primary",
        soft: "bg-primary/8 text-primary hover:bg-primary/12",
        danger: "bg-error text-white hover:bg-error/90",
        gold: "bg-accent text-forest hover:bg-accent-600",
        link: "rounded-none px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4 text-[12px]",
        md: "h-11 px-6",
        lg: "h-12 px-8 text-[14px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = "Button";

export { buttonVariants };
