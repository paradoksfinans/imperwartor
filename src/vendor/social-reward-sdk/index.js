// Social Reward Game SDK 1.0.1 – unverändert aus paradoksfinans/social-reward (packages/sdk/dist). Nicht von Hand ändern.
// src/protocol.ts
var PROTOCOL = "social-reward/1";

// src/index.ts
var VERSION = "1.0.1";
var SocialRewardError = class extends Error {
  constructor(code, message, status) {
    super(message != null ? message : code);
    this.code = code;
    this.status = status;
    this.name = "SocialRewardError";
  }
};
var counter = 0;
var uid = () => `${Date.now().toString(36)}-${(++counter).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
var SocialRewardClient = class {
  constructor(opts, init2, hostOrigin) {
    this.opts = opts;
    this.token = "";
    this.tokenExpiresAt = 0;
    this.pending = /* @__PURE__ */ new Map();
    this.nextId = 1;
    this.hostOrigin = "*";
    this.listeners = /* @__PURE__ */ new Map();
    this.ended = false;
    this.onMessage = (ev) => {
      if (ev.source !== window.parent) return;
      if (this.hostOrigin !== "*" && ev.origin !== this.hostOrigin) return;
      const m = ev.data;
      if (!m || m.p !== PROTOCOL) return;
      if (m.type === "response") {
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        m.error ? p.reject(new SocialRewardError(m.error.code, m.error.message)) : p.resolve(m.result);
      } else if (m.type === "event") {
        this.emit(m.name, m.data);
      }
    };
    var _a;
    this.connected = !!init2;
    if (init2) {
      this.init = init2;
      this.token = init2.gameToken;
      this.tokenExpiresAt = Date.now() + init2.expiresIn * 1e3;
      this.hostOrigin = hostOrigin;
      window.addEventListener("message", this.onMessage);
      const every = ((_a = opts.heartbeatSeconds) != null ? _a : 45) * 1e3;
      this.heartbeat = setInterval(() => {
        if (!document.hidden) this.api("POST", "/ping", {}).catch(() => {
        });
      }, every);
      document.addEventListener("visibilitychange", () => this.emit(document.hidden ? "pause" : "resume"));
    }
  }
  // ───────────── Info ─────────────
  get playerId() {
    var _a, _b;
    return (_b = (_a = this.init) == null ? void 0 : _a.playerId) != null ? _b : null;
  }
  get locale() {
    var _a, _b;
    return (_b = (_a = this.init) == null ? void 0 : _a.locale) != null ? _b : (navigator.language || "tr").slice(0, 2);
  }
  get platform() {
    var _a, _b;
    return (_b = (_a = this.init) == null ? void 0 : _a.platform) != null ? _b : "web";
  }
  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, /* @__PURE__ */ new Set());
    this.listeners.get(event).add(fn);
    return () => this.listeners.get(event).delete(fn);
  }
  // ───────────── Player & wallet ─────────────
  getPlayer() {
    return this.api("GET", "/me");
  }
  async getBalance() {
    return (await this.api("GET", "/balance")).balance;
  }
  /**
   * Request a reward defined by a server-side rule (configured in the admin dashboard).
   * `key` makes the request idempotent – reuse it when retrying the same achievement.
   */
  async claimReward(rule, opts = {}) {
    var _a;
    const r = await this.api("POST", "/rewards", { rule, score: opts.score, idempotencyKey: (_a = opts.key) != null ? _a : `${rule}-${uid()}` });
    this.emit("balance", r.balance);
    if (r.granted > 0) this.post({ p: PROTOCOL, type: "event", name: "balance" });
    return r;
  }
  /** Spend SRC on an item from this game's store. The host app shows a confirmation dialog first. */
  async spend(sku) {
    const r = await this.host("spend", { sku });
    if (r.balance != null) this.emit("balance", r.balance);
    return r;
  }
  getStore() {
    return this.api("GET", "/store");
  }
  getInventory() {
    return this.api("GET", "/inventory");
  }
  // ───────────── Scores ─────────────
  submitScore(score, board = "default") {
    return this.api("POST", "/scores", { score: Math.max(0, Math.floor(score)), board });
  }
  getLeaderboard(board = "default", limit = 20) {
    return this.api("GET", `/leaderboard?board=${encodeURIComponent(board)}&limit=${limit}`);
  }
  // ───────────── Cloud saves ─────────────
  async loadState(slot = "main") {
    return this.api("GET", `/saves/${encodeURIComponent(slot)}`);
  }
  /** Pass expectedVersion to detect conflicting saves from another device (rejects with 'save_conflict'). */
  saveState(data, opts = {}) {
    var _a;
    return this.api("PUT", `/saves/${encodeURIComponent((_a = opts.slot) != null ? _a : "main")}`, { data, expectedVersion: opts.expectedVersion });
  }
  // ───────────── Ads (handled by the host) ─────────────
  async showRewardedAd(placement) {
    const r = await this.host("showRewardedAd", { placement });
    if (r.balance != null) this.emit("balance", r.balance);
    return r;
  }
  /** Signals a natural break (e.g. between levels). The host decides if an interstitial is shown. */
  showInterstitial(placement) {
    return this.host("showInterstitial", { placement });
  }
  /** Ask the user to share display name and avatar with this game (per-game consent). */
  requestProfile() {
    return this.host("requestProfile");
  }
  // ───────────── Lifecycle ─────────────
  ready() {
    this.post({ p: PROTOCOL, type: "event", name: "ready" });
  }
  loading(progress) {
    this.post({ p: PROTOCOL, type: "event", name: "loading", data: Math.max(0, Math.min(1, progress)) });
  }
  async endSession() {
    if (!this.connected || this.ended) return;
    this.ended = true;
    clearInterval(this.heartbeat);
    await this.api("POST", "/end", {}).catch(() => {
    });
  }
  /** Ends the session and asks the host to close the game. */
  async exit() {
    await this.endSession();
    await this.host("close").catch(() => {
    });
  }
  // ───────────── Internals ─────────────
  emit(event, data) {
    var _a;
    (_a = this.listeners.get(event)) == null ? void 0 : _a.forEach((fn) => {
      try {
        fn(data);
      } catch (e) {
        console.error(e);
      }
    });
  }
  post(msg) {
    if (window.parent !== window) window.parent.postMessage(msg, this.hostOrigin);
  }
  host(method, params, timeoutMs = 12e4) {
    if (!this.connected) return Promise.reject(new SocialRewardError("standalone", "Not running inside Social Reward"));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this.pending.delete(id);
        reject(new SocialRewardError("host_timeout"));
      }, timeoutMs);
      this.pending.set(id, { resolve: (v) => {
        clearTimeout(t);
        resolve(v);
      }, reject: (e) => {
        clearTimeout(t);
        reject(e);
      } });
      this.post({ p: PROTOCOL, type: "request", id, method, params });
    });
  }
  async freshToken() {
    if (Date.now() < this.tokenExpiresAt - 6e4) return this.token;
    const r = await this.host("refreshToken", void 0, 15e3);
    this.token = r.gameToken;
    this.tokenExpiresAt = Date.now() + r.expiresIn * 1e3;
    return this.token;
  }
  async api(method, path, body, retried = false) {
    var _a, _b, _c, _d;
    if (!this.connected || !this.init) throw new SocialRewardError("standalone", "Not running inside Social Reward");
    const token = await this.freshToken();
    let res;
    try {
      res = await fetch(`${this.init.apiBase}/v1/game${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Accept-Language": this.locale, ...body !== void 0 ? { "Content-Type": "application/json" } : {} },
        body: body !== void 0 ? JSON.stringify(body) : void 0
      });
    } catch {
      throw new SocialRewardError("network_error", "Network error");
    }
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && !retried && ((_a = json == null ? void 0 : json.error) == null ? void 0 : _a.code) === "invalid_game_token") {
      this.tokenExpiresAt = 0;
      return this.api(method, path, body, true);
    }
    if (!res.ok) {
      if (this.opts.debug) console.warn("[SocialReward]", method, path, res.status, json);
      throw new SocialRewardError((_c = (_b = json == null ? void 0 : json.error) == null ? void 0 : _b.code) != null ? _c : "http_error", (_d = json == null ? void 0 : json.error) == null ? void 0 : _d.message, res.status);
    }
    return json;
  }
};
function init(opts = {}) {
  return new Promise((resolve) => {
    var _a;
    if (window.parent === window) return resolve(new SocialRewardClient(opts, null, "*"));
    let done = false;
    const onMsg = (ev) => {
      if (ev.source !== window.parent) return;
      if (opts.hostOrigins && !opts.hostOrigins.includes(ev.origin)) return;
      const m = ev.data;
      if (!m || m.p !== PROTOCOL || m.type !== "init") return;
      done = true;
      window.removeEventListener("message", onMsg);
      resolve(new SocialRewardClient(opts, m.payload, ev.origin));
    };
    window.addEventListener("message", onMsg);
    const hello = { p: PROTOCOL, type: "hello", sdkVersion: VERSION };
    window.parent.postMessage(hello, "*");
    setTimeout(() => {
      if (done) return;
      window.removeEventListener("message", onMsg);
      resolve(new SocialRewardClient(opts, null, "*"));
    }, (_a = opts.timeout) != null ? _a : 4e3);
  });
}
export {
  PROTOCOL,
  SocialRewardClient,
  SocialRewardError,
  VERSION,
  init
};
