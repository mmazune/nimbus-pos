import { TEXT_SIZES, useTextSize, type TextSize } from "@/lib/text-size";
import { en } from "@/words/en";

import { Segmented } from "./Segmented";

/** S0 part 2: the size of letters on this machine, three steps (Me, and the gallery). */
export function TextSizeSetting({ value, onChange }: { value?: TextSize; onChange?: (s: TextSize) => void }) {
  const [own, setOwn] = useTextSize();
  const size = value ?? own;
  return (
    <Segmented
      label={en.frame.textSize}
      value={size}
      onChange={(k) => (onChange ?? setOwn)(k as TextSize)}
      options={TEXT_SIZES.map((k) => ({ key: k, label: en.frame.textSizes[k] }))}
    />
  );
}
