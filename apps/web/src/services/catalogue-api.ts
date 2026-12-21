export type CatalogueResource = 'authors' | 'books' | 'publishers' | 'categories' | 'tags';

export type CatalogueRecord = {
  id: string;
  createdOn: string;
  updatedOn: string;
  [field: string]: unknown;
};

const request = async <Response>(url: string, init?: RequestInit): Promise<Response> => {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as Response;
  }

  return response.json() as Promise<Response>;
};

export const listCatalogueRecords = async (
  resource: CatalogueResource,
  search = '',
): Promise<CatalogueRecord[]> => {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  return request<CatalogueRecord[]>(`/api/${resource}${query}`);
};

export const createCatalogueRecord = async (
  resource: CatalogueResource,
  payload: Record<string, unknown>,
): Promise<CatalogueRecord> => {
  return request<CatalogueRecord>(`/api/${resource}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const updateCatalogueRecord = async (
  resource: CatalogueResource,
  id: string,
  payload: Record<string, unknown>,
): Promise<CatalogueRecord> => {
  return request<CatalogueRecord>(`/api/${resource}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const deleteCatalogueRecord = async (
  resource: CatalogueResource,
  id: string,
): Promise<void> => {
  await request<void>(`/api/${resource}/${id}`, { method: 'DELETE' });
};
