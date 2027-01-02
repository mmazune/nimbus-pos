import { useId } from "react";

import { en } from "@/words/en";

import { KitIcon } from "./KitIcon";
import { FOCUS_FORCED, type KitDemo } from "./states";

export type FieldProps = {
  label: string;
  value?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  /** 52 on touch, 44 on a laptop. */
  size?: "touch" | "laptop";
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "search";
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  demo?: "focus";
  /** A search field as drawn: the label read by screen readers only, a search icon inside. */
  search?: boolean;
  /** The form name (sign-in fields: "email", "password", "branchId"). */
  name?: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  /** What the field stands on: a white card (the default) or the page ground. */
  ground?: "card" | "page";
};

/** Filled field, no outline at rest, a 2 px focus ring; the label above at 14 px semi-bold. */
export function Field({ label, value, placeholder, onChange, size = "touch", inputMode = "text", hint, error, required, disabled, demo, search = false, name, type = "text", autoComplete, ground = "card" }: FieldProps & { demo?: KitDemo }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col font-kit">
      <label htmlFor={id} className={search ? "sr-only" : "mb-kit-6 block text-kit-label text-kit-text"}>
        {label}
        {required ? <span className="text-kit-muted">{` · ${en.page.required}`}</span> : null}
      </label>
      <span className="relative block">
      {search ? (
        <span className="pointer-events-none absolute inset-y-kit-0 left-kit-14 flex items-center text-kit-muted">
          <KitIcon name="search" size="inButton" />
        </span>
      ) : null}
      <input
        data-kit-part="field"
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        value={value}
        placeholder={placeholder}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={!onChange}
        inputMode={inputMode}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          "w-full rounded-kit-control text-kit-body text-kit-text outline-none placeholder:text-kit-muted focus-visible:shadow-kit-focus focus:shadow-kit-focus",
          // the field tint is for a field in a card; on the page ground it would vanish, so there it is white
          ground === "page" ? "bg-kit-card shadow-kit-small" : "bg-kit-field",
          search ? "pl-kit-44 pr-kit-14" : "px-kit-14",
          size === "touch" ? "h-kit-field" : "h-kit-field-sm",
          disabled ? "cursor-not-allowed text-kit-muted" : "",
          error ? "shadow-kit-error" : "",
          demo === "focus" ? FOCUS_FORCED : "",
        ].join(" ")}
      />
      </span>
      {hint ? (
        <p id={hintId} className="mt-kit-6 text-kit-small text-kit-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-kit-6 text-kit-small text-kit-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}
