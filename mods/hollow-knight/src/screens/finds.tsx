import type { ReactNode } from "react";
import { Pic } from "../art/pictures.tsx";
import { AREAS } from "../data/areas.ts";
import { GRUBS, SHARDS, VESSELS } from "../data/things.ts";
import { elsewhere, foundByArea, fromPeople, leftByArea, type Amounts, type Kind, type Missing } from "../logic/finds.ts";
import { Mask, Vessel } from "../parts/ornaments.tsx";
import type { Finds, MapState } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";

const NAMES: Record<Kind, [string, string]> = {
  grub: ["grub", "grubs"],
  shard: ["mask shard", "mask shards"],
  vessel: ["vessel fragment", "vessel fragments"],
};
const COLOR: Record<Kind, string> = { grub: "#9be28a", shard: "#f3f6ff", vessel: "#8fd0ff" };

interface Props {
  finds: Finds;
  map: MapState | undefined;
  zone: string | undefined;
}

/** What the player has found; with hints on also the totals, and what is left and where. */
export function FindsScreen({ finds, map, zone }: Props) {
  const { hints } = useSettings();
  const charms = finds.groups.find((g) => g.id === "charms");
  const name = (z: string) => map?.labels.find((l) => l.zone === z)?.name || AREAS[z] || z;
  const counts = [
    { label: "Grubs", got: finds.grubs.length, of: GRUBS.length, pic: "pin:grub", size: 40, plain: <Dot color={COLOR.grub} /> },
    { label: "Mask shards", got: finds.shards.length, of: SHARDS.length, pic: "ui:mask_large", size: 42, plain: <Mask size={38} state="full" /> },
    { label: "Fragments", got: finds.vessels.length, of: VESSELS.length, pic: "ui:vessel", size: 42, plain: <Vessel size={42} part={0.6} /> },
    ...(charms ? [{ label: "Charms", got: charms.got, of: charms.of, pic: "charm:charm_sprite_02", size: 42, plain: <Dot color="#b9a4ff" /> }] : []),
  ].filter((c) => hints || c.got > 0); // a kind the player has never met is not named
  return (
    <div className="flex h-full flex-col">
      {hints ? (
        <>
          <div className="flex items-end gap-4 px-5 pt-1">
            <h1 className="font-display text-[64px] font-medium leading-none tabular-nums" aria-label={`${Math.floor(finds.percent)} percent complete`}>
              {Math.floor(finds.percent)}
              <span className="text-4xl text-accent">%</span>
            </h1>
            <p className="pb-2 text-lg leading-tight text-muted">complete, out of 112</p>
          </div>
          <Line part={finds.percent / 112} />
        </>
      ) : (
        <h1 className="px-5 pb-3 pt-2 font-display text-[34px] font-medium leading-tight">Found so far</h1>
      )}
      <div className="flex justify-around px-3">
        {counts.map((c) => (
          <Count key={c.label} label={c.label} got={c.got} of={hints ? c.of : undefined}>
            <Pic name={c.pic} size={c.size}>
              {c.plain}
            </Pic>
          </Count>
        ))}
      </div>
      <div className="fade-list mt-1 min-h-0 flex-1 overflow-y-auto px-5 py-2.5">
        {hints ? <Left finds={finds} zone={zone} name={name} /> : <Found finds={finds} zone={zone} name={name} none={counts.length === 0} />}
      </div>
    </div>
  );
}

interface ListProps {
  finds: Finds;
  zone: string | undefined;
  name: (zone: string) => string;
}

function Found({ finds, zone, name, none }: ListProps & { none: boolean }) {
  return (
    <>
      {none && <p className="py-3 text-center text-2xl">Nothing yet.</p>}
      <ul className="flex flex-col gap-2">
        {foundByArea(finds, zone).map((a) => (
          <li key={a.zone}>
            <Row title={a.zone ? name(a.zone) : "From people"} here={a.zone === zone}>
              <Things of={a} />
            </Row>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => change({ hints: true })}
        className="mt-2 min-h-touch w-full text-center text-lg text-accent underline decoration-accent/40 underline-offset-4"
      >
        Hints are off. Turn them on
      </button>
    </>
  );
}

function Left({ finds, zone, name }: ListProps) {
  const areas = leftByArea(finds, zone);
  const people = fromPeople(finds);
  const far = elsewhere(finds);
  return (
    <>
      {areas.length + people.length + far === 0 && <p className="py-3 text-center text-2xl">Nothing left. You found them all.</p>}
      <ul className="flex flex-col gap-2">
        {areas.map((a) => (
          <li key={a.zone}>
            <Row title={name(a.zone)} here={a.zone === zone}>
              <Things of={a} />
            </Row>
            <Hints list={a.missing} />
          </li>
        ))}
        {far > 0 && <li className="text-[17px] text-muted">{far} more in places you have not been to</li>}
        {people.length > 0 && (
          <li>
            <Row title="From people" />
            <Hints list={people} />
          </li>
        )}
      </ul>
    </>
  );
}

const Things = ({ of }: { of: Amounts }) => (["grub", "shard", "vessel"] as const).filter((k) => of[k] > 0).map((k) => <Amount key={k} kind={k} n={of[k]} />);

function Line({ part }: { part: number }) {
  const at = `${Math.min(1, Math.max(0, part)) * 100}%`;
  return (
    <div aria-hidden className="relative mx-5 my-2 h-0.5 bg-muted/40">
      <div className="h-full bg-ink shadow-[0_0_8px_rgb(206_222_255/.9)]" style={{ width: at }} />
      <i className="absolute -top-[4px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-ink" style={{ left: at }} />
    </div>
  );
}

function Count({ label, got, of, children }: { label: string; got: number; of?: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 portrait:flex-col">
      {children}
      <p className="text-base leading-none text-muted portrait:text-center">
        <span className="font-display text-[22px] font-semibold text-ink">{got}</span>
        {of !== undefined && ` of ${of}`}
        <br />
        {label}
      </p>
    </div>
  );
}

const Row = ({ title, here = false, children }: { title: string; here?: boolean; children?: ReactNode }) => (
  <div className="flex flex-wrap items-baseline justify-end gap-x-4">
    <h2 className={`mr-auto whitespace-nowrap font-display text-[19px] ${here ? "text-ink" : "text-muted"}`}>
      {title}
      {here && <span className="ml-2 font-body text-base text-accent">here</span>}
    </h2>
    {children}
  </div>
);

const Amount = ({ kind, n }: { kind: Kind; n: number }) => (
  <span className="whitespace-nowrap text-[17px]">
    <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLOR[kind] }} />
    {n} {NAMES[kind][n === 1 ? 0 : 1]}
  </span>
);

/** A thing without a written hint is marked on the map instead. */
function Hints({ list }: { list: readonly Missing[] }) {
  const told = list.filter((t) => t.hint);
  const marked = list.some((t) => !t.hint);
  return (
    <ul className="border-l border-accent/30 pl-3 text-[17px] leading-snug text-ink/90">
      {told.map((t) => (
        <li key={`${t.kind} ${t.id}`}>
          <i className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: COLOR[t.kind] }} />
          {t.hint}
        </li>
      ))}
      {marked && <li className="text-muted">{told.length ? "The rest are dots on the map" : "Dots on the map"}, where you have mapped the room.</li>}
    </ul>
  );
}

const Dot = ({ color }: { color: string }) => <i className="h-5 w-5 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />;
