import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  Dispatch,
  SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  AdvanceEntry,
  Broker,
  CottonPickingEntry,
  CropCycle,
  CropSale,
  FarmPlot,
  InputPurchase,
  KrushiShop,
  LandPrepEntry,
  Language,
  LoanEntry,
  SyncQueueItem,
  TractorOwner,
  WageEntry,
  Worker,
} from '../types/farm';

const STORAGE_KEYS = {
  LANG: 'ff_lang_v3',
  FARMS: 'ff_farms_v3',
  CYCLES: 'ff_cycles_v3',
  TRACTOR_OWNERS: 'ff_tractors_v3',
  LAND_PREP: 'ff_prep_v3',
  SHOPS: 'ff_shops_v3',
  INPUTS: 'ff_inputs_v3',
  WORKERS: 'ff_workers_v3',
  COTTON_PICKING: 'ff_cotton_v3',
  WAGES: 'ff_wages_v3',
  ADVANCES: 'ff_advances_v3',
  BROKERS: 'ff_brokers_v3',
  SALES: 'ff_sales_v3',
  LOANS: 'ff_loans_v3',
  SYNC_QUEUE: 'ff_sync_queue_v3',
  LAST_SYNC: 'ff_last_sync_v3',
  DATA_OWNER: 'ff_data_owner_v1',
};

