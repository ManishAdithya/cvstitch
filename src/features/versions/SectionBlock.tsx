"use client";

import Link from "next/link";
import { memo, useState } from "react";
import { newBullet } from "@/domain/factory";
import { dateRange, getProfile, itemDetail, itemTitle, liveBullets, liveItems } from "@/domain/queries";
import { SECTION_TITLES } from "@/domain/resolveResume";
import type { Id, LibraryItem, ListKind, SectionKind } from "@/domain/types";
import { dispatch, useApp } from "@/state/store";
import { MoveButtons, TextButton } from "@/ui/controls";
import { focusLater } from "@/ui/focus";
import { BulletRow, DeletedRow } from "./BulletRow";

const NONE: Id[] = [];
const toggle = (versionId: Id, itemId: Id, on: boolean) => dispatch({ type: "version/toggleItem", id: versionId, itemId, on });

export const SectionBlock = memo(function SectionBlock({ versionId, kind, index, count }: { versionId: Id; kind: SectionKind; index: number; count: number }) {
  const title = SECTION_TITLES[kind];
  return (
    <section aria-label={title} className="border-t border-ink pb-8 pt-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <MoveButtons id={`section-${kind}`} name={`${title} section`} index={index} count={count} onMove={(direction) => dispatch({ type: "version/moveSection", id: versionId, section: kind, direction })} />
      </div>
      {kind === "summary" ? <SummaryBlock versionId={versionId} /> : <ListBlock versionId={versionId} kind={kind} />}
    </section>
  );
});

