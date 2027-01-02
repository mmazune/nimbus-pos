import { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

type ButtonVariant = "primary" | "secondary" | "tertiary" | "inverse" | "danger";
type ButtonSize = "compact" | "standard" | "pos";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  staticPress?: boolean;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-navy-900 text-text-inverse shadow-subtle hover:bg-brand-navy-800 disabled:bg-brand-silver disabled:text-text-primary",
  secondary:
    // S0 part 8: the kit's second rank (tonal). White with a soft shadow vanished on the new white
    // cards; a tint ground reads as a button on the card and on the page alike.
    "bg-kit-tonal text-kit-primary hover:bg-kit-tonal-2 disabled:bg-surface-muted disabled:text-text-muted",
  tertiary:
    "bg-transparent text-text-secondary hover:bg-surface-muted disabled:text-text-muted",
  // Tertiary-on-dark: used inside brand-navy surfaces (operational header).
  // Kept as its own variant because `cn` is plain clsx — appending inverse
  // colour utilities to `tertiary` cannot beat the variant's own colour
  // utilities, so the override silently loses to CSS source order.
  inverse:
    "bg-transparent text-text-inverse hover:bg-brand-navy-800 disabled:text-brand-silver focus-visible:shadow-focus-inverse",
  danger:
    "bg-status-danger text-text-inverse shadow-subtle hover:brightness-95 disabled:bg-status-danger-surface disabled:text-status-danger",
};

const sizeClasses: Record<ButtonSize, string> = {
  compact: "min-h-9 px-3 text-sm",
  standard: "min-h-10 px-4 text-sm",
  pos: "min-h-12 px-5 text-base",
};

export function Button({
  className,
  children,
  variant = "primary",
  size = "standard",
  leadingIcon,
  trailingIcon,
  staticPress = false,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-semibold",
        "transition-[background-color,box-shadow,filter,transform] duration-150 ease-out",
        !staticPress && "active:scale-[0.96]",
        "disabled:pointer-events-none",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {leadingIcon}
      <span>{children}</span>
      {trailingIcon}
    </button>
  );
}