function isUuid(val?: string | null): val is string {
  return Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getTodayIso(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Prepare a local record for Supabase upsert:
 * - drop undefined values and server-only columns (farmer_id is set by the
 *   caller, updated_at / legacy columns must not be sent back),
 * - coerce non-UUID foreign keys to null so a locally-created parent that
 *   has not synced yet does not break the insert.
 */
function sanitizePayload(
  table: string,
  record: Record<string, unknown>
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    if (key === 'farmer_id' || key === 'updated_at') continue;
    payload[key] = value;
  }
  const nullIfNotUuid = (key: string) => {
    if (key in payload) {
      payload[key] = isUuid(payload[key] as string | null) ? payload[key] : null;
    }
  };
  switch (table) {
    case 'farms_plots':
      // Legacy columns from schema.sql that the app does not manage.
      delete payload.gat_number;
      delete payload.crop_name;
      delete payload.season;
      break;
    case 'workers':
      // avatar_url was removed from the app types; never send it.
      delete payload.avatar_url;
      break;
    case 'crop_cycles':
      nullIfNotUuid('farm_id');
      break;
    case 'land_prep_entries':
      nullIfNotUuid('farm_id');
      nullIfNotUuid('crop_cycle_id');
      break;
    case 'input_purchases':
    case 'crop_sales':
      nullIfNotUuid('crop_cycle_id');
      break;
    case 'cotton_picking_entries':
      nullIfNotUuid('crop_cycle_id');
      nullIfNotUuid('worker_id');
      break;
    case 'wage_entries':
      delete payload.attendance;
      nullIfNotUuid('worker_id');
      nullIfNotUuid('plot_id');
      break;
    case 'advances':
      nullIfNotUuid('worker_id');
      break;
    case 'loans':
      nullIfNotUuid('linked_sale_id');
      break;
    default:
      break;
  }
  return payload;
}

/**
 * Merge rows pulled from Supabase with local records that have not synced
 * yet (present in the sync queue). Unsynced local edits win over the server
 * copy, unsynced local creates are kept, and records deleted offline stay
 * deleted. Local records that are neither on the server nor in the queue
 * are dropped (they were deleted elsewhere or already synced).
 */
function mergeServerWithLocal<T extends { id: string }>(
  table: string,
  serverRows: T[],
  localRows: T[],
  queue: SyncQueueItem[]
): T[] {
  const queuedUpsertIds = new Set(
    queue
      .filter((q) => q.table === table && q.action === 'upsert')
      .map((q) => String(q.payload.id))
  );
  const queuedDeleteIds = new Set(
    queue
      .filter((q) => q.table === table && q.action === 'delete')
      .map((q) => String(q.payload.id))
  );
  const localById = new Map(localRows.map((r) => [r.id, r]));
  const serverIds = new Set(serverRows.map((r) => r.id));

  const merged: T[] = [];
  // Unsynced local creates (not on the server yet) stay at the top.
  for (const local of localRows) {
    if (queuedUpsertIds.has(local.id) && !serverIds.has(local.id)) {
      merged.push(local);
    }
  }
  for (const serverRow of serverRows) {
    if (queuedDeleteIds.has(serverRow.id)) continue;
    const local = localById.get(serverRow.id);
    merged.push(local && queuedUpsertIds.has(serverRow.id) ? local : serverRow);
  }
  return merged;
}

function parseStoredArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export interface SyncError {
  table: string;
  message: string;
}

interface FarmContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;

  farms: FarmPlot[];
  cropCycles: CropCycle[];
  tractorOwners: TractorOwner[];
  landPrepEntries: LandPrepEntry[];
  shops: KrushiShop[];
  inputPurchases: InputPurchase[];
  workers: Worker[];
  cottonEntries: CottonPickingEntry[];
  wageEntries: WageEntry[];
  advances: AdvanceEntry[];
  brokers: Broker[];
  cropSales: CropSale[];
  loans: LoanEntry[];
  syncQueue: SyncQueueItem[];
  /** ISO timestamp of the last fully successful sync, or null if never. */
  lastSyncAt: string | null;
  /** Per-table errors from the most recent pull (empty when all tables OK). */
  syncErrors: SyncError[];
  session: Session | null;
  authReady: boolean;
  /** Signed-in farmer's name from profile/metadata, empty if unknown. */
  farmerName: string;

  addFarm: (data: Omit<FarmPlot, 'id' | 'created_at' | 'is_active'>) => Promise<void>;
  updateFarm: (id: string, data: Partial<Omit<FarmPlot, 'id' | 'created_at'>>) => Promise<void>;
  deleteFarm: (id: string) => Promise<void>;

  addCropCycle: (data: Omit<CropCycle, 'id' | 'created_at'>) => Promise<void>;
  updateCropCycle: (id: string, data: Partial<Omit<CropCycle, 'id' | 'created_at'>>) => Promise<void>;
  deleteCropCycle: (id: string) => Promise<void>;

  addTractorOwner: (name: string, phone?: string) => Promise<void>;
  updateTractorOwner: (id: string, data: Partial<Omit<TractorOwner, 'id'>>) => Promise<void>;
  deleteTractorOwner: (id: string) => Promise<void>;

  addLandPrepEntry: (data: Omit<LandPrepEntry, 'id' | 'created_at'>) => Promise<void>;
  updateLandPrepEntry: (id: string, data: Partial<Omit<LandPrepEntry, 'id' | 'created_at'>>) => Promise<void>;
  deleteLandPrepEntry: (id: string) => Promise<void>;

  addShop: (name: string, phone?: string, location?: string) => Promise<void>;
  updateShop: (id: string, data: Partial<Omit<KrushiShop, 'id'>>) => Promise<void>;
  deleteShop: (id: string) => Promise<void>;

  addInputPurchase: (data: Omit<InputPurchase, 'id' | 'created_at'>) => Promise<void>;
  updateInputPurchase: (id: string, data: Partial<Omit<InputPurchase, 'id' | 'created_at'>>) => Promise<void>;
  deleteInputPurchase: (id: string) => Promise<void>;

  addWorker: (data: Omit<Worker, 'id' | 'created_at' | 'is_active'>) => Promise<void>;
  updateWorker: (id: string, data: Partial<Omit<Worker, 'id' | 'created_at'>>) => Promise<void>;
  deleteWorker: (id: string) => Promise<void>;

  addCottonEntry: (data: Omit<CottonPickingEntry, 'id' | 'created_at'>) => Promise<void>;
  updateCottonEntry: (id: string, data: Partial<Omit<CottonPickingEntry, 'id' | 'created_at'>>) => Promise<void>;
  deleteCottonEntry: (id: string) => Promise<void>;

  addWageEntry: (data: Omit<WageEntry, 'id' | 'created_at'>) => Promise<void>;
  updateWageEntry: (id: string, data: Partial<Omit<WageEntry, 'id' | 'created_at'>>) => Promise<void>;
  deleteWageEntry: (id: string) => Promise<void>;

  addAdvance: (data: Omit<AdvanceEntry, 'id' | 'created_at'>) => Promise<void>;
  updateAdvance: (id: string, data: Partial<Omit<AdvanceEntry, 'id' | 'created_at'>>) => Promise<void>;
  deleteAdvance: (id: string) => Promise<void>;

  addBroker: (name: string, phone?: string, mandi?: string) => Promise<void>;
  updateBroker: (id: string, data: Partial<Omit<Broker, 'id'>>) => Promise<void>;
  deleteBroker: (id: string) => Promise<void>;

  addCropSale: (data: Omit<CropSale, 'id' | 'created_at'>) => Promise<void>;
  updateCropSale: (id: string, data: Partial<Omit<CropSale, 'id' | 'created_at'>>) => Promise<void>;
  deleteCropSale: (id: string) => Promise<void>;

  addLoan: (data: Omit<LoanEntry, 'id' | 'created_at'>) => Promise<void>;
  updateLoan: (id: string, data: Partial<Omit<LoanEntry, 'id' | 'created_at'>>) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;

  syncNow: () => Promise<{ synced: number; error?: string }>;
}

