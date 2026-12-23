"use client";

import { useState } from "react";
import { dispatch, useApp } from "@/state/store";
import { Button, TextButton } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { announce } from "@/ui/focus";

/** Empties the library and the resumes in one go, after asking. Undo brings them back. */
export function DeleteEverything() {
  const empty = useApp((s) => !Object.keys(s.items).length && !Object.keys(s.versions).length);
  const [asking, setAsking] = useState(false);
  if (empty && !asking) return null;
  const close = () => setAsking(false);
  return (
    <div className="mt-6">
      <TextButton onClick={() => setAsking(true)}>Delete everything</TextButton>
      {asking && (
        <Dialog
          title="Delete everything?"
          onClose={close}
          actions={
            <>
              <Button
                tone="danger"
                onClick={() => {
                  dispatch({ type: "state/replace", state: { items: {}, versions: {} }, did: "deleted everything" });
                  announce("Everything deleted");
                  close();
                }}
              >
                Delete everything
              </Button>
              <Button tone="line" onClick={close}>
                Cancel
              </Button>
            </>
          }
        >
          <p>This removes everything in your library, your own sections, and all your resumes. You can undo it until you close or reload this page.</p>
        </Dialog>
      )}
    </div>
  );
}