function SummaryBlock({ versionId }: { versionId: Id }) {
  const summary = useApp((s) => getProfile(s.items)?.summary.trim() ?? "");
  const on = useApp((s) => s.versions[versionId]?.showSummary ?? false);
  if (!summary)
    return (
      <p className="mt-1 text-mute">
        No summary yet.{" "}
        <Link className="link text-ink" href="/library?item=profile">
          Write one in your profile
        </Link>
      </p>
    );
  return (
    <div className="mt-1 flex items-start gap-3">
      <input id="show-summary" type="checkbox" className="check mt-1" checked={on} onChange={(event) => dispatch({ type: "version/toggleSummary", id: versionId, on: event.target.checked })} />
      <label htmlFor="show-summary" className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${on ? "" : "text-[#666]"}`}>
        {summary}
      </label>
      <Link className="link text-[15px] font-medium" href="/library?item=profile">
        Edit<span className="sr-only"> summary in your profile</span>
      </Link>
    </div>
  );
}

function ListBlock({ versionId, kind }: { versionId: Id; kind: ListKind }) {
  const ids = useApp((s) => s.versions[versionId]?.lists[kind]) ?? NONE;
  const live = useApp((s) => liveItems(s.items, kind));
  const rest = live.filter((item) => !ids.includes(item.id));
  const withBullets = kind === "experience" || kind === "project";
  if (!ids.length && !live.length)
    return (
      <p className="mt-1 text-mute">
        Nothing in your library yet.{" "}
        <Link className="link text-ink" href={`/library?kind=${kind}`}>
          Add {SECTION_TITLES[kind].toLowerCase()}
        </Link>
      </p>
    );
  return (
    <>
      <ul>
        {ids.map((id, index) =>
          withBullets ? <EntryBlock key={id} versionId={versionId} itemId={id} index={index} count={ids.length} /> : <SimpleRow key={id} versionId={versionId} itemId={id} index={index} count={ids.length} />,
        )}
      </ul>
      {!ids.length && <p className="mt-1 text-mute">Nothing chosen, so this section is left out.</p>}
      {rest.length > 0 && (
        <details className="mt-3">
          <summary className="flex min-h-11 w-fit items-center text-[15px] font-medium">
            <span className="link">Add from library ({rest.length})</span>
          </summary>
          <ul className="mt-1">
            {rest.map((item) => (
              <OffRow key={item.id} item={item} onAdd={() => toggle(versionId, item.id, true)} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function OffRow({ item, onAdd }: { item: LibraryItem; onAdd: () => void }) {
  return (
    <li>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5">
        <input type="checkbox" className="check" checked={false} onChange={() => (onAdd(), focusLater(`item-${item.id}`))} />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {itemTitle(item)} <span className="text-mute">{itemDetail(item)}</span>
        </span>
      </label>
    </li>
  );
}

interface RowProps {
  versionId: Id;
  itemId: Id;
  index: number;
  count: number;
}

const moveItem = (versionId: Id, itemId: Id) => (direction: "up" | "down") => dispatch({ type: "version/moveItem", id: versionId, itemId, direction });

const SimpleRow = memo(function SimpleRow({ versionId, itemId, index, count }: RowProps) {
  const item = useApp((s) => s.items[itemId]);
  if (!item || item.deletedAt) return <DeletedRow versionId={versionId} itemId={itemId} title={item ? itemTitle(item) : "This item"} canRestore={!!item} />;
  return (
    <li className="flex items-center gap-3">
      <input id={`item-${itemId}`} type="checkbox" className="check" checked onChange={() => toggle(versionId, itemId, false)} />
      <label htmlFor={`item-${itemId}`} className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">
        {itemTitle(item)} <span className="text-mute">{itemDetail(item)}</span>
      </label>
      <MoveButtons id={itemId} name={itemTitle(item)} index={index} count={count} onMove={moveItem(versionId, itemId)} />
    </li>
  );
});

const EntryBlock = memo(function EntryBlock({ versionId, itemId, index, count }: RowProps) {
  const item = useApp((s) => s.items[itemId]);
  const chosen = useApp((s) => s.versions[versionId]?.bullets[itemId]) ?? NONE;
  const live = useApp((s) => liveBullets(s.items, itemId));
  const [added, setAdded] = useState<Id>();
  if (!item || item.deletedAt) return <DeletedRow versionId={versionId} itemId={itemId} title={item ? itemTitle(item) : "This item"} canRestore={!!item} />;
  const title = itemTitle(item);
  const detail = item.kind === "experience" ? item.role : item.kind === "project" ? item.tech : "";
  const off = live.filter((bullet) => !chosen.includes(bullet.id));

  return (
    <li className="grid gap-x-7 gap-y-1 border-t border-line py-5 first:border-t-0 @2xl:grid-cols-[190px_minmax(0,1fr)]">
      <div className="block">
        <div>
          <h3 id={`item-${itemId}`} tabIndex={-1} className="display-small text-[23px]">
            {title}
          </h3>
          {detail && <p className="mt-1 text-[15px] text-mute [overflow-wrap:anywhere]">{detail}</p>}
          {item.kind === "experience" && <p className="text-[15px] text-mute">{dateRange(item)}</p>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          <span className="-ml-3 split:-ml-2">
            <MoveButtons id={itemId} name={title} index={index} count={count} onMove={moveItem(versionId, itemId)} />
          </span>
          <TextButton aria-label={`Remove ${title} from this resume`} onClick={() => toggle(versionId, itemId, false)}>
            Remove
          </TextButton>
          <Link href={`/library?item=${itemId}`} className="link flex min-h-11 items-center text-[15px] font-medium split:min-h-8" aria-label={`Edit ${title} in the library`}>
            Edit
          </Link>
        </div>
      </div>
      <div>
        <ul>
          {chosen.map((id, i) => (
            <BulletRow key={id} versionId={versionId} parentId={itemId} bulletId={id} index={i} count={chosen.length} startOpen={id === added} />
          ))}
          {off.map((bullet) => (
            <BulletRow key={bullet.id} versionId={versionId} parentId={itemId} bulletId={bullet.id} index={-1} count={0} />
          ))}
        </ul>
        <TextButton
          aria-label={`Add a bullet to ${title}`}
          onClick={() => {
            const bullet = newBullet(itemId);
            setAdded(bullet.id);
            dispatch({ type: "item/add", item: bullet });
            dispatch({ type: "version/toggleBullet", id: versionId, bulletId: bullet.id, on: true });
          }}
        >
          Add a bullet
        </TextButton>
      </div>
    </li>
  );
});
