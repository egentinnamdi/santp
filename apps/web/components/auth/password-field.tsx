"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface PasswordFieldProps {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  showStrength?: boolean;
  required?: boolean;
}

function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
} {
  if (!password) {
    return { score: 0, label: "Use at least 8 characters", color: "bg-[#e6e9f0]" };
  }
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;

  if (score <= 1) {
    return { score: 1, label: "Weak password", color: "bg-[#e03e3e]" };
  }
  if (score === 2) {
    return { score: 2, label: "Fair password", color: "bg-[#ff7a00]" };
  }
  if (score === 3) {
    return { score: 3, label: "Strong password", color: "bg-[#2e9e2e]" };
  }
  return { score: 4, label: "Very strong password", color: "bg-[#2e9e2e]" };
}

export function PasswordField({
  id,
  label = "Password",
  value,
  onChange,
  placeholder = "Enter password",
  autoComplete = "current-password",
  showStrength = false,
  required = true,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const strength = evaluatePasswordStrength(value);

  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-[13px] font-bold leading-normal text-[#111111]"
      >
        {label}
      </label>

      <div
        className={cn(
          "flex h-[52px] w-full items-center rounded-[16px] px-4 transition-colors",
          focused || value.length > 0
            ? "border-2 border-[#0a47c2] bg-white"
            : "border-2 border-transparent bg-[#f4f6fb]"
        )}
      >
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          className="h-full w-full bg-transparent text-[14px] font-semibold text-[#111111] outline-none placeholder:font-normal placeholder:text-[#5b6472]"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="ml-2 shrink-0 cursor-pointer text-[12px] font-bold text-[#0a47c2]"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      {showStrength && (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((segment) => (
              <div
                key={segment}
                className={cn(
                  "h-[5px] rounded-[3px] transition-colors",
                  segment <= strength.score ? strength.color : "bg-[#e6e9f0]"
                )}
              />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[#5b6472]">
            {strength.label}
          </p>
        </div>
      )}
    </div>
  );
}
