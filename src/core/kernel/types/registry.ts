export type AnyFunction = (...args: unknown[]) => unknown;

export interface AppRegistryEntry<T = unknown> {
  type: string;
  items: Record<string, T>;
  instanceId?: string;
  options?: RegistryMetadata;
  source?: string;
}

export type RegistrySource = "static" | "dynamic" | "user" | (string & {});

export type RegistryLifecycle =
  "immediate" | "graceful" | "persistent" | "route";

export type RegistryValidationMode = "warn" | "strict";

export type RegistryScopeKind =
  "app" | "session" | "route" | "instance" | "workspace";

export interface RegistryMetadata {
  cleanup?: RegistryLifecycle;
  cleanupDelayMs?: number | null;
  instanceId?: string | null;
  lifecycle?: RegistryLifecycle;
  priority?: number;
  source?: string;
  scope?: string;
  validation?: RegistryValidationMode;
}

type RegistryKeyPolicy = "singleton" | "named" | "path" | "route";

export interface RegistryDefinition<TValue = unknown> {
  keyPolicy: RegistryKeyPolicy;
  lifecycle: RegistryLifecycle;
  cleanupDelayMs?: number | null;
  singletonKey?: string;
  reservedKeys?: readonly string[];
  valueKind?: "object" | "component";
  merge?(valuesLowToHigh: TValue[]): TValue;
  validate?(value: unknown): ValidationResult;
}

export interface RegistryDefinitions {
  get(type: string): RegistryDefinition | undefined;
  keys(): Iterable<string>;
}

export interface ValidationResult {
  valid: boolean;
  issues: string[];
  reason?: string;
}

export interface SourceRecord<T = unknown> {
  updatedAt: number;
  sequence: number;
  instanceId: string | null;
  priority: number;
  source: string;
  scope: string;
  value: T;
}

export interface RegisterOperation<T = unknown> {
  kind: "register";
  validation?: RegistryValidationMode;
  source: string;
  scope: string;
  record: SourceRecord<T>;
  instanceId: string | null;
  type: string;
  key: string;
}

export interface UnregisterOperation {
  kind: "unregister";
  instanceId: string | null;
  scope: string | null;
  source: string;
  type: string;
  key: string;
}

export type RegistryOperation = RegisterOperation | UnregisterOperation;

export interface RegistrationHandle<T = unknown> {
  (reason?: string): boolean;
  active: boolean;
  dispose: (reason?: string) => boolean;
  instanceId: string | null;
  key: string;
  priority: number;
  reason?: string;
  source: string;
  status: "active" | "disposed" | "superseded" | "rejected" | "ignored";
  type: string;
  update: (value: T, options?: RegistryMetadata) => RegistrationHandle<T>;
  updatedAt: number;
  validation: string;
}

// eslint-disable-next-line @typescript-eslint/consistent-indexed-object-style -- module augmentation point; a type alias cannot be merged
export interface RegistrySchema {
  [key: string]: unknown;
}

export interface NormalizedRegistryMetadata {
  cleanupDelayMs: number | null;
  lifecycle: RegistryLifecycle | null;
  priority: number | null;
  registerOptions: RegistryMetadata;
  scope?: string;
  source: string;
  validation?: RegistryValidationMode;
}

export type RegistryEntryRecords = Record<string, unknown>;

export type RegistryState = Record<
  string,
  Record<string, RegistryEntryRecords>
>;

export type RegistrySourceOrOptions = string | RegistryMetadata;

export type {
  RegistryQueue,
  RegistryCleanupTimer,
  RegistryApplyContext,
  RegistryTransactionResult,
  RegistryTransactionRef,
  RegistryTransactionQueue,
  RegistryStore,
} from "./store";
export type {
  PageOptions,
  PageConfig,
  PageController,
  RegistrationEntry,
  StableFunctionEntry,
  PageControllerStore,
} from "./page";
export type {
  CoreModules,
  ModuleId,
  ModuleRuntime,
  PageRegistration,
  ModulePageContext,
  PageModuleApi,
  CoreModule,
  AnyCoreModule,
  ModuleRuntimeOf,
  ModuleStateOf,
  PageModules,
} from "./modules";
