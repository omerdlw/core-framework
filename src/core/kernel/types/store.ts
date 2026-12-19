import type { AnyCoreModule } from "./modules";
import type {
  RegisterOperation,
  RegistrationHandle,
  RegistryMetadata,
  RegistrySchema,
  RegistrySourceOrOptions,
} from "./registry";

export type RegistryTypeKey = keyof RegistrySchema & string;

export type RegistryRegisterFn = <
  K extends RegistryTypeKey = RegistryTypeKey,
  T = RegistrySchema[K],
>(
  type: K,
  key: string,
  item: T,
  sourceOrOptions?: RegistrySourceOrOptions,
  optionsArg?: RegistryMetadata,
) => RegistrationHandle<T>;

export type RegistryUnregisterFn = <
  K extends RegistryTypeKey = RegistryTypeKey,
>(
  type: K,
  key: string,
  sourceOrOptions?: RegistrySourceOrOptions,
) => void;

export interface RegistryQueue {
  register: RegistryRegisterFn;
  unregister: RegistryUnregisterFn;
}

export interface RegistryCleanupTimer {
  cancelled: boolean;
  timerId: ReturnType<typeof setTimeout> | null;
}

export interface RegistryApplyContext extends RegistryQueue {
  batch: (executor: (queue: RegistryQueue) => void) => number;
  cleanupScope: Map<string, RegistryCleanupTimer>;
  instanceId: string;
  modules?: readonly AnyCoreModule[];
  pathname: string;
}

export interface RegistryTransactionResult {
  applied?: number;
  queued?: number;
  status: "open" | "committed" | "rolled-back";
  traceId: string;
}

export interface RegistryTransactionRef {
  index: number;
  status: "open" | "committed" | "rolled-back" | "queued";
  traceId: string;
}

export interface RegistryTransactionQueue {
  register: (
    type: string,
    key: string,
    value: unknown,
    sourceOrOptions?: RegistrySourceOrOptions,
    optionsArg?: RegistryMetadata,
  ) => RegistryTransactionRef;
  unregister: (
    type: string,
    key: string,
    sourceOrOptions?: RegistrySourceOrOptions,
  ) => RegistryTransactionRef;
}

export interface RegistryStore {
  batch: (executor: (queue: RegistryQueue) => void) => number;
  dispose: (operation: RegisterOperation, reason?: string) => boolean;
  getEntriesSnapshot: <
    K extends RegistryTypeKey = RegistryTypeKey,
    T = RegistrySchema[K],
  >(
    type: K,
    scope?: string | null,
  ) => Record<string, T>;
  getSnapshot: <
    K extends RegistryTypeKey = RegistryTypeKey,
    T = RegistrySchema[K],
  >(
    type: K,
    key: string,
    scope?: string | null,
  ) => T | undefined;
  isCurrent: (operation: RegisterOperation) => boolean;
  register: RegistryRegisterFn;
  subscribe: <K extends RegistryTypeKey = RegistryTypeKey>(
    type: K,
    key: string | null | undefined,
    listener: () => void,
  ) => () => void;
  transaction: (
    executor: (tx: RegistryTransactionQueue) => void,
    metadata?: RegistryMetadata,
  ) => RegistryTransactionResult;
  unregister: RegistryUnregisterFn;
}
