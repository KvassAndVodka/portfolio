"use client";

import { useEffect, useRef, useState } from "react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function rightIndexedDigits(value: number): Record<number, number> {
  const chars = Array.from(value.toLocaleString());
  const out: Record<number, number> = {};
  for (let idx = 0; idx < chars.length; idx++) {
    const char = chars[idx];
    if (char >= "0" && char <= "9") {
      out[chars.length - 1 - idx] = Number(char);
    }
  }
  return out;
}

/**
 * Analog odometer display: each digit sits in a 1em-tall vertical drum (0–9) that
 * slides to the new value with a staggered mechanical settle and motion blur only on
 * drums that actually travel >= 2 digits.
 */
export default function OdometerNumber({ value }: Readonly<{ value: number }>) {
  const formatted = value.toLocaleString();
  const chars = Array.from(formatted);
  const prevValueRef = useRef(value);
  const [rollState, setRollState] = useState<{ active: boolean; prevDigits: Record<number, number> }>({
    active: false,
    prevDigits: {},
  });

  useEffect(() => {
    if (value === prevValueRef.current) return;
    const prevDigits = rightIndexedDigits(prevValueRef.current);
    prevValueRef.current = value;
    setRollState({ active: true, prevDigits });
    const timer = window.setTimeout(() => {
      setRollState((current) => (current.active ? { ...current, active: false } : current));
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <>
      <span className="sr-only">{formatted}</span>
      <span aria-hidden="true" className="inline-flex items-baseline leading-none tabular-nums">
        {chars.map((char, idx) => {
          const rightIndex = chars.length - 1 - idx;
          const isDigit = char >= "0" && char <= "9";
          if (!isDigit) {
            return <span key={`pos-${rightIndex}-${char}`}>{char}</span>;
          }

          const digit = Number(char);
          const prevDigit = rollState.prevDigits[rightIndex];
          const shouldBlur = rollState.active && prevDigit !== undefined && Math.abs(digit - prevDigit) >= 2;
          const delay = `${rightIndex * 55}ms`;
          return (
            <span
              key={`pos-${rightIndex}-d`}
              className="inline-block h-[1em] overflow-hidden align-top leading-none"
            >
              <span
                className="flex flex-col transition-transform duration-[950ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none motion-reduce:transition-none"
                style={{
                  transform: `translateY(-${digit * 10}%)`,
                  transitionDelay: delay,
                  animation: shouldBlur ? "odo-motion-blur 950ms cubic-bezier(0.16, 1, 0.3, 1)" : undefined,
                  animationDelay: shouldBlur ? delay : undefined,
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1em] leading-none">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </>
  );
}
