// COPY of ../../../lib/apiClient.js (the website's). Keep the two files the same.
// Client for the Wulude Yared API (app/api in the Next.js site, backed by Prisma Postgres).
//
// It deliberately offers the same calls the screens already used with Supabase
// (auth.*, from(...).select().eq()..., rpc(...), storage.from(...), channel(...)),
// so the screens did not need rewriting. Permissions are checked on the server.
//
// The phone app has an identical copy at mobile/src/lib/apiClient.js. Change both.

const STORAGE_KEY = 'wy-auth-session';

function apiError(message, code, status) {
  return { message, code: code || null, details: null, hint: null, status };
}

export function createApiClient({
  url,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  detectSessionInUrl = typeof window !== 'undefined' && !!window.location,
  pollMs = 4000,
} = {}) {
  const base = String(url || '').replace(/\/+$/, '');
  const listeners = new Set();
  let session = null;

  // ---------- session storage ----------
  function load() {
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      const s = raw ? JSON.parse(raw) : null;
      if (s && s.expires_at && s.expires_at * 1000 < Date.now()) return null;
      return s;
    } catch {
      return null;
    }
  }
  function save(s) {
    session = s;
    try {
      if (s) storage?.setItem(STORAGE_KEY, JSON.stringify(s));
      else storage?.removeItem(STORAGE_KEY);
    } catch {}
  }
  function emit(event) {
    for (const cb of [...listeners]) {
      try {
        cb(event, session);
      } catch (e) {
        console.warn(e);
      }
    }
  }
  session = load();

  async function call(path, { method = 'POST', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    let res;
    try {
      res = await fetch(`${base}/api/${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      return { error: apiError(e?.message || 'Network request failed', 'network', 0) };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) {
      if (res.status === 401 && session && path === 'auth/user') {
        save(null);
        emit('SIGNED_OUT');
      }
      return { error: apiError(json.error?.message || res.statusText || 'Request failed', json.error?.code, res.status), status: res.status };
    }
    return { ...json, status: res.status };
  }

  // ---------- auth ----------
  async function setSessionFromToken(access_token, event = 'SIGNED_IN') {
    const prev = session;
    session = { access_token };
    const r = await call('auth/user', { method: 'GET' });
    if (r.error) {
      session = prev;
      return { data: { session: null, user: null }, error: r.error };
    }
    save(r.session || { access_token, user: r.user });
    emit(event);
    return { data: { session, user: session.user }, error: null };
  }

  const auth = {
    async getSession() {
      return { data: { session: session || null }, error: null };
    },
    async getUser() {
      if (!session) return { data: { user: null }, error: apiError('Auth session missing!', 'session_not_found', 401) };
      const r = await call('auth/user', { method: 'GET' });
      if (r.error) return { data: { user: null }, error: r.error };
      if (r.session) save(r.session);
      return { data: { user: r.user }, error: null };
    },
    onAuthStateChange(cb) {
      listeners.add(cb);
      setTimeout(() => cb('INITIAL_SESSION', session), 0);
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    },
    async signInWithPassword({ email, password }) {
      const r = await call('auth/login', { body: { email, password } });
      if (r.error) return { data: { user: null, session: null }, error: r.error };
      save(r.session);
      emit('SIGNED_IN');
      return { data: { user: r.user, session: r.session }, error: null };
    },
    async signUp({ email, password }) {
      const r = await call('auth/signup', { body: { email, password } });
      if (r.error) return { data: { user: null, session: null }, error: r.error };
      save(r.session);
      emit('SIGNED_IN');
      return { data: { user: r.user, session: r.session }, error: null };
    },
    async signOut() {
      save(null);
      emit('SIGNED_OUT');
      return { error: null };
    },
    async updateUser(attrs) {
      const r = await call('auth/user', { method: 'PUT', body: attrs });
      if (r.error) return { data: { user: null }, error: r.error };
      save(r.session);
      emit('USER_UPDATED');
      return { data: { user: r.user }, error: null };
    },
    async resetPasswordForEmail(email, { redirectTo } = {}) {
      const r = await call('auth/recover', { body: { email, redirectTo } });
      return { data: {}, error: r.error || null };
    },
    async signInWithOAuth({ provider, options = {} }) {
      if (provider !== 'google') return { data: {}, error: apiError(`${provider} sign-in is not supported`) };
      const target = `${base}/api/auth/google?redirect_to=${encodeURIComponent(options.redirectTo || '')}`;
      if (!options.skipBrowserRedirect && typeof window !== 'undefined' && window.location) window.location.assign(target);
      return { data: { provider, url: target }, error: null };
    },
    async setSession({ access_token }) {
      return setSessionFromToken(access_token);
    },
    async exchangeCodeForSession() {
      return { data: { session: null }, error: apiError('Not used with this server') };
    },
    startAutoRefresh() {},
    stopAutoRefresh() {},
  };

  // Website: links from the reset email and from Google come back with #access_token=...
  if (detectSessionInUrl && typeof window !== 'undefined' && window.location?.hash?.includes('access_token=')) {
    const p = new URLSearchParams(window.location.hash.slice(1));
    const token = p.get('access_token');
    const type = p.get('type');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (token) setSessionFromToken(token, type === 'recovery' ? 'PASSWORD_RECOVERY' : 'SIGNED_IN');
  } else if (session) {
    // renew the token in the background so regular users stay signed in
    setTimeout(() => auth.getUser().catch(() => {}), 0);
  }

  // ---------- tables ----------
  function from(table) {
    const q = { table, action: 'select', columns: '*', filters: [], order: [] };
    const b = {
      select(columns = '*', opts = {}) {
        if (q.action === 'select') {
          q.columns = columns;
          if (opts.count) q.count = opts.count;
          if (opts.head) q.head = true;
        } else {
          q.returning = true;
          q.columns = columns;
        }
        return b;
      },
      insert(values) {
        q.action = 'insert';
        q.values = values;
        return b;
      },
      update(values) {
        q.action = 'update';
        q.values = values;
        return b;
      },
      upsert(values, opts = {}) {
        q.action = 'upsert';
        q.values = values;
        if (opts.onConflict) q.onConflict = opts.onConflict;
        if (opts.ignoreDuplicates) q.ignoreDuplicates = true;
        return b;
      },
      delete() {
        q.action = 'delete';
        return b;
      },
      not(column, op, value) {
        q.filters.push([`not_${op}`, column, value]);
        return b;
      },
      match(obj) {
        for (const [k, v] of Object.entries(obj || {})) q.filters.push(['eq', k, v]);
        return b;
      },
      order(column, opts = {}) {
        q.order.push([column, opts]);
        return b;
      },
      limit(n) {
        q.limit = n;
        return b;
      },
      range(a, z) {
        q.range = [a, z];
        return b;
      },
      single() {
        q.single = 'single';
        return b;
      },
      maybeSingle() {
        q.single = 'maybe';
        return b;
      },
      async run() {
        const r = await call('db', { body: q });
        if (r.error) return { data: null, error: r.error, count: null, status: r.status };
        return { data: r.data, error: null, count: r.count ?? null, status: r.status };
      },
      then(resolve, reject) {
        return b.run().then(resolve, reject);
      },
    };
    for (const op of ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'is', 'like', 'ilike']) {
      b[op] = (column, value) => {
        q.filters.push([op, column, value]);
        return b;
      };
    }
    return b;
  }

  async function rpc(name, args) {
    const r = await call(`rpc/${name}`, { body: args || {} });
    if (r.error) return { data: null, error: r.error };
    return { data: r.data, error: null };
  }

  // ---------- files ----------
  const fileStorage = {
    from(bucket) {
      return {
        async upload(path, body, opts = {}) {
          const size = body?.byteLength ?? body?.size ?? body?.length;
          const contentType = opts.contentType || body?.type || 'application/octet-stream';
          const s = await call('storage/upload-url', { body: { bucket, path, contentType, size, upsert: !!opts.upsert } });
          if (s.error) return { data: null, error: s.error };
          try {
            const put = await fetch(s.data.signedUrl, { method: 'PUT', headers: s.data.headers, body });
            if (!put.ok) return { data: null, error: apiError(`Upload failed (${put.status})`, 'upload_failed', put.status) };
          } catch (e) {
            return { data: null, error: apiError(e?.message || 'Upload failed', 'network') };
          }
          return { data: { path: s.data.path, fullPath: `${bucket}/${s.data.path}`, id: s.data.path }, error: null };
        },
        async createSignedUrl(path, expiresIn = 3600, opts = {}) {
          const r = await call('storage/download-url', { body: { bucket, path, expiresIn, download: !!opts.download } });
          if (r.error) return { data: null, error: r.error };
          return { data: { signedUrl: r.data.signedUrl }, error: null };
        },
        async remove(paths) {
          const r = await call('storage/remove', { body: { bucket, paths } });
          if (r.error) return { data: null, error: r.error };
          return { data: r.data, error: null };
        },
      };
    },
  };

  // ---------- "realtime": checks the table every few seconds ----------
  const channels = new Set();
  function channel() {
    const subs = [];
    let timer = null;
    let last = null;
    const ch = {
      on(_type, filter, cb) {
        subs.push({ table: filter?.table, cb });
        return ch;
      },
      subscribe(statusCb) {
        const tick = async () => {
          for (const s of subs) {
            if (!s.table) continue;
            const [{ count }, { data }] = await Promise.all([
              from(s.table).select('id', { count: 'exact', head: true }),
              from(s.table).select('id').order('id', { ascending: false }).limit(1),
            ]);
            const sig = `${count}:${data?.[0]?.id ?? ''}`;
            if (last !== null && sig !== last) s.cb({ eventType: '*', table: s.table });
            last = sig;
          }
        };
        tick();
        timer = setInterval(tick, pollMs);
        channels.add(ch);
        statusCb?.('SUBSCRIBED');
        return ch;
      },
      unsubscribe() {
        clearInterval(timer);
        channels.delete(ch);
        return Promise.resolve('ok');
      },
    };
    return ch;
  }

  return {
    auth,
    from,
    rpc,
    storage: fileStorage,
    channel,
    removeChannel: (ch) => ch?.unsubscribe(),
    removeAllChannels: () => [...channels].forEach((c) => c.unsubscribe()),
    apiUrl: base,
  };
}
