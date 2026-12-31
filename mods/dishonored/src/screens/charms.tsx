import type { TopicData } from "@mods/kit";
import { Picture } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { MessageScreen } from "./message.tsx";

/** What the worn bone charms do, then the ones in the bag. */
export function CharmsScreen({ own }: { own: TopicData<typeof protocol, "charms">["own"] }) {
  if (!own.length) return <MessageScreen title="No bone charms yet" text="The ones you find are listed here with what they do." />;
  const [worn, bag] = [own.filter((c) => c.worn), own.filter((c) => !c.worn)];
  return (
    <main className="scroll fade h-full px-4 pb-6 pt-3">
      <h1 className="font-display text-[25px] uppercase leading-[30px]">Worn {worn.length > 0 && <span className="text-muted">{worn.length}</span>}</h1>
      {worn.length === 0 && <p className="py-1 text-[19px] text-muted">None. They only work when they are worn.</p>}
      <ul className="grid gap-1.5">
        {worn.map((c, i) => (
          <li key={i} className="paper flex items-center gap-3 py-1.5 pl-3 pr-5">
            <Picture kind="item" name="BoneCharms" label={c.name} size={54} />
            <Charm name={c.name} text={c.text} />
          </li>
        ))}
      </ul>
      {bag.length > 0 && (
        <>
          <h2 className="mt-3 font-display text-[25px] uppercase leading-[30px]">
            In the bag <span className="text-muted">{bag.length}</span>
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 portrait:grid-cols-1">
            {bag.map((c, i) => (
              <li key={i} className="border-t border-ink/20 pt-1">
                <Charm name={c.name} text={c.text} />
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
function Charm({ name, text }: { name: string; text: string | undefined }) {
  return (
    <div className="min-w-0 flex-1">
      <b className="block font-display text-[22px] leading-[24px]">{name}</b>
      {text && <span className="block text-[18px] leading-[21px]">{text}</span>}
    </div>
  );
}
