export type CatalogueResource = 'authors' | 'books' | 'publishers' | 'categories' | 'tags';

export type CatalogueRecord = {
  id: string;
  createdOn: string;
  updatedOn: string;
  [field: string]: unknown;
};

export type UserEngagementRecord = {
  id: string;
  bookId: string;
  acquisitionStatus: string;
  readingStatus: string;
  currentPage: number;
  totalPages: number;
  dateReadUncertain?: boolean;
  dateStarted?: string | null;
  dateFinished?: string | null;
  createdOn: string;
  updatedOn: string;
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
  options?: { includeFuzzy?: boolean },
): Promise<CatalogueRecord[]> => {
  const queryParams = new URLSearchParams();
  if (search) {
    queryParams.set('search', search);
  }
  if (options?.includeFuzzy === true) {
    queryParams.set('includeFuzzy', 'true');
  }
  const query = queryParams.toString();
  return request<CatalogueRecord[]>(`/api/${resource}${query ? `?${query}` : ''}`);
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

export const getUserEngagement = async (bookId: string): Promise<UserEngagementRecord | null> => {
  return request<UserEngagementRecord | null>(`/api/user-engagement/${bookId}`);
};

export const listUserEngagementRecords = async (): Promise<UserEngagementRecord[]> => {
  return request<UserEngagementRecord[]>('/api/user-engagement');
};

export const updateUserEngagement = async (
  bookId: string,
  payload: {
    acquisitionStatus: string;
    readingStatus: string;
    currentPage: number;
    totalPages: number;
    dateReadUncertain: boolean;
    dateStarted: string | null;
    dateFinished: string | null;
  },
): Promise<UserEngagementRecord> => {
  return request<UserEngagementRecord>(`/api/user-engagement/${bookId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};
