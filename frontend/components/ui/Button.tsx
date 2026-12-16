"use client";

import React, { ButtonHTMLAttributes, forwardRef, ReactElement } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive" | "success";
  size?: "sm" | "md" | "lg" | "xl";
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
  asChild?: boolean;
}

export interface ButtonAsChildProps extends Omit<ButtonProps, "asChild"> {
  asChild: true;
  children: ReactElement<any>;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      iconLeft,
      iconRight,
      fullWidth = false,
      disabled,
      children,
      asChild = false,
      ...props
    },
    ref
  ) => {
    const baseStyles = "inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";

    const variants = {
      primary: "bg-primary text-white hover:bg-primary-dark focus-visible:ring-primary shadow-lg shadow-primary/25",
      secondary: "bg-background-elevated text-text-primary border border-border hover:bg-background-card hover:border-border-light focus-visible:ring-border_light",
      outline: "border-2 border-primary text-primary hover:bg-primary/10 focus-visible:ring-primary",
      ghost: "bg-transparent hover:bg-background-elevated text-text-secondary hover:text-text-primary focus-visible:ring-border-light",
      destructive: "bg-danger text-white hover:bg-danger-dark focus-visible:ring-danger shadow-lg shadow-danger/25",
      success: "bg-success text-white hover:bg-success-dark focus-visible:ring-success shadow-lg shadow-success/25",
    };

    const sizes = {
      sm: "px-3 py-1.5 text-body-sm gap-1.5 rounded-lg",
      md: "px-5 py-2.5 text-body-md gap-2 rounded-xl",
      lg: "px-7 py-3.5 text-body-lg gap-2.5 rounded-xl",
      xl: "px-10 py-4.5 text-heading-sm gap-3 rounded-2xl",
    };

    const widthStyles = fullWidth ? "w-full" : "";
    const combinedClassName = cn(baseStyles, variants[variant], sizes[size], widthStyles, className);

    if (asChild && React.isValidElement(children)) {
      const child = children as ReactElement<any>;
      return React.cloneElement(child, {
        ...child.props,
        className: cn(combinedClassName, child.props.className),
        disabled: disabled || loading,
        ...props,
      }) as ReactElement<any>;
    }

    return (
      <button
        ref={ref}
        className={combinedClassName}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : (
          <>
            {iconLeft && <span className="flex-shrink-0">{iconLeft}</span>}
            {children}
            {iconRight && <span className="flex-shrink-0">{iconRight}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";