const FarmContext = createContext<FarmContextValue | null>(null);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('mr');
  const [farms, setFarms] = useState<FarmPlot[]>([]);
  const [cropCycles, setCropCycles] = useState<CropCycle[]>([]);
  const [tractorOwners, setTractorOwners] = useState<TractorOwner[]>([]);
  const [landPrepEntries, setLandPrepEntries] = useState<LandPrepEntry[]>([]);
  const [shops, setShops] = useState<KrushiShop[]>([]);
  const [inputPurchases, setInputPurchases] = useState<InputPurchase[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [cottonEntries, setCottonEntries] = useState<CottonPickingEntry[]>([]);
  const [wageEntries, setWageEntries] = useState<WageEntry[]>([]);
  const [advances, setAdvances] = useState<AdvanceEntry[]>([]);
  const [brokers, setBrokers] = useState<Broker[]>([]);
  const [cropSales, setCropSales] = useState<CropSale[]>([]);
  const [loans, setLoans] = useState<LoanEntry[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncErrors, setSyncErrors] = useState<SyncError[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [farmerName, setFarmerName] = useState<string>('');
  const [authReady, setAuthReady] = useState<boolean>(!supabase);
  const initialLoadRef = useRef<Promise<void> | null>(null);

  const persist = useCallback(async (key: string, value: unknown) => {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      const [savedLang, f, c, t, lp, s, ip, w, cp, wg, adv, b, cs, l, sq, lastSync] =
        await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.LANG),
          AsyncStorage.getItem(STORAGE_KEYS.FARMS),
          AsyncStorage.getItem(STORAGE_KEYS.CYCLES),
          AsyncStorage.getItem(STORAGE_KEYS.TRACTOR_OWNERS),
          AsyncStorage.getItem(STORAGE_KEYS.LAND_PREP),
          AsyncStorage.getItem(STORAGE_KEYS.SHOPS),
          AsyncStorage.getItem(STORAGE_KEYS.INPUTS),
          AsyncStorage.getItem(STORAGE_KEYS.WORKERS),
          AsyncStorage.getItem(STORAGE_KEYS.COTTON_PICKING),
          AsyncStorage.getItem(STORAGE_KEYS.WAGES),
          AsyncStorage.getItem(STORAGE_KEYS.ADVANCES),
          AsyncStorage.getItem(STORAGE_KEYS.BROKERS),
          AsyncStorage.getItem(STORAGE_KEYS.SALES),
          AsyncStorage.getItem(STORAGE_KEYS.LOANS),
          AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE),
          AsyncStorage.getItem(STORAGE_KEYS.LAST_SYNC),
        ]);
      if (savedLang === 'mr' || savedLang === 'en') setLangState(savedLang);

      setFarms(parseStoredArray<FarmPlot>(f));
      setCropCycles(parseStoredArray<CropCycle>(c));
      setTractorOwners(parseStoredArray<TractorOwner>(t));
      setLandPrepEntries(parseStoredArray<LandPrepEntry>(lp));
      setShops(parseStoredArray<KrushiShop>(s));
      setInputPurchases(parseStoredArray<InputPurchase>(ip));
      setWorkers(parseStoredArray<Worker>(w));
      setCottonEntries(parseStoredArray<CottonPickingEntry>(cp));
      setWageEntries(parseStoredArray<WageEntry>(wg));
      setAdvances(parseStoredArray<AdvanceEntry>(adv));
      setBrokers(parseStoredArray<Broker>(b));
      setCropSales(parseStoredArray<CropSale>(cs));
      setLoans(parseStoredArray<LoanEntry>(l));
      setSyncQueue(parseStoredArray<SyncQueueItem>(sq));
      if (lastSync) {
        try {
          const parsed = JSON.parse(lastSync);
          setLastSyncAt(typeof parsed === 'string' ? parsed : lastSync);
        } catch {
          setLastSyncAt(lastSync);
        }
      }
    } catch (err) {
      console.warn('Failed to load local data:', err);
    }
  }, []);

  useEffect(() => {
    initialLoadRef.current = Promise.resolve().then(() => loadInitialData());
  }, [loadInitialData]);

  /**
   * Pull all tables from Supabase and MERGE with unsynced local records
   * (see mergeServerWithLocal) instead of overwriting them. Per-table
   * errors are collected, exposed via syncErrors, and returned; a table
   * that fails keeps its local data untouched.
   */
  const pullFromSupabase = useCallback(
    async (uid: string, markSyncedOnSuccess = true): Promise<SyncError[]> => {
      if (!supabase) return [];
      // Never race the initial AsyncStorage load.
      if (initialLoadRef.current) {
        try {
          await initialLoadRef.current;
        } catch {
          // loadInitialData already logs; continue with what we have.
        }
      }
      const collections: {
        table: string;
        storageKey: string;
        apply: (rows: { id: string }[]) => void;
      }[] = [
        { table: 'farms_plots', storageKey: STORAGE_KEYS.FARMS, apply: (r) => setFarms(r as FarmPlot[]) },
        { table: 'crop_cycles', storageKey: STORAGE_KEYS.CYCLES, apply: (r) => setCropCycles(r as CropCycle[]) },
        { table: 'tractor_owners', storageKey: STORAGE_KEYS.TRACTOR_OWNERS, apply: (r) => setTractorOwners(r as TractorOwner[]) },
        { table: 'land_prep_entries', storageKey: STORAGE_KEYS.LAND_PREP, apply: (r) => setLandPrepEntries(r as LandPrepEntry[]) },
        { table: 'krushi_shops', storageKey: STORAGE_KEYS.SHOPS, apply: (r) => setShops(r as KrushiShop[]) },
        { table: 'input_purchases', storageKey: STORAGE_KEYS.INPUTS, apply: (r) => setInputPurchases(r as InputPurchase[]) },
        { table: 'workers', storageKey: STORAGE_KEYS.WORKERS, apply: (r) => setWorkers(r as Worker[]) },
        { table: 'cotton_picking_entries', storageKey: STORAGE_KEYS.COTTON_PICKING, apply: (r) => setCottonEntries(r as CottonPickingEntry[]) },
        { table: 'wage_entries', storageKey: STORAGE_KEYS.WAGES, apply: (r) => setWageEntries(r as WageEntry[]) },
        { table: 'advances', storageKey: STORAGE_KEYS.ADVANCES, apply: (r) => setAdvances(r as AdvanceEntry[]) },
        { table: 'brokers', storageKey: STORAGE_KEYS.BROKERS, apply: (r) => setBrokers(r as Broker[]) },
        { table: 'crop_sales', storageKey: STORAGE_KEYS.SALES, apply: (r) => setCropSales(r as CropSale[]) },
        { table: 'loans', storageKey: STORAGE_KEYS.LOANS, apply: (r) => setLoans(r as LoanEntry[]) },
      ];

      try {
        const [queueRaw, ...localRaws] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.SYNC_QUEUE),
          ...collections.map((c) => AsyncStorage.getItem(c.storageKey)),
        ]);
        const queue = parseStoredArray<SyncQueueItem>(queueRaw);

        const results = await Promise.all(
          collections.map((c) =>
            supabase!
              .from(c.table)
              .select('*')
              .eq('farmer_id', uid)
              .order('created_at', { ascending: false })
          )
        );

        const errors: SyncError[] = [];
        results.forEach((result, i) => {
          const collection = collections[i];
          if (result.error) {
            errors.push({ table: collection.table, message: result.error.message });
            return; // keep local data for this table as-is
          }
          const localRows = parseStoredArray<{ id: string }>(localRaws[i]);
          const merged = mergeServerWithLocal(
            collection.table,
            (result.data ?? []) as { id: string }[],
            localRows,
            queue
          );
          collection.apply(merged);
          persist(collection.storageKey, merged);
        });

        setSyncErrors(errors);
        if (errors.length === 0 && markSyncedOnSuccess) {
          const now = new Date().toISOString();
          setLastSyncAt(now);
          persist(STORAGE_KEYS.LAST_SYNC, now);
        }
        return errors;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('Supabase fetch failed:', err);
        const errors = [{ table: 'sync', message }];
        setSyncErrors(errors);
        return errors;
      }
    },
    [persist]
  );

  useEffect(() => {
    if (!supabase) return;
    const handleSession = async (nextSession: Session | null) => {
      setSession(nextSession);
      const uid = nextSession?.user?.id;
      if (!uid) {
        setFarmerName('');
        return;
      }
      const metaName = nextSession.user.user_metadata?.full_name;
      setFarmerName(typeof metaName === 'string' ? metaName.trim() : '');

      // Local records belong to one farmer. If a different farmer signs
      // in on this phone, clear the previous farmer's local data and
      // sync queue first so it can never show up or upload under the
      // new farmer's account.
      try {
        const owner = await AsyncStorage.getItem(STORAGE_KEYS.DATA_OWNER);
        if (owner && owner !== uid) {
          const entityKeys = [
            STORAGE_KEYS.FARMS, STORAGE_KEYS.CYCLES, STORAGE_KEYS.TRACTOR_OWNERS,
            STORAGE_KEYS.LAND_PREP, STORAGE_KEYS.SHOPS, STORAGE_KEYS.INPUTS,
            STORAGE_KEYS.WORKERS, STORAGE_KEYS.COTTON_PICKING, STORAGE_KEYS.WAGES,
            STORAGE_KEYS.ADVANCES, STORAGE_KEYS.BROKERS, STORAGE_KEYS.SALES,
            STORAGE_KEYS.LOANS, STORAGE_KEYS.SYNC_QUEUE, STORAGE_KEYS.LAST_SYNC,
          ];
          await AsyncStorage.multiRemove(entityKeys);
          setFarms([]); setCropCycles([]); setTractorOwners([]);
          setLandPrepEntries([]); setShops([]); setInputPurchases([]);
          setWorkers([]); setCottonEntries([]); setWageEntries([]);
          setAdvances([]); setBrokers([]); setCropSales([]); setLoans([]);
          setSyncQueue([]); setLastSyncAt(null); setSyncErrors([]);
        }
        await AsyncStorage.setItem(STORAGE_KEYS.DATA_OWNER, uid);
      } catch (err) {
        console.warn('Data owner check failed:', err);
      }

      // Make sure the farmer profile row exists (new sign-ups, including
      // email-confirmation flow where the first login comes later).
      // ignoreDuplicates keeps an existing profile untouched.
      try {
        const meta = nextSession.user.user_metadata ?? {};
        const { error: profileError } = await supabase!.from('profiles').upsert(
          {
            id: uid,
            full_name: typeof meta.full_name === 'string' ? meta.full_name : '',
            village: typeof meta.village === 'string' ? meta.village : '',
            phone: typeof meta.phone === 'string' ? meta.phone : '',
            preferred_lang: meta.preferred_lang === 'en' ? 'en' : 'mr',
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (profileError) console.warn('Profile ensure failed:', profileError.message);
        // Prefer the saved profile name (covers older accounts whose
        // auth metadata has no name).
        const { data: profile } = await supabase!
          .from('profiles')
          .select('full_name')
          .eq('id', uid)
          .maybeSingle();
        if (profile?.full_name?.trim()) setFarmerName(profile.full_name.trim());
      } catch (err) {
        console.warn('Profile ensure failed:', err);
      }

      await pullFromSupabase(uid);
    };
    supabase.auth.getSession().then(({ data }) => {
      handleSession(data.session ?? null);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      handleSession(nextSession);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [pullFromSupabase]);

  const enqueueSync = useCallback(
    (table: string, action: 'upsert' | 'delete', payload: Record<string, unknown>) => {
      const item: SyncQueueItem = {
        id: generateUuid(),
        table,
        action,
        payload: action === 'upsert' ? sanitizePayload(table, payload) : payload,
        created_at: new Date().toISOString(),
      };
      setSyncQueue((prev) => {
        // Keep only the latest queued action per record: an edit replaces a
        // queued create/edit, a delete replaces a queued upsert, etc.
        const next = [
          ...prev.filter(
            (q) => !(q.table === table && String(q.payload.id) === String(payload.id))
          ),
          item,
        ];
        persist(STORAGE_KEYS.SYNC_QUEUE, next);
        return next;
      });
    },
    [persist]
  );

  const clearQueued = useCallback(
    (table: string, id: string) => {
      setSyncQueue((prev) => {
        const next = prev.filter(
          (q) => !(q.table === table && String(q.payload.id) === id)
        );
        if (next.length !== prev.length) persist(STORAGE_KEYS.SYNC_QUEUE, next);
        return next;
      });
    },
    [persist]
  );

  const pushToSupabase = useCallback(
    async (table: string, action: 'upsert' | 'delete', payload: Record<string, unknown>) => {
      if (!supabase) {
        enqueueSync(table, action, payload);
        return;
      }
      let uid = session?.user?.id;
      if (!uid) {
        const { data } = await supabase.auth.getSession();
        uid = data.session?.user?.id;
      }
      if (!uid) {
        enqueueSync(table, action, payload);
        Alert.alert(
          'Supabase Sign-In Required',
          'Open Settings -> Supabase Account to sign in so records save directly to the database.'
        );
        return;
      }
      try {
        if (action === 'delete') {
          const { error } = await supabase
            .from(table)
            .delete()
            .eq('id', String(payload.id))
            .eq('farmer_id', uid);
          if (error) {
            console.warn(`Supabase delete error (${table}):`, error.message);
            Alert.alert('Supabase Error', `${table}: ${error.message}`);
            enqueueSync(table, action, payload);
          } else {
            clearQueued(table, String(payload.id));
          }
        } else {
          const { error } = await supabase
            .from(table)
            .upsert({ ...sanitizePayload(table, payload), farmer_id: uid });
          if (error) {
            console.warn(`Supabase upsert error (${table}):`, error.message);
            Alert.alert('Supabase Error', `${table}: ${error.message}`);
            enqueueSync(table, action, payload);
          } else {
            clearQueued(table, String(payload.id));
          }
        }
      } catch (err) {
        console.warn(`Supabase exception (${table}):`, err);
        enqueueSync(table, action, payload);
      }
    },
    [clearQueued, enqueueSync, session]
  );

  const syncNow = useCallback(async (): Promise<{ synced: number; error?: string }> => {
    if (!supabase || !session?.user?.id) {
      return { synced: 0, error: 'Sign in on the Sync screen to sync with Supabase.' };
    }
    const uid = session.user.id;
    let synced = 0;
    const remaining: SyncQueueItem[] = [];

    // Collapse any duplicate queued actions for the same record (last wins),
    // e.g. queues saved by older app versions.
    const latestByRecord = new Map<string, SyncQueueItem>();
    for (const item of syncQueue) {
      latestByRecord.set(`${item.table}:${String(item.payload.id)}`, item);
    }

    for (const item of latestByRecord.values()) {
      try {
        if (item.action === 'delete') {
          const { error } = await supabase
            .from(item.table)
            .delete()
            .eq('id', String(item.payload.id))
            .eq('farmer_id', uid);
          if (error) remaining.push(item);
          else synced += 1;
        } else {
          const { error } = await supabase
            .from(item.table)
            .upsert({ ...sanitizePayload(item.table, item.payload), farmer_id: uid });
          if (error) remaining.push(item);
          else synced += 1;
        }
      } catch {
        remaining.push(item);
      }
    }

    setSyncQueue(remaining);
    persist(STORAGE_KEYS.SYNC_QUEUE, remaining);
    // Only stamp "last sync" when the queue fully drained AND the pull is clean.
    const pullErrors = await pullFromSupabase(uid, remaining.length === 0);

    const problems: string[] = [];
    if (remaining.length > 0) {
      problems.push(`${remaining.length} item(s) could not sync yet.`);
    }
    if (pullErrors.length > 0) {
      problems.push(
        `Could not refresh: ${pullErrors.map((e) => `${e.table} (${e.message})`).join(', ')}`
      );
    }
    return {
      synced,
      error: problems.length > 0 ? problems.join(' ') : undefined,
    };
  }, [persist, pullFromSupabase, session, syncQueue]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    AsyncStorage.setItem(STORAGE_KEYS.LANG, next).catch(() => {});
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'mr' ? 'en' : 'mr');
  }, [lang, setLang]);

  // ---- Generic local + sync helpers shared by every entity ----

  const saveRecord = useCallback(
    async <T extends { id: string },>(
      table: string,
      setter: Dispatch<SetStateAction<T[]>>,
      storageKey: string,
      record: T
    ) => {
      setter((prev) => {
        const exists = prev.some((item) => item.id === record.id);
        const next = exists
          ? prev.map((item) => (item.id === record.id ? record : item))
          : [record, ...prev];
        persist(storageKey, next);
        return next;
      });
      await pushToSupabase(table, 'upsert', record as unknown as Record<string, unknown>);
    },
    [persist, pushToSupabase]
  );

  const updateRecord = useCallback(
    async <T extends { id: string },>(
      table: string,
      setter: Dispatch<SetStateAction<T[]>>,
      storageKey: string,
      current: T[],
      id: string,
      patch: Partial<T>,
      transform?: (merged: T) => T
    ) => {
      const existing = current.find((item) => item.id === id);
      if (!existing) return;
      const merged = transform
        ? transform({ ...existing, ...patch, id })
        : { ...existing, ...patch, id };
      await saveRecord(table, setter, storageKey, merged);
    },
    [saveRecord]
  );

  const deleteRecord = useCallback(
    async <T extends { id: string },>(
      table: string,
      setter: Dispatch<SetStateAction<T[]>>,
      storageKey: string,
      id: string
    ) => {
      setter((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persist(storageKey, next);
        return next;
      });
      await pushToSupabase(table, 'delete', { id });
    },
    [persist, pushToSupabase]
  );

  const withRentDue = (farm: FarmPlot): FarmPlot => ({
    ...farm,
    rent_due_amount:
      farm.farm_type === 'rented'
        ? Math.max(0, (farm.yearly_rent_amount || 0) - (farm.paid_rent_amount || 0))
        : 0,
  });

  // ---- Farms ----
  const addFarm = useCallback(
    async (data: Omit<FarmPlot, 'id' | 'created_at' | 'is_active'>) => {
      const newFarm = withRentDue({
        ...data,
        id: generateUuid(),
        is_active: true,
        created_at: new Date().toISOString(),
      });
      await saveRecord('farms_plots', setFarms, STORAGE_KEYS.FARMS, newFarm);
    },
    [saveRecord]
  );
  const updateFarm = useCallback(
    async (id: string, data: Partial<Omit<FarmPlot, 'id' | 'created_at'>>) => {
      await updateRecord('farms_plots', setFarms, STORAGE_KEYS.FARMS, farms, id, data, withRentDue);
    },
    [farms, updateRecord]
  );
  const deleteFarm = useCallback(
    async (id: string) => {
      await deleteRecord('farms_plots', setFarms, STORAGE_KEYS.FARMS, id);
    },
    [deleteRecord]
  );

  // ---- Crop cycles ----
  const addCropCycle = useCallback(
    async (data: Omit<CropCycle, 'id' | 'created_at'>) => {
      const newCycle: CropCycle = {
        harvested_qty_quintals: 0,
        sold_qty_quintals: 0,
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('crop_cycles', setCropCycles, STORAGE_KEYS.CYCLES, newCycle);
    },
    [saveRecord]
  );
  const updateCropCycle = useCallback(
    async (id: string, data: Partial<Omit<CropCycle, 'id' | 'created_at'>>) => {
      await updateRecord('crop_cycles', setCropCycles, STORAGE_KEYS.CYCLES, cropCycles, id, data);
    },
    [cropCycles, updateRecord]
  );
  const deleteCropCycle = useCallback(
    async (id: string) => {
      await deleteRecord('crop_cycles', setCropCycles, STORAGE_KEYS.CYCLES, id);
    },
    [deleteRecord]
  );

  // ---- Tractor owners ----
  const addTractorOwner = useCallback(
    async (name: string, phone: string = '') => {
      const newOwner: TractorOwner = { id: generateUuid(), name: name.trim(), phone: phone.trim() };
      await saveRecord('tractor_owners', setTractorOwners, STORAGE_KEYS.TRACTOR_OWNERS, newOwner);
    },
    [saveRecord]
  );
  const updateTractorOwner = useCallback(
    async (id: string, data: Partial<Omit<TractorOwner, 'id'>>) => {
      await updateRecord('tractor_owners', setTractorOwners, STORAGE_KEYS.TRACTOR_OWNERS, tractorOwners, id, data);
    },
    [tractorOwners, updateRecord]
  );
  const deleteTractorOwner = useCallback(
    async (id: string) => {
      await deleteRecord('tractor_owners', setTractorOwners, STORAGE_KEYS.TRACTOR_OWNERS, id);
    },
    [deleteRecord]
  );

  // ---- Land prep ----
  const addLandPrepEntry = useCallback(
    async (data: Omit<LandPrepEntry, 'id' | 'created_at'>) => {
      const newEntry: LandPrepEntry = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('land_prep_entries', setLandPrepEntries, STORAGE_KEYS.LAND_PREP, newEntry);
    },
    [saveRecord]
  );
  const updateLandPrepEntry = useCallback(
    async (id: string, data: Partial<Omit<LandPrepEntry, 'id' | 'created_at'>>) => {
      await updateRecord('land_prep_entries', setLandPrepEntries, STORAGE_KEYS.LAND_PREP, landPrepEntries, id, data);
    },
    [landPrepEntries, updateRecord]
  );
  const deleteLandPrepEntry = useCallback(
    async (id: string) => {
      await deleteRecord('land_prep_entries', setLandPrepEntries, STORAGE_KEYS.LAND_PREP, id);
    },
    [deleteRecord]
  );

  // ---- Shops ----
  const addShop = useCallback(
    async (name: string, phone: string = '', location: string = '') => {
      const newShop: KrushiShop = {
        id: generateUuid(),
        name: name.trim(),
        phone: phone.trim(),
        location: location.trim(),
      };
      await saveRecord('krushi_shops', setShops, STORAGE_KEYS.SHOPS, newShop);
    },
    [saveRecord]
  );
  const updateShop = useCallback(
    async (id: string, data: Partial<Omit<KrushiShop, 'id'>>) => {
      await updateRecord('krushi_shops', setShops, STORAGE_KEYS.SHOPS, shops, id, data);
    },
    [shops, updateRecord]
  );
  const deleteShop = useCallback(
    async (id: string) => {
      await deleteRecord('krushi_shops', setShops, STORAGE_KEYS.SHOPS, id);
    },
    [deleteRecord]
  );

  // ---- Input purchases ----
  const addInputPurchase = useCallback(
    async (data: Omit<InputPurchase, 'id' | 'created_at'>) => {
      const newEntry: InputPurchase = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('input_purchases', setInputPurchases, STORAGE_KEYS.INPUTS, newEntry);
    },
    [saveRecord]
  );
  const updateInputPurchase = useCallback(
    async (id: string, data: Partial<Omit<InputPurchase, 'id' | 'created_at'>>) => {
      await updateRecord('input_purchases', setInputPurchases, STORAGE_KEYS.INPUTS, inputPurchases, id, data);
    },
    [inputPurchases, updateRecord]
  );
  const deleteInputPurchase = useCallback(
    async (id: string) => {
      await deleteRecord('input_purchases', setInputPurchases, STORAGE_KEYS.INPUTS, id);
    },
    [deleteRecord]
  );

  // ---- Workers ----
  const addWorker = useCallback(
    async (data: Omit<Worker, 'id' | 'created_at' | 'is_active'>) => {
      const newWorker: Worker = {
        ...data,
        id: generateUuid(),
        is_active: true,
        created_at: new Date().toISOString(),
      };
      await saveRecord('workers', setWorkers, STORAGE_KEYS.WORKERS, newWorker);
    },
    [saveRecord]
  );
  const updateWorker = useCallback(
    async (id: string, data: Partial<Omit<Worker, 'id' | 'created_at'>>) => {
      await updateRecord('workers', setWorkers, STORAGE_KEYS.WORKERS, workers, id, data);
    },
    [workers, updateRecord]
  );
  const deleteWorker = useCallback(
    async (id: string) => {
      await deleteRecord('workers', setWorkers, STORAGE_KEYS.WORKERS, id);
    },
    [deleteRecord]
  );

  // ---- Cotton picking ----
  const addCottonEntry = useCallback(
    async (data: Omit<CottonPickingEntry, 'id' | 'created_at'>) => {
      const newEntry: CottonPickingEntry = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('cotton_picking_entries', setCottonEntries, STORAGE_KEYS.COTTON_PICKING, newEntry);
    },
    [saveRecord]
  );
  const updateCottonEntry = useCallback(
    async (id: string, data: Partial<Omit<CottonPickingEntry, 'id' | 'created_at'>>) => {
      await updateRecord('cotton_picking_entries', setCottonEntries, STORAGE_KEYS.COTTON_PICKING, cottonEntries, id, data);
    },
    [cottonEntries, updateRecord]
  );
  const deleteCottonEntry = useCallback(
    async (id: string) => {
      await deleteRecord('cotton_picking_entries', setCottonEntries, STORAGE_KEYS.COTTON_PICKING, id);
    },
    [deleteRecord]
  );

  // ---- Wage entries ----
  const addWageEntry = useCallback(
    async (data: Omit<WageEntry, 'id' | 'created_at'>) => {
      const newEntry: WageEntry = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('wage_entries', setWageEntries, STORAGE_KEYS.WAGES, newEntry);
    },
    [saveRecord]
  );
  const updateWageEntry = useCallback(
    async (id: string, data: Partial<Omit<WageEntry, 'id' | 'created_at'>>) => {
      await updateRecord('wage_entries', setWageEntries, STORAGE_KEYS.WAGES, wageEntries, id, data);
    },
    [wageEntries, updateRecord]
  );
  const deleteWageEntry = useCallback(
    async (id: string) => {
      await deleteRecord('wage_entries', setWageEntries, STORAGE_KEYS.WAGES, id);
    },
    [deleteRecord]
  );

  // ---- Advances ----
  const addAdvance = useCallback(
    async (data: Omit<AdvanceEntry, 'id' | 'created_at'>) => {
      const newAdv: AdvanceEntry = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('advances', setAdvances, STORAGE_KEYS.ADVANCES, newAdv);
    },
    [saveRecord]
  );
  const updateAdvance = useCallback(
    async (id: string, data: Partial<Omit<AdvanceEntry, 'id' | 'created_at'>>) => {
      await updateRecord('advances', setAdvances, STORAGE_KEYS.ADVANCES, advances, id, data);
    },
    [advances, updateRecord]
  );
  const deleteAdvance = useCallback(
    async (id: string) => {
      await deleteRecord('advances', setAdvances, STORAGE_KEYS.ADVANCES, id);
    },
    [deleteRecord]
  );

  // ---- Brokers ----
  const addBroker = useCallback(
    async (name: string, phone: string = '', mandi: string = '') => {
      const newBroker: Broker = {
        id: generateUuid(),
        name: name.trim(),
        phone: phone.trim(),
        mandi_name: mandi.trim(),
      };
      await saveRecord('brokers', setBrokers, STORAGE_KEYS.BROKERS, newBroker);
    },
    [saveRecord]
  );
  const updateBroker = useCallback(
    async (id: string, data: Partial<Omit<Broker, 'id'>>) => {
      await updateRecord('brokers', setBrokers, STORAGE_KEYS.BROKERS, brokers, id, data);
    },
    [brokers, updateRecord]
  );
  const deleteBroker = useCallback(
    async (id: string) => {
      await deleteRecord('brokers', setBrokers, STORAGE_KEYS.BROKERS, id);
    },
    [deleteRecord]
  );

  // ---- Crop sales ----
  const addCropSale = useCallback(
    async (data: Omit<CropSale, 'id' | 'created_at'>) => {
      const newSale: CropSale = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('crop_sales', setCropSales, STORAGE_KEYS.SALES, newSale);
    },
    [saveRecord]
  );
  const updateCropSale = useCallback(
    async (id: string, data: Partial<Omit<CropSale, 'id' | 'created_at'>>) => {
      await updateRecord('crop_sales', setCropSales, STORAGE_KEYS.SALES, cropSales, id, data);
    },
    [cropSales, updateRecord]
  );
  const deleteCropSale = useCallback(
    async (id: string) => {
      await deleteRecord('crop_sales', setCropSales, STORAGE_KEYS.SALES, id);
    },
    [deleteRecord]
  );

  // ---- Loans ----
  const addLoan = useCallback(
    async (data: Omit<LoanEntry, 'id' | 'created_at'>) => {
      const newLoan: LoanEntry = {
        ...data,
        id: generateUuid(),
        created_at: new Date().toISOString(),
      };
      await saveRecord('loans', setLoans, STORAGE_KEYS.LOANS, newLoan);
    },
    [saveRecord]
  );
  const updateLoan = useCallback(
    async (id: string, data: Partial<Omit<LoanEntry, 'id' | 'created_at'>>) => {
      await updateRecord('loans', setLoans, STORAGE_KEYS.LOANS, loans, id, data);
    },
    [loans, updateRecord]
  );
  const deleteLoan = useCallback(
    async (id: string) => {
      await deleteRecord('loans', setLoans, STORAGE_KEYS.LOANS, id);
    },
    [deleteRecord]
  );

  return (
    <FarmContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        farms,
        cropCycles,
        tractorOwners,
        landPrepEntries,
        shops,
        inputPurchases,
        workers,
        cottonEntries,
        wageEntries,
        advances,
        brokers,
        cropSales,
        loans,
        syncQueue,
        lastSyncAt,
        syncErrors,
        session,
        authReady,
        farmerName,
        addFarm,
        updateFarm,
        deleteFarm,
        addCropCycle,
        updateCropCycle,
        deleteCropCycle,
        addTractorOwner,
        updateTractorOwner,
        deleteTractorOwner,
        addLandPrepEntry,
        updateLandPrepEntry,
        deleteLandPrepEntry,
        addShop,
        updateShop,
        deleteShop,
        addInputPurchase,
        updateInputPurchase,
        deleteInputPurchase,
        addWorker,
        updateWorker,
        deleteWorker,
        addCottonEntry,
        updateCottonEntry,
        deleteCottonEntry,
        addWageEntry,
        updateWageEntry,
        deleteWageEntry,
        addAdvance,
        updateAdvance,
        deleteAdvance,
        addBroker,
        updateBroker,
        deleteBroker,
        addCropSale,
        updateCropSale,
        deleteCropSale,
        addLoan,
        updateLoan,
        deleteLoan,
        syncNow,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm(): FarmContextValue {
  const ctx = useContext(FarmContext);
  if (!ctx) throw new Error('useFarm must be used inside FarmProvider');
  return ctx;
}
