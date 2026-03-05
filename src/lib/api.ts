const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const MSG_SERVIDOR =
  "No se pudo conectar con el servidor. Comprueba que el backend esté en ejecución (cd backend && npm run dev).";

const TOKEN_KEY = "punto_venta_token";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function headers(includeAuth = true): HeadersInit {
  const h: HeadersInit = { "Content-Type": "application/json" };
  const token = includeAuth ? getToken() : null;
  if (token) (h as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  return h;
}

function wrapNetworkError<T>(p: Promise<T>): Promise<T> {
  return p.catch((e: unknown) => {
    if (e instanceof TypeError && (e.message === "Failed to fetch" || e.message.includes("fetch"))) {
      throw new Error(MSG_SERVIDOR);
    }
    throw e;
  });
}

// --- Auth ---
export interface User {
  _id: string;
  username: string;
  name: string;
  role: "admin" | "cajero";
}

export async function login(
  username: string,
  password: string
): Promise<{ token: string; user: User }> {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: headers(false),
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al iniciar sesión");
  return data;
}

export async function register(
  name: string,
  username: string,
  password: string
): Promise<{ token: string; user: User }> {
  const res = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: headers(false),
    body: JSON.stringify({ name, username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al registrar");
  return data;
}

export async function getMe(): Promise<User> {
  const res = await fetch(`${API_URL}/api/auth/me`, { headers: headers() });
  if (!res.ok) throw new Error("Sesión inválida");
  return res.json();
}

// --- Dashboard ---
export interface DashboardStats {
  ventasHoy: number;
  totalHoy: number;
  totalVentas: number;
  productosBajos: number;
  totalProductos: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/dashboard/stats`, { headers: headers() })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar estadísticas");
  return data as DashboardStats;
}

// --- Productos ---
export interface Product {
  _id: string;
  name: string;
  price: number;
  stock: number;
  barcode?: string;
  category?: string;
  supplierId?: string;
  cost?: number;
  minStock?: number;
  active?: boolean;
  bulkByWeight?: boolean;
}

export async function getProducts(): Promise<Product[]> {
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/products`, { headers: headers(), cache: "no-store" })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar productos");
  return data as Product[];
}

export async function createProduct(body: {
  name: string;
  price: number;
  stock: number;
  barcode?: string;
  category?: string;
  supplierId?: string;
  cost?: number;
  minStock?: number;
  active?: boolean;
  bulkByWeight?: boolean;
}): Promise<Product> {
  const res = await fetch(`${API_URL}/api/products`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al crear producto");
  return data;
}

export async function updateProduct(
  id: string,
  body: {
    name?: string;
    price?: number;
    stock?: number;
    barcode?: string;
    category?: string;
    supplierId?: string;
    cost?: number;
    minStock?: number;
    active?: boolean;
    bulkByWeight?: boolean;
  }
): Promise<Product> {
  const res = await fetch(`${API_URL}/api/products/${id}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al actualizar producto");
  return data;
}

export async function deleteProduct(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/products/${id}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Error al eliminar producto");
  }
}

// --- Ventas ---
export interface VentaItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  cost?: number;
}

export async function createVenta(
  items: VentaItem[]
): Promise<{ _id: string; total: number }> {
  const res = await fetch(`${API_URL}/api/ventas`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ items }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al registrar la venta");
  return data;
}

export interface Venta {
  _id: string;
  items: Array<{ name: string; price: number; quantity: number; subtotal: number; cost?: number }>;
  total: number;
  createdBy?: { name: string; username: string };
  createdAt: string;
}

export async function getVentas(desde?: string, hasta?: string): Promise<Venta[]> {
  const params = new URLSearchParams();
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  const q = params.toString();
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/ventas${q ? `?${q}` : ""}`, {
      headers: headers(),
      cache: "no-store",
    })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar ventas");
  return data as Venta[];
}

// --- Proveedores ---
export interface Supplier {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface SupplierMovement {
  _id: string;
  supplierId: string;
  type: "deuda" | "pago";
  amount: number;
  date: string;
  description?: string;
  createdAt: string;
}

export async function getSuppliers(): Promise<Supplier[]> {
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/suppliers`, { headers: headers(), cache: "no-store" })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar proveedores");
  return data as Supplier[];
}

export async function createSupplier(body: {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}): Promise<Supplier> {
  const res = await fetch(`${API_URL}/api/suppliers`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al crear proveedor");
  return data;
}

export async function updateSupplier(
  id: string,
  body: { name?: string; phone?: string; email?: string; address?: string }
): Promise<Supplier> {
  const res = await fetch(`${API_URL}/api/suppliers/${id}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al actualizar proveedor");
  return data;
}

export async function deleteSupplier(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/suppliers/${id}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Error al eliminar proveedor");
  }
}

export async function getSupplierMovements(supplierId: string): Promise<SupplierMovement[]> {
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/suppliers/${supplierId}/movements`, { headers: headers(), cache: "no-store" })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar movimientos");
  return data as SupplierMovement[];
}

export async function createSupplierMovement(
  supplierId: string,
  body: { type: "deuda" | "pago"; amount: number; date?: string; description?: string }
): Promise<SupplierMovement> {
  const res = await fetch(`${API_URL}/api/suppliers/${supplierId}/movements`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al registrar movimiento");
  return data;
}

// --- Usuarios (admin) ---
export async function getUsers(): Promise<User[]> {
  const res = await wrapNetworkError(
    fetch(`${API_URL}/api/users`, { headers: headers(), cache: "no-store" })
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { message?: string }).message || "Error al cargar usuarios");
  return data as User[];
}

export async function createUser(body: {
  name: string;
  username: string;
  password: string;
  role?: "admin" | "cajero";
}): Promise<User> {
  const res = await fetch(`${API_URL}/api/users`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al crear usuario");
  return data;
}

export async function updateUser(
  id: string,
  body: { name?: string; username?: string; role?: "admin" | "cajero"; password?: string }
): Promise<User> {
  const res = await fetch(`${API_URL}/api/users/${id}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Error al actualizar usuario");
  return data;
}

export async function deleteUser(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/users/${id}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Error al eliminar usuario");
  }
}
