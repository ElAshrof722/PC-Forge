import { useState, useEffect } from 'react';
import { Product, Order } from './types';

// Helper for API calls
async function apiFetch(path: string, options?: RequestInit) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || `HTTP error! status: ${response.status}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

// Hooks for data
export function useProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await apiFetch('/api/products');
        setProducts(data);
      } catch (e) {
        console.error("Failed to load products", e);
      } finally {
        setLoading(false);
      }
    };
    load();
    // Poll every 5s to simulate real-time for test
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  return { products, loading };
}

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await apiFetch('/api/orders');
        setOrders(data);
      } catch (e) {
        console.error("Failed to load orders", e);
      } finally {
        setLoading(false);
      }
    };
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  return { orders, loading };
}

// Product operations
export async function addProduct(productData: Omit<Product, 'id'>) {
  return apiFetch('/api/products', {
    method: 'POST',
    body: JSON.stringify(productData),
  });
}

export async function updateProduct(id: string, productData: Partial<Omit<Product, 'id'>>) {
  return apiFetch(`/api/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(productData),
  });
}

export async function deleteProduct(id: string) {
  return apiFetch(`/api/products/${id}`, {
    method: 'DELETE',
  });
}

// Order operation
export async function placeOrder(items: Omit<Order['items'][0], 'name'>[], productsDict: Record<string, Product>) {
  // In our new backend, we just send the items and userId
  return apiFetch('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      items,
      userId: 'test-user-postman'
    }),
  });
}
