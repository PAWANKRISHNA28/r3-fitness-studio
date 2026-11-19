/**
 * Local IndexedDB store for persisting FileSystemFileHandle instances.
 * Enables the dashboard to remain linked to the user's local Excel workbook across page refreshes.
 */

const DB_NAME = 'R3_Fitness_Studio_LocalDB';
const STORE_NAME = 'excel_handles';
const HANDLE_KEY = 'primary_excel_workbook_handle';

function openHandleDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeLinkedFileHandle(handle: FileSystemFileHandle): Promise<void> {
  try {
    const db = await openHandleDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed to store Excel file handle in IndexedDB:', err);
  }
}

export async function retrieveLinkedFileHandle(): Promise<FileSystemFileHandle | null> {
  try {
    const db = await openHandleDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(HANDLE_KEY);
      req.onsuccess = () => {
        resolve((req.result as FileSystemFileHandle) || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearLinkedFileHandle(): Promise<void> {
  try {
    const db = await openHandleDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore errors during clearing
  }
}

export async function verifyHandlePermission(
  fileHandle: FileSystemFileHandle,
  mode: 'read' | 'readwrite' = 'readwrite'
): Promise<boolean> {
  try {
    const status = await fileHandle.queryPermission({ mode });
    if (status === 'granted') {
      return true;
    }
    const requestStatus = await fileHandle.requestPermission({ mode });
    return requestStatus === 'granted';
  } catch {
    return false;
  }
}

