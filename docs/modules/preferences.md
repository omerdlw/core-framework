# Preferences

> **Read this first if you need to:** remember a user's choices (animations on or off, a density, a sort order, a dismissed hint) across visits, keep tabs in sync, read the choice on the server so the first paint is already right, or let a saved choice override what pages register.

Preferences come in two entries:

- `@omerdlw/base-framework/persist` (server-safe): `definePreferences`, storage adapters (local, session, cookie, memory), `createPreferencesStore`, `readPreferences` and cookie helpers.
- `@omerdlw/base-framework/preferences` (client): `PreferencesProvider`, `usePreferences`, `usePreference`.

A definition describes the value once: its key, defaults, version and storage. Stored values are wrapped with their version, merged over the defaults (so new fields get their default), migrated when the version changes, and checked by an optional `validate`. Anything broken falls back to the defaults.

## 1. At a glance

| Item            | Value                                                                                         |
| :-------------- | :-------------------------------------------------------------------------------------------- |
| Imports         | `/persist` (no React, safe in server components and route handlers), `/preferences` (client)  |
| Storage         | `"local"` (default), `"session"`, `"cookie"`, `"memory"`, or your own `StorageAdapter`        |
| Format          | `{"d": value, "v": version}` as JSON                                                          |
| Registry bridge | `useUserConfig(config)` from `/kernel` registers at the `user` source                         |
| Tests           | `tests/foundation/persist.test.ts`, `tests/react/preferences.test.ts`, kernel `useUserConfig` |

## 2. Quick start

```ts
// src/app/preferences.ts (no "use client": the server reads it too)
import { definePreferences } from "@omerdlw/base-framework/persist";

export const appPreferences = definePreferences({
  key: "app-preferences",
  defaults: {
    animations: true,
    density: "comfortable" as "comfortable" | "compact",
  },
  storage: "cookie",
  version: 1,
});
```

```tsx
// src/app/layout.tsx (server)
const preferences = readPreferences(
  appPreferences,
  (await cookies()).get(appPreferences.key)?.value,
);
return <Providers preferences={preferences}>{children}</Providers>;

// src/app/providers.tsx (client)
<PreferencesProvider preferences={appPreferences} initial={preferences}>
  …
</PreferencesProvider>;
```

```tsx
const [prefs, setPrefs, resetPrefs] = usePreferences(appPreferences);
const density = usePreference(appPreferences, (value) => value.density);
setPrefs({ density: "compact" });
setPrefs((current) => ({ ...current, animations: !current.animations }));
```

## 3. Choosing a storage

| Storage   | Survives                     | Server can read | First paint                                            |
| :-------- | :--------------------------- | :-------------- | :----------------------------------------------------- |
| `cookie`  | Visits (365 days by default) | Yes             | Right from the start when the layout passes `initial`. |
| `local`   | Visits                       | No              | Defaults first, the saved value right after hydration. |
| `session` | The tab                      | No              | Same as `local`.                                       |
| `memory`  | The page                     | No              | Defaults.                                              |

Use `cookie` for anything that changes layout or motion on the first paint, `local` for larger or less visible choices. Cookies are sent with every request, so keep them small. `cookie: { maxAgeDays, path, sameSite, secure, domain }` sets cookie options.

## 4. API reference

### `definePreferences<T>(config)`

| Field                      | Meaning                                                                                                                                                                                                                                                                                          |
| :------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                      | Storage key and cookie name.                                                                                                                                                                                                                                                                     |
| `defaults`                 | The value when nothing is stored; objects are merged under stored values.                                                                                                                                                                                                                        |
| `version`                  | Default `1`. Raise it when the shape changes.                                                                                                                                                                                                                                                    |
| `migrate(stored, version)` | Turns an older stored value into the current one; `null`/`undefined` drops it. A value saved before preferences existed (a raw string or JSON without the envelope) arrives with version `0`, so old `localStorage` or cookie values can be kept. Without `migrate`, older versions are dropped. |
| `validate(value)`          | Returns the value to use, or `null` to fall back to the defaults.                                                                                                                                                                                                                                |
| `storage`                  | A kind or a `StorageAdapter`.                                                                                                                                                                                                                                                                    |
| `cookie`                   | Cookie options for `"cookie"`.                                                                                                                                                                                                                                                                   |

The definition exposes `key`, `defaults`, `version`, `parse(raw)`, `serialize(value)` and `storage()`.

### Stores and hooks

| Export                                                                           | Purpose                                                                                                                                                                                                                                              |
| :------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createPreferencesStore(definition, { initial?, storage? })`                     | An `ExternalStore` with `update(partial \| updater)`, `reset()`; saves on every change, removes the stored value when reset, and follows other tabs or stores on the same storage while watched. Its server snapshot is `initial` (or the defaults). |
| `readPreferences(definition, raw)`                                               | Parses a raw stored value, for server code.                                                                                                                                                                                                          |
| `PreferencesProvider`                                                            | One store per provider, seeded with `initial`; nest one per definition.                                                                                                                                                                              |
| `usePreferences(definition)`                                                     | `[value, update, reset]`.                                                                                                                                                                                                                            |
| `usePreference(definition, select, isEqual?)`                                    | A slice; re-renders only when it changes.                                                                                                                                                                                                            |
| `useUserConfig(config, options?)` (`/kernel`)                                    | Registers page config at the `user` source, above what pages register.                                                                                                                                                                               |
| `readCookie(source, name)`, `serializeCookie(name, value, options)`              | Cookie helpers for strings, `Headers` and `Request`.                                                                                                                                                                                                 |
| `localStorageAdapter`, `sessionStorageAdapter`, `cookieStorage`, `memoryStorage` | Built-in adapters.                                                                                                                                                                                                                                   |

Without a provider, hooks use one shared browser store per key.

### Writing an adapter

```ts
const kvStorage: StorageAdapter = {
  get: (key) => cache.get(key) ?? null,
  set: (key, value) => void api.save(key, value),
  remove: (key) => void api.remove(key),
  watch: (key, listener) => api.onChange(key, listener),
};
```

## 5. Saved choices over page config

Pages register at the `dynamic` source; the `user` source wins over it. Combine preferences with `useUserConfig` to let a saved choice override any module:

```tsx
function UserChoices() {
  const background = usePreference(appPreferences, (value) => value.background);
  useUserConfig(background ? { background: { image: background } } : null);
  return null;
}
```

## 6. Behaviour details

- Hydration never mismatches: the server snapshot is `initial` (or the defaults), and the client switches to the stored value after hydration when they differ.
- Equal updates are ignored (shallow comparison), so nothing is written or re-rendered.
- Storage errors (private mode, full quota, blocked cookies) are ignored; the value still changes in memory.
- Parse errors are reported as warnings and fall back to the defaults.

## 7. File map

| File                                   | Responsibility                                                    |
| :------------------------------------- | :---------------------------------------------------------------- |
| `src/foundation/persist/types.ts`      | Public types.                                                     |
| `src/foundation/persist/define.ts`     | `definePreferences`: versioning, migration, defaults, validation. |
| `src/foundation/persist/storage.ts`    | Adapters and cookie helpers.                                      |
| `src/foundation/persist/store.ts`      | `createPreferencesStore`, `readPreferences`.                      |
| `src/react/preferences/index.tsx`      | `PreferencesProvider`, `usePreferences`, `usePreference`.         |
| `src/core/kernel/host/registration.ts` | `useUserConfig`.                                                  |
