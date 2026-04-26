import { useCallback, useEffect, useRef, useState } from 'react';
import { Product, Order } from './types';

// ----------------------------------------------------------------------
// Tiny pub/sub so mutations can invalidate every mounted hook instantly.
// If no consumers are mounted when a mutation resolves, the signal is
// dropped — that's fine, because the next mount triggers a fresh fetch
// anyway. Don't add a "missed invalidation cache" without a real reason.
// ----------------------------------------------------------------------
type Channel = 'products' | 'orders';
const listeners: Record<Channel, Set<() => void>> = {
  products: new Set(),
  orders: new Set(),
};

function subscribe(channel: Channel, fn: () => void): () => void {
  listeners[channel].add(fn);
  return () => {
    listeners[channel].delete(fn);
  };
}

function invalidate(channel: Channel): void {
  for (const fn of listeners[channel]) fn();
}

// ----------------------------------------------------------------------
// Fetch helper with AbortController support and structured errors.
// ----------------------------------------------------------------------
async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  signal?: AbortSignal
): Promise<T | null> {
  const response = await fetch(path, {
    ...options,
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }
  if (response.status === 204) return null;
  return (await response.json()) as T;
}

// ----------------------------------------------------------------------
// Hook factory: shared logic for "fetch on mount + invalidate-driven
// refetch + lightweight visibility/focus refresh".
// ----------------------------------------------------------------------

interface ResourceState<T> {
  data: T;
  loading: boolean;       // true ONLY for the initial fetch
  refreshing: boolean;    // true for any subsequent fetch
  error: string | null;
  refetch: () => Promise<void>;
}

function useResource<T>(channel: Channel, path: string, initial: T): ResourceState<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const myId = ++requestIdRef.current;

    if (hasLoadedRef.current) setRefreshing(true);

    try {
      const result = await apiFetch<T>(path, {}, controller.signal);
      // Drop stale resolutions: only the latest in-flight request may write.
      if (myId !== requestIdRef.current) return;
      setData((result ?? initial) as T);
      setError(null);
    } catch (e) {
      if (myId !== requestIdRef.current) return;
      if (e instanceof DOMException && e.name === 'AbortError') return;
      const message = e instanceof Error ? e.message : 'Failed to load';
      console.error(`[data] ${path} failed:`, e);
      setError(message);
    } finally {
      if (myId === requestIdRef.current) {
        if (!hasLoadedRef.current) {
          hasLoadedRef.current = true;
          setLoading(false);
        }
        setRefreshing(false);
      }
    }
    // `initial` is the empty seed; safe to omit from deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    void load();
    const unsubscribe = subscribe(channel, () => void load());

    // Refresh when the tab becomes visible or the window regains focus.
    // Cheaper and snappier than continuous polling.
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    const onFocus = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      abortRef.current?.abort();
    };
  }, [channel, load]);

  return { data, loading, refreshing, error, refetch: load };
}

// ----------------------------------------------------------------------
// Public hooks
// ----------------------------------------------------------------------
export function useProducts() {
  const { data, loading, refreshing, error, refetch } = useResource<Product[]>(
    'products',
    '/api/products',
    []
  );
  return { products: data, loading, refreshing, error, refetch };
}

export function useOrders() {
  const { data, loading, refreshing, error, refetch } = useResource<Order[]>(
    'orders',
    '/api/orders',
    []
  );
  return { orders: data, loading, refreshing, error, refetch };
}

// ----------------------------------------------------------------------
// Mutations — each one invalidates the relevant channel(s) so all
// mounted consumers refetch immediately.
// ----------------------------------------------------------------------
export async function addProduct(productData: Omit<Product, 'id'>): Promise<Product | null> {
  const created = await apiFetch<Product>('/api/products', {
    method: 'POST',
    body: JSON.stringify(productData),
  });
  invalidate('products');
  return created;
}

export async function updateProduct(
  id: string,
  productData: Partial<Omit<Product, 'id'>>
): Promise<Product | null> {
  const updated = await apiFetch<Product>(`/api/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(productData),
  });
  invalidate('products');
  return updated;
}

export async function deleteProduct(id: string): Promise<void> {
  await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
  invalidate('products');
}

export async function placeOrder(
  items: { productId: string; quantity: number }[],
  userId?: string
): Promise<Order | null> {
  const created = await apiFetch<Order>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      items,
      userId: userId ?? 'guest',
    }),
  });
  // Order placement also decrements stock — refresh both lists.
  invalidate('orders');
  invalidate('products');
  return created;
}
