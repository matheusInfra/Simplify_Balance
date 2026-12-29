"use client";

import React from "react";
import {
  formatCentsMask,
  numberToMask,
  parseCurrencyInput,
} from "@/lib/currency";

interface CurrencyInputProps {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  helperText?: string;
  disabled?: boolean;
  id?: string;
}

/**
 * Input monetário amigável em Real (R$ 0,00) com teclado numérico decimal no mobile.
 */
export function CurrencyInput({
  label,
  value,
  onChange,
  placeholder = "0,00",
  helperText,
  disabled,
  id,
}: CurrencyInputProps) {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;

  const displayValue = numberToMask(value);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const masked = formatCentsMask(e.target.value);
    onChange(parseCurrencyInput(masked));
  }

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-700"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-slate-400">
          R$
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          disabled={disabled}
          value={displayValue}
          onChange={handleChange}
          onFocus={(e) => e.currentTarget.select()}
          placeholder={placeholder}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm font-semibold text-slate-900 tabular-nums placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50 disabled:text-slate-500"
        />
      </div>
      {helperText && <p className="text-xs text-slate-500">{helperText}</p>}
    </div>
  );
}
