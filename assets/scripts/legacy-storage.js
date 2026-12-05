(function initializeLegacyStorage(global) {
  "use strict";

  function create({ storage, locks, keys, journalKey }) {
    const allowed = new Set(keys);
    if (!storage || !locks || typeof locks.request !== "function") {
      throw new Error("O armazenamento local financeiro exige suporte a Web Locks neste navegador.");
    }

    function recover() {
      const saved = storage.getItem(journalKey);
      if (saved === null) return;
      let journal;
      try {
        journal = JSON.parse(saved);
      } catch (error) {
        throw new Error("O registro de recuperação local está inválido; os dados não foram alterados.");
      }
      if (!journal || journal.version !== 1 || !Array.isArray(journal.before) || !journal.before.length
        || journal.before.some((entry) => !Array.isArray(entry) || entry.length !== 2
          || !allowed.has(entry[0]) || entry[1] !== null && typeof entry[1] !== "string")
        || new Set(journal.before.map((entry) => entry[0])).size !== journal.before.length) {
        throw new Error("O registro de recuperação local está inválido; os dados não foram alterados.");
      }
      journal.before.forEach(([key, value]) => {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      });
      storage.removeItem(journalKey);
    }

    function locked(callback) {
      return locks.request("acegua-legacy-financial-storage-v1", () => {
        recover();
        return callback();
      });
    }

    function read() {
      return locked(() => new Map(keys.map((key) => [key, storage.getItem(key)])));
    }

    function write(collections, expected) {
      const entries = Object.entries(collections).map(([key, records]) => {
        if (!allowed.has(key) || !Array.isArray(records)) throw new TypeError("Coleção local inválida.");
        return [key, JSON.stringify(records)];
      });
      if (!entries.length || !(expected instanceof Map) || keys.some((key) => !expected.has(key))) {
        throw new TypeError("A gravação local exige um estado previamente carregado.");
      }
      return locked(() => {
        if (keys.some((key) => storage.getItem(key) !== expected.get(key))) {
          throw new Error("Os dados locais foram alterados em outra aba. Recarregue antes de salvar.");
        }
        const before = entries.map(([key]) => [key, storage.getItem(key)]);
        storage.setItem(journalKey, JSON.stringify({ version: 1, before }));
        try {
          entries.forEach(([key, value]) => storage.setItem(key, value));
          storage.removeItem(journalKey);
        } catch (error) {
          try {
            recover();
          } catch (recoveryError) {
            const failure = new Error("Não foi possível restaurar a operação local. Recarregue antes de continuar.");
            failure.cause = recoveryError;
            throw failure;
          }
          throw error;
        }
        return new Map(entries);
      });
    }

    return Object.freeze({ read, write });
  }

  global.AceguaLegacyStorage = Object.freeze({ create });
})(globalThis);
