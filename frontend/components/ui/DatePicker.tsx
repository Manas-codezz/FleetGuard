"use client";

import { useState, useRef, useEffect } from "react";
import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Calendar, X } from "lucide-react";

export interface DatePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  label?: string;
  error?: string;
  helperText?: string;
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  showTime?: boolean;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(
  ({ className, label, error, helperText, placeholder, value, onChange, showTime = false, id, disabled, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");
    const [isOpen, setIsOpen] = useState(false);
    const [selectedDate, setSelectedDate] = useState(value || "");
    const inputRef = useRef<HTMLInputElement | null>(null);
    const pickerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      function handleClickOutside(event: MouseEvent) {
        if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      }
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setSelectedDate(newValue);
      onChange?.(newValue);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };

    const handleFocus = () => {
      if (!disabled) setIsOpen(true);
    };

    const clearDate = (e: React.MouseEvent) => {
      e.stopPropagation();
      setSelectedDate("");
      onChange?.("");
    };

    return (
      <div className="w-full" ref={pickerRef}>
        {label && (
          <label htmlFor={inputId} className="block text-body-sm font-medium text-text-secondary mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            ref={(el) => {
              inputRef.current = el;
              if (typeof ref === "function") ref(el);
              else if (ref) ref.current = el;
            }}
            id={inputId}
            type={showTime ? "datetime-local" : "date"}
            className={cn(
              "w-full bg-background-elevated border rounded-lg text-text-primary placeholder-text-muted transition-all duration-200",
              "focus:outline-none focus:ring-1 focus:ring-primary",
              "px-4 py-2.5 pr-12",
              error
                ? "border-danger focus:border-danger focus:ring-danger"
                : "border-border hover:border-border-light focus:border-primary",
              className
            )}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
            value={selectedDate}
            onChange={handleChange}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            {...props}
          />
          {selectedDate && !disabled && (
            <button
              type="button"
              onClick={clearDate}
              className="absolute right-9 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors p-1"
              aria-label="Clear date"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none">
            <Calendar className="w-4 h-4" />
          </div>
        </div>
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-body-sm text-danger-light flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {helperText && !error && (
          <p id={`${inputId}-helper`} className="mt-1.5 text-body-sm text-text-muted">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

DatePicker.displayName = "DatePicker";
