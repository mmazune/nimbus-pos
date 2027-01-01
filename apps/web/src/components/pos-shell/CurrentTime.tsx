import { memo, useEffect, useState } from "react";

import { useEvery } from "@/lib/api/live";

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const CurrentTime = memo(function CurrentTime() {
  const [time, setTime] = useState("");

  useEffect(() => {
    setTime(formatTime(new Date()));
  }, []);
  useEvery(30_000, () => setTime(formatTime(new Date())));

  return (
    <time className="tabular-nums" aria-live="off">
      {time || "--:--"}
    </time>
  );
});
