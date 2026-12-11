/**
 * Message protocol between the Social Reward host app and an embedded game (window.postMessage).
 * Shared by the SDK (game side) and the host app (apps/web/src/game/bridge.ts).
 */
export declare const PROTOCOL = "social-reward/1";
export interface InitPayload {
    apiBase: string;
    gameToken: string;
    expiresIn: number;
    playerId: string;
    sessionId: string;
    locale: string;
    platform: 'web' | 'ios' | 'android';
}
export type HostMethod = 'spend' | 'showRewardedAd' | 'showInterstitial' | 'refreshToken' | 'requestProfile' | 'close';
export type GameToHost = {
    p: typeof PROTOCOL;
    type: 'hello';
    sdkVersion: string;
} | {
    p: typeof PROTOCOL;
    type: 'request';
    id: number;
    method: HostMethod;
    params?: Record<string, unknown>;
} | {
    p: typeof PROTOCOL;
    type: 'event';
    name: 'ready' | 'loading' | 'pause' | 'resume' | 'balance';
    data?: unknown;
};
export type HostToGame = {
    p: typeof PROTOCOL;
    type: 'init';
    payload: InitPayload;
} | {
    p: typeof PROTOCOL;
    type: 'response';
    id: number;
    result?: unknown;
    error?: {
        code: string;
        message?: string;
    };
} | {
    p: typeof PROTOCOL;
    type: 'event';
    name: 'pause' | 'resume' | 'balance';
    data?: unknown;
};
