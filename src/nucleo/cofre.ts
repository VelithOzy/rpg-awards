/** Guarda-volumes deste navegador, para o que é grande demais para o localStorage. Se falhar, o site segue sem ele. */
type Gaveta = 'midias' | 'originais';

let aberto: Promise<IDBDatabase> | undefined;
const abrir = () =>
  (aberto ??= new Promise((ok, erro) => {
    const p = indexedDB.open('rpga-imagens', 1);
    p.onupgradeneeded = () => {
      p.result.createObjectStore('midias');
      p.result.createObjectStore('originais');
    };
    p.onsuccess = () => ok(p.result);
    p.onerror = () => erro(p.error);
  }));

/** O Safari às vezes nunca responde ao abrir: melhor baixar de novo do que esperar. */
const comPressa = <T>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, erro) => setTimeout(() => erro(new Error('O cofre não respondeu.')), 900))]);

async function usar<T>(gaveta: Gaveta, modo: IDBTransactionMode, f: (g: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await comPressa(abrir());
    return await comPressa(new Promise<T>((ok, erro) => {
      const t = db.transaction(gaveta, modo);
      const p = f(t.objectStore(gaveta));
      t.oncomplete = () => ok(p.result);
      t.onerror = t.onabort = () => erro(t.error);
    }));
  } catch {
    return undefined;
  }
}

export const tirarDoCofre = <T>(gaveta: Gaveta, chave: string) => usar<T>(gaveta, 'readonly', (g) => g.get(chave) as IDBRequest<T>);
export const porNoCofre = (gaveta: Gaveta, chave: string, valor: unknown) => usar(gaveta, 'readwrite', (g) => g.put(valor, chave));
export const apagarDoCofre = (gaveta: Gaveta, chave: string) => usar(gaveta, 'readwrite', (g) => g.delete(chave));
