/**
 * Social Reward Game SDK
 *
 *   <script src="https://<platform>/sdk/social-reward-sdk.js"></script>
 *   const sr = await SocialReward.init();
 *   await sr.claimReward('round_complete', { score: 1200 });
 *
 * Security model:
 * - The game never sees the user's login, e-mail or access token. It receives a short-lived game token
 *   bound to one session and a pseudonymous playerId.
 * - Rewards are requested by rule key; the server decides the amount and enforces limits.
 * - Spending SRC and showing ads are delegated to the host app, which asks the user for confirmation.
 */
import { PROTOCOL, type GameToHost, type HostMethod, type HostToGame, type InitPayload } from './protocol.js';
export declare const VERSION = "1.0.1";
export declare class SocialRewardError extends Error {
    code: string;
    status?: number | undefined;
    constructor(code: string, message?: string, status?: number | undefined);
}
export interface InitOptions {
    /** ms to wait for the host before resolving in standalone mode (default 4000) */
    timeout?: number;
    /** send a heartbeat every N seconds (default 45). Play time is only counted while heartbeats arrive. */
    heartbeatSeconds?: number;
    /** restrict accepted host origins (recommended in production), e.g. ['https://app.socialreward.example'] */
    hostOrigins?: string[];
    debug?: boolean;
}
export interface Player {
    playerId: string;
    sessionId: string;
    locale: string;
    balance: number;
    profile: {
        displayName: string;
        avatar: string;
    } | null;
}
export interface RewardResult {
    granted: number;
    balance: number;
    replayed: boolean;
}
export interface LeaderboardEntry {
    rank: number;
    name: string;
    score: number;
    me: boolean;
}
export interface StoreItem {
    sku: string;
    name: string;
    kind: string;
    price: number;
    owned: boolean;
}
type Listener = (data?: unknown) => void;
export declare class SocialRewardClient {
    private opts;
    /** false when the game runs outside the platform (e.g. opened directly). All calls then reject with 'standalone'. */
    readonly connected: boolean;
    private init?;
    private token;
    private tokenExpiresAt;
    private pending;
    private nextId;
    private hostOrigin;
    private listeners;
    private heartbeat?;
    private ended;
    constructor(opts: InitOptions, init: InitPayload | null, hostOrigin: string);
    get playerId(): string | null;
    get locale(): string;
    get platform(): "web" | "ios" | "android";
    on(event: 'pause' | 'resume' | 'balance', fn: Listener): () => boolean;
    getPlayer(): Promise<Player>;
    getBalance(): Promise<number>;
    /**
     * Request a reward defined by a server-side rule (configured in the admin dashboard).
     * `key` makes the request idempotent – reuse it when retrying the same achievement.
     */
    claimReward(rule: string, opts?: {
        score?: number;
        key?: string;
    }): Promise<RewardResult>;
    /** Spend SRC on an item from this game's store. The host app shows a confirmation dialog first. */
    spend(sku: string): Promise<{
        ok: boolean;
        balance?: number;
        cancelled?: boolean;
    }>;
    getStore(): Promise<StoreItem[]>;
    getInventory(): Promise<string[]>;
    submitScore(score: number, board?: string): Promise<{
        best: number;
        rank: number;
    }>;
    getLeaderboard(board?: string, limit?: number): Promise<LeaderboardEntry[]>;
    loadState<T = unknown>(slot?: string): Promise<{
        data: T | null;
        version: number;
    }>;
    /** Pass expectedVersion to detect conflicting saves from another device (rejects with 'save_conflict'). */
    saveState(data: unknown, opts?: {
        slot?: string;
        expectedVersion?: number;
    }): Promise<{
        ok: true;
        version: number;
    }>;
    showRewardedAd(placement?: string): Promise<{
        rewarded: boolean;
        granted?: number;
        balance?: number;
    }>;
    /** Signals a natural break (e.g. between levels). The host decides if an interstitial is shown. */
    showInterstitial(placement?: string): Promise<{
        shown: boolean;
    }>;
    /** Ask the user to share display name and avatar with this game (per-game consent). */
    requestProfile(): Promise<{
        granted: boolean;
    }>;
    ready(): void;
    loading(progress: number): void;
    endSession(): Promise<void>;
    /** Ends the session and asks the host to close the game. */
    exit(): Promise<void>;
    private emit;
    private post;
    private onMessage;
    private host;
    private freshToken;
    private api;
}
/**
 * Connects to the host app. Resolves with a client in standalone mode (connected=false)
 * when the game is not embedded in Social Reward, so games keep working offline / on their own site.
 */
export declare function init(opts?: InitOptions): Promise<SocialRewardClient>;
export { PROTOCOL };
export type { InitPayload, HostMethod, GameToHost, HostToGame };
