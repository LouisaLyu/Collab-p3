const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("bagtrace", 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("bags", { keyPath: "id" });
    request.result.createObjectStore("ratings", { keyPath: "code" });
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function run(store, mode, operation) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = operation(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || request.error || new Error("The save was interrupted."));
  });
}

export const readAll = (store) => run(store, "readonly", (table) => table.getAll());
export const save = (store, record) => run(store, "readwrite", (table) => table.put(record));
