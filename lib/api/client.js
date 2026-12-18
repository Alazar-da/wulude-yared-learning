'use client';
import { createApiClient } from '../apiClient';

// One shared client for the whole website (the API lives on the same site, under /api).
let client;
export function createClient() {
  if (!client) client = createApiClient({ url: process.env.NEXT_PUBLIC_API_URL || '' });
  return client;
}
