export interface SecureKeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

/**
 * Production SecureStore adapter backed by expo-secure-store (Keychain / Keystore).
 * Never falls back to AsyncStorage for secrets or keys.
 */
export class ExpoSecureStoreAdapter implements SecureKeyValueStore {
  private getModule() {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store') as {
      getItemAsync: (k: string) => Promise<string | null>;
      setItemAsync: (k: string, v: string) => Promise<void>;
      deleteItemAsync: (k: string) => Promise<void>;
    };
  }

  async getItem(key: string): Promise<string | null> {
    return this.getModule().getItemAsync(key);
  }

  async setItem(key: string, value: string): Promise<void> {
    await this.getModule().setItemAsync(key, value);
  }

  async deleteItem(key: string): Promise<void> {
    await this.getModule().deleteItemAsync(key);
  }
}

export class MemorySecureStoreAdapter implements SecureKeyValueStore {
  private readonly map = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }

  async deleteItem(key: string): Promise<void> {
    this.map.delete(key);
  }
}
