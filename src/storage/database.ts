import type { AppState, LibraryItem, Version } from "@/domain/types";

const NAME = "cvstitch";
const SCHEMA = 1;

export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, SCHEMA);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("items", { keyPath: "id" });
      request.result.createObjectStore("versions", { keyPath: "id" });
    };
    request.onsuccess = () => {
      // Let a newer version of the app upgrade the database from another tab.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Another tab is blocking the database."));
  });
}

export function readAll(db: IDBDatabase): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["items", "versions"], "readonly");
    const items: IDBRequest<LibraryItem[]> = tx.objectStore("items").getAll();
    const versions: IDBRequest<Version[]> = tx.objectStore("versions").getAll();
    tx.oncomplete = () =>
      resolve({
        items: Object.fromEntries(items.result.map((item) => [item.id, item])),
        versions: Object.fromEntries(versions.result.map((version) => [version.id, version])),
      });
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export interface Changes<T> {
  put: T[];
  remove: string[];
}

/** State is immutable, so an unchanged record is the same object and can be skipped. */
export function diffRecords<T>(before: Record<string, T>, after: Record<string, T>): Changes<T> {
  if (before === after) return { put: [], remove: [] };
  return {
    put: Object.entries(after).flatMap(([id, record]) => (before[id] === record ? [] : [record])),
    remove: Object.keys(before).filter((id) => !(id in after)),
  };
}

/** Writes all changes in one transaction: either everything is saved or nothing is. */
export function writeChanges(db: IDBDatabase, before: AppState, after: AppState): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["items", "versions"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("The save was cancelled."));
    const apply = <T>(name: "items" | "versions", changes: Changes<T>) => {
      const store = tx.objectStore(name);
      changes.put.forEach((record) => store.put(record));
      changes.remove.forEach((id) => store.delete(id));
    };
    try {
      apply("items", diffRecords(before.items, after.items));
      apply("versions", diffRecords(before.versions, after.versions));
      tx.commit();
    } catch (error) {
      reject(error);
      tx.abort();
    }
  });
}
