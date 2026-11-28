"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { formatMoneyInput } from "@/lib/finance";

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "inputMode" | "onChange" | "type" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
};

export function MoneyInput({ value, onValueChange, ...inputProps }: MoneyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cursorPosition = useRef<number | null>(null);

  useLayoutEffect(() => {
    const position = cursorPosition.current;
    if (position === null || !inputRef.current) return;

    inputRef.current.setSelectionRange(position, position);
    cursorPosition.current = null;
  }, [value]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const caret = input.selectionStart ?? input.value.length;
    const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, "").length;
    const formatted = formatMoneyInput(input.value);
    let position = 0;
    let digitsSeen = 0;

    while (position < formatted.length && digitsSeen < digitsBeforeCaret) {
      if (/\d/.test(formatted[position])) digitsSeen += 1;
      position += 1;
    }

    cursorPosition.current = position;
    onValueChange(formatted);
  }

  return (
    <input
      {...inputProps}
      inputMode="numeric"
      ref={inputRef}
      type="text"
      value={value}
      onChange={handleChange}
    />
  );
}
