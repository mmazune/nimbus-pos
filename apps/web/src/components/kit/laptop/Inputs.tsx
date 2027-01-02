import { useId, type ReactNode } from "react";

import { en } from "@/words/en";

const INPUT =
  "w-full rounded-kit-control bg-kit-field px-kit-14 text-kit-body text-kit-text outline-none placeholder:text-kit-muted focus-visible:shadow-kit-focus focus:shadow-kit-focus";

type Common = {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  size?: "touch" | "laptop";
  /** Hide the label visually (a table cell that has a header). */
  quiet?: boolean;
};

function Frame({ id, label, hint, error, required, quiet, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col font-kit">
      <label htmlFor={id} className={quiet ? "sr-only" : "mb-kit-6 block text-kit-label text-kit-text"}>
        {label}
        {required ? <span className="text-kit-muted">{` · ${en.page.required}`}</span> : null}
      </label>
      {children}
      {hint ? <p id={`${id}-hint`} className="mt-kit-6 text-kit-small text-kit-muted">{hint}</p> : null}
      {error ? <p id={`${id}-error`} className="mt-kit-6 text-kit-small text-kit-red">{error}</p> : null}
    </div>
  );
}

function described(id: string, hint?: string, error?: string) {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export type TextInputProps = Common & {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password" | "date";
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  placeholder?: string;
  autoComplete?: string;
  /** Money and amounts: right-aligned figures. */
  figures?: boolean;
};

/** A filled field for laptop forms, with the types the touch Field does not take (password, email). */
export function TextInput({ label, value, onChange, type = "text", inputMode, placeholder, autoComplete, figures, size = "laptop", ...rest }: TextInputProps) {
  const id = useId();
  return (
    <Frame id={id} label={label} {...rest}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={rest.required}
        disabled={rest.disabled}
        aria-invalid={rest.error ? true : undefined}
        aria-describedby={described(id, rest.hint, rest.error)}
        className={[INPUT, size === "touch" ? "h-kit-field" : "h-kit-field-sm", figures ? "text-end tabular-nums" : "", rest.error ? "shadow-kit-error" : ""].join(" ")}
      />
    </Frame>
  );
}

export type SelectOption = { value: string; label: string };

export type SelectInputProps = Common & {
  value: string;
  onChange: (value: string) => void;
  options: readonly SelectOption[];
};

/** A native select for a short list (2 to 15 choices). */
export function SelectInput({ label, value, onChange, options, size = "laptop", ...rest }: SelectInputProps) {
  const id = useId();
  return (
    <Frame id={id} label={label} {...rest}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={rest.disabled}
        aria-describedby={described(id, rest.hint, rest.error)}
        className={[INPUT, size === "touch" ? "h-kit-field" : "h-kit-field-sm", rest.error ? "shadow-kit-error" : ""].join(" ")}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}
