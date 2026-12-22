import { applyAction } from "@/domain/actions";
import { newBullet, newItem, newProfile } from "@/domain/factory";
import type { AppState, Id } from "@/domain/types";

/** 50 projects with 6 bullets each, one version with everything and one of normal length. */
export function largeState(): AppState & { fullId: Id; normalId: Id } {
  let state: AppState = { items: {}, versions: {} };
  const add = (item: AppState["items"][string]) => (state = applyAction(state, { type: "item/add", item }));
  add({ ...newProfile(), name: "Test Person", headline: "Engineer", email: "test@example.com", summary: "Made-up summary for a speed test." });
  const projects: Id[] = [];
  for (let p = 1; p <= 50; p++) {
    const project = { ...newItem("project"), name: `Project ${p}`, tech: "TypeScript, React" };
    projects.push(project.id);
    add(project as AppState["items"][string]);
    for (let b = 1; b <= 6; b++) add(newBullet(project.id, `Project ${p} bullet ${b}: improved the made-up process for a made-up team by ${p + b}% over one quarter.`));
  }
  state = applyAction(state, { type: "version/create", id: "full", name: "Everything", role: "Stress test", include: "everything" });
  state = applyAction(state, { type: "version/create", id: "normal", name: "Normal", role: "Typical resume", include: "nothing" });
  for (const itemId of projects.slice(0, 5)) state = applyAction(state, { type: "version/toggleItem", id: "normal", itemId, on: true });
  return { ...state, fullId: "full", normalId: "normal" };
}
