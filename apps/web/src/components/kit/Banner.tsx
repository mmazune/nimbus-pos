import { Button } from "./Button";

export type BannerProps = {
  tone: "amber" | "red" | "green";
  /** One line, bold. */
  title: string;
  /** What has been done or what to do, after it. */
  detail?: string;
  /** The one button. */
  action?: { label: string; onClick?: () => void; dataAction?: string; filled?: boolean };
};

/** A one-line warning on a tint, with one button (Kitchen-Store). */
export function Banner({ tone, title, detail, action }: BannerProps) {
  const ink = tone === "amber" ? "text-kit-amber" : tone === "green" ? "text-kit-green" : "text-kit-red";
  return (
    <div
      role="status"
      className={[
        // T11: on a phone the button goes under the words (they were squeezed into a narrow column).
        "flex flex-col items-stretch gap-kit-8 rounded-kit-control px-kit-16 py-kit-12 font-kit sm:flex-row sm:items-center sm:gap-kit-12",
        tone === "amber" ? "bg-kit-amber-t" : tone === "green" ? "bg-kit-green-t" : "bg-kit-red-t",
      ].join(" ")}
    >
      <p className={["m-kit-0 min-w-0 flex-1", ink].join(" ")}>
        <span className="block text-kit-body font-kit-bold">{title}</span>
        {detail ? <span className="block text-kit-sup">{detail}</span> : null}
      </p>
      {action ? (
        <Button tone={action.filled ? "filled" : "tonal"} size="laptop" data-action={action.dataAction} onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
