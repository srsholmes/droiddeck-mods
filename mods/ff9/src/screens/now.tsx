import { learning } from "../logic/abilities.ts";
import { Backdrop, Bar, Portrait, Stone } from "../parts/index.tsx";
import type { Member } from "../protocol.ts";

/** Between fights: what each person is closest to learning. */
export function NowScreen({ members }: { members: Member[] }) {
  const rows = members.map((m) => ({ member: m, next: learning(m)[0] }));
  return (
    <main className="relative isolate flex h-full flex-col gap-1.5 p-2">
      <Backdrop who={members[0]?.id ?? 0} dim={0.35} />
      <h1 className="shade shrink-0 px-2 pt-1 font-display text-[36px] leading-none portrait:text-[30px]">
        {rows.some((r) => r.next) ? "Nearly learned" : "All learned"}
      </h1>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {rows.map(({ member, next }) => (
          <Stone key={member.id} className="shrink-0">
            <div className="flex min-h-[78px] items-center gap-3 px-4 py-1.5">
              <Portrait face={member.face} name={member.name} className="h-[66px] w-[56px]" ring={9} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[18px] font-medium text-muted">{next ? `${member.name}, ${next.item.name}` : member.name}</p>
                <p className="truncate text-[24px] portrait:text-[20px]">
                  {next?.ability?.name ?? (member.learns ? "All learned from this gear" : "Learns nothing from gear")}
                </p>
              </div>
              {next?.ability && (
                <div className="w-[122px] shrink-0">
                  <p className="text-[20px] text-accent">{next.left} AP to go</p>
                  <Bar label={next.ability.name} value={next.ability.ap} max={next.ability.max} />
                </div>
              )}
            </div>
          </Stone>
        ))}
      </div>
    </main>
  );
}
