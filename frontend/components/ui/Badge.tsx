"use client";

import { HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "success" | "warning" | "danger" | "info" | "neutral";
  size?: "xs" | "sm" | "md" | "lg";
  dot?: boolean;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", size = "md", dot = false, children, ...props }, ref) => {
    const variants = {
      default: "bg-primary/20 text-primary-light border border-primary/30",
      primary: "bg-primary/20 text-primary-light border border-primary/30",
      success: "bg-success/20 text-success-light border border-success/30",
      warning: "bg-warning/20 text-warning-light border border-warning/30",
      danger: "bg-danger/20 text-danger-light border border-danger/30",
      info: "bg-primary/20 text-primary-light border border-primary/30",
      neutral: "bg-background-elevated text-text-secondary border border-border",
    };

    const sizes = {
      xs: "px-1.5 py-0 text-caption gap-0.5",
      sm: "px-2 py-0.5 text-caption gap-1",
      md: "px-2.5 py-1 text-body-sm gap-1.5",
      lg: "px-3 py-1.5 text-body-md gap-2",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center font-medium rounded-full",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className={cn(
              "rounded-full",
              variant === "success" && "bg-success",
              variant === "warning" && "bg-warning",
              variant === "danger" && "bg-danger",
              variant === "info" && "bg-primary",
              variant === "default" && "bg-primary",
              variant === "neutral" && "bg-text-muted",
              size === "xs" && "w-1 h-1",
              size === "sm" && "w-1.5 h-1.5",
              size === "md" && "w-2 h-2",
              size === "lg" && "w-2.5 h-2.5"
            )}
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";



