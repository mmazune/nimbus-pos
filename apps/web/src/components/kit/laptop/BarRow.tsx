/** One line of a bar chart in a card (drawing Manager-Today, "Sales by hour"): a label, a bar of its share, the figure. */
export function BarRow({ label, value, share }: { label: string; value: string; share: number }) {
  const width = `${Math.max(0, Math.min(100, Math.round(share)))}%`;
  return (
    <div className="flex items-center gap-kit-16 py-kit-6 font-kit">
      <span className="w-kit-target flex-none text-kit-sup tabular-nums text-kit-muted">{label}</span>
      <span aria-hidden="true" className="block h-kit-progress min-w-0 flex-1 rounded-kit-progress bg-kit-tonal">
        <span className="block h-kit-progress rounded-kit-progress bg-kit-primary" style={{ width }} />
      </span>
      <span className="w-kit-target flex-none whitespace-nowrap text-end text-kit-sup tabular-nums text-kit-text">{value}</span>
    </div>
  );
}
