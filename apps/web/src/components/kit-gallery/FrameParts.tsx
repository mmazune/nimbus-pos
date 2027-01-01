import { useRouter } from "next/router";
import { useRef, useState } from "react";

import { Button, Row, RowGroup, phoneSections, terminalSections } from "@/components/kit";
import { AppFrame } from "@/components/kit/frame/AppFrame";
import { AsksStrip, type Ask } from "@/components/kit/frame/AsksStrip";
import { FrameState, type FrameStateKind } from "@/components/kit/frame/FrameState";
import { useKeepPlace } from "@/lib/place";
import { en } from "@/words/en";

import { Frame } from "./Frame";
import { LONG_NAME } from "./house";

const ASKS: Ask[] = [
  { id: "a1", who: "Ruth", what: "Take 10% off table 24", state: "waiting", at: "20:09" },
  { id: "a2", who: "Esther", what: "Void 1 Calamari on table 31", state: "yes", at: "20:04" },
];

function Rows({ n = 30 }: { n?: number }) {
  return (
    <RowGroup>
      {Array.from({ length: n }, (_, i) => (
        <Row key={i} title={i === 2 ? LONG_NAME : `Table ${20 + i}`} line={`${2 + (i % 5)} guests · ${i % 3 ? "Samuel" : "Patience"}`} />
      ))}
    </RowGroup>
  );
}

function Demo({ role, phone, panel: withPanel }: { role: "waiter" | "manager"; phone: boolean; panel: boolean }) {
  const [open, setOpen] = useState(withPanel);
  const sections = role === "manager" ? phoneSections.manager : phone ? phoneSections.waiter : terminalSections.waiter;
  return (
    <AppFrame
      role={role}
      sections={sections}
      current={sections[0].key}
      counts={{ ready: 2 }}
      title={role === "manager" ? "Today" : "Floor"}
      line={role === "manager" ? "Sales UGX 4,812,000 · 3 things need you · as at 20:12" : "7 tables yours · 24 is late · 20:12"}
      asks={<AsksStrip asks={ASKS} />}
      panel={open ? { title: "Table 24", line: "Samuel · 4 guests · 31 min", body: <Rows n={8} />, foot: <Button tone="filled" fill>{en.frame.close}</Button>, onClose: () => setOpen(false) } : null}
      fills="box"
      homeHref="#"
      topEnd={role === "manager" ? { place: { name: "Tapas Downtown", onSwitch: () => undefined }, onSearch: () => undefined, alerts: { count: 3, onOpen: () => undefined }, person: { name: "Grace N.", role: "Manager" } } : undefined}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-kit-16 py-kit-12">
        <Button tone="tonal" onClick={() => setOpen(true)}>
          {en.frame.panel}
        </Button>
        <div className="mt-kit-12">
          <Rows />
        </div>
      </div>
    </AppFrame>
  );
}

const STATES: FrameStateKind[] = ["loading", "empty", "failed", "offline", "alone", "refused"];

export function FrameParts() {
  return (
    <div className="flex flex-col gap-kit-24" data-kit-part="frame-gallery">
      <Frame id="frame-waiter-phone" label="Frame · waiter · phone · menu at the foot, panel as its own page" width={390} height={844}>
        <Demo role="waiter" phone panel />
      </Frame>
      <Frame id="frame-waiter-tablet" label="Frame · waiter · tablet · menu at the foot" width={800} height={1280}>
        <Demo role="waiter" phone={false} panel={false} />
      </Frame>
      <Frame id="frame-manager-laptop" label="Frame · manager · laptop · the menu at the top when the machine has a mouse, panel at the right" width={1366} height={768}>
        <Demo role="manager" phone={false} panel />
      </Frame>
      <Frame id="frame-states" label="The states · on the page and on the stage" width={1366} height={880}>
        <div className="flex min-h-full flex-none flex-col bg-kit-page">
        <div className="grid flex-1 grid-cols-kit-states">
          {STATES.map((k) => (
            <FrameState key={k} kind={k} since={k === "failed" || k === "offline" ? "20:10" : undefined} action={k === "failed" ? { label: en.state.tryAgain, onPress: () => undefined } : undefined} />
          ))}
        </div>
        <div className="grid flex-1 grid-cols-kit-states">
          {(["empty", "alone", "failed"] as const).map((k) => (
            <div key={k} className="bg-kit-stage">
              <FrameState kind={k} ground="stage" />
            </div>
          ))}
        </div>
        </div>
      </Frame>
    </div>
  );
}

/** `?only=fill-back-<n>`: step n of the Back walk. A long list; a row opens step n + 1. */
export function BackWalk({ step }: { step: number }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState<string | undefined>(undefined);
  useKeepPlace(ref, "back-walk", row);
  return (
    <div className="flex h-dvh flex-col bg-kit-page font-kit" data-back-step={step}>
      <h1 className="flex-none px-kit-16 py-kit-12 text-kit-title">{`Step ${step}`}</h1>
      <div ref={ref} data-back-scroller className="min-h-0 flex-1 overflow-y-auto px-kit-16">
        {Array.from({ length: 120 }, (_, i) => {
          const id = `r${i}`;
          return (
            <button
              key={id}
              type="button"
              data-row={id}
              onClick={() => {
                setRow(id);
                void router.push(`/kit?only=fill-back-${step + 1}`);
              }}
              className="flex min-h-kit-row w-full items-center text-left text-kit-row shadow-kit-line-bottom outline-none focus-visible:shadow-kit-focus"
            >
              {`Step ${step} · line ${i + 1}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}
