import { invoke } from '@tauri-apps/api/core';
import { openUrl } from '@tauri-apps/plugin-opener';
import { listen } from '@tauri-apps/api/event';

// Neural's default client ID (Public Client)
// Developers: Place your real Neural Client ID here when releasing.
const DEFAULT_CLIENT_ID = '011d61c6b5ea4514ba1d48c82eb1856b';

const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
  'user-library-read',
  'user-library-modify',
  'user-top-read',
  'user-read-recently-played',
].join(' ');

// Storage Keys
// Note: Storing tokens in localStorage is a known risk on desktop.
// Future Task: Migrate this to a secure native storage backend like tauri-plugin-stronghold.
const KEY_CLIENT_ID = 'SPOTIFY_CLIENT_ID';
const KEY_ACCESS_TOKEN = 'SPOTIFY_ACCESS_TOKEN';
const KEY_REFRESH_TOKEN = 'SPOTIFY_REFRESH_TOKEN';
const KEY_EXPIRES_AT = 'SPOTIFY_EXPIRES_AT';

export class SpotifyService {
  static getClientId(): string {
    return localStorage.getItem(KEY_CLIENT_ID) || DEFAULT_CLIENT_ID;
  }

  static setClientId(id: string) {
    if (!id || id === DEFAULT_CLIENT_ID) {
      localStorage.removeItem(KEY_CLIENT_ID);
    } else {
      localStorage.setItem(KEY_CLIENT_ID, id);
    }
  }

  static isAuthenticated(): boolean {
    return !!localStorage.getItem(KEY_ACCESS_TOKEN);
  }

  static logout() {
    localStorage.removeItem(KEY_ACCESS_TOKEN);
    localStorage.removeItem(KEY_REFRESH_TOKEN);
    localStorage.removeItem(KEY_EXPIRES_AT);
  }

  static generateRandomString(length: number) {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < length; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }

  static async generateCodeChallenge(codeVerifier: string) {
    const encoder = new TextEncoder();
    const data = encoder.encode(codeVerifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  static async initiateLogin(customClientId?: string): Promise<void> {
    if (customClientId) {
      this.setClientId(customClientId);
    }
    const clientId = this.getClientId();
    
    const codeVerifier = this.generateRandomString(128);
    const state = this.generateRandomString(64);
    
    // Store temporarily in case exchange needs it
    sessionStorage.setItem('spotify_code_verifier', codeVerifier);
    
    const codeChallenge = await this.generateCodeChallenge(codeVerifier);

    // 1. Start Rust loopback listener on OS-assigned port
    const redirectUri: string = await invoke('start_spotify_oauth', { state });

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
      state: state,
    });

    const authUrl = `https://accounts.spotify.com/authorize?${params.toString()}`;

    return new Promise((resolve, reject) => {
      let unlistenSuccess: (() => void) | null = null;
      let unlistenError: (() => void) | null = null;
      let unlistenTimeout: (() => void) | null = null;

      const cleanup = () => {
        if (unlistenSuccess) unlistenSuccess();
        if (unlistenError) unlistenError();
        if (unlistenTimeout) unlistenTimeout();
        sessionStorage.removeItem('spotify_code_verifier');
      };

      // Listen for Success Callback
      listen<{code: string, redirect_uri: string}>('spotify-oauth-callback', async (event) => {
        try {
          await SpotifyService.exchangeCode(event.payload.code, event.payload.redirect_uri);
          cleanup();
          resolve();
        } catch (e) {
          cleanup();
          reject(e);
        }
      }).then(u => unlistenSuccess = u);

      // Listen for Errors
      listen<string>('spotify-oauth-error', (event) => {
        cleanup();
        reject(new Error(`Spotify Auth Error: ${event.payload}`));
      }).then(u => unlistenError = u);

      // Listen for Timeout
      listen('spotify-oauth-timeout', () => {
        cleanup();
        reject(new Error("Spotify Authentication timed out (3 minutes). Please try again."));
      }).then(u => unlistenTimeout = u);

      // 2. Open default browser natively
      openUrl(authUrl).catch((e: Error) => {
        cleanup();
        reject(new Error(`Failed to open browser: ${e.message}`));
      });
    });
  }

  static async exchangeCode(code: string, redirectUri: string) {
    const clientId = this.getClientId();
    const codeVerifier = sessionStorage.getItem('spotify_code_verifier');
    if (!clientId || !codeVerifier) throw new Error('Missing client ID or verifier');

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });

    if (!res.ok) {
       const errText = await res.text();
       throw new Error(`Failed to exchange code: ${errText}`);
    }
    
    const data = await res.json();
    this.saveTokens(data);
  }

  static async refreshToken() {
    const clientId = this.getClientId();
    const refreshToken = localStorage.getItem(KEY_REFRESH_TOKEN);
    if (!clientId || !refreshToken) throw new Error('Missing client ID or refresh token');

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });

    if (!res.ok) {
      if (res.status === 400 || res.status === 401) {
          this.logout();
      }
      throw new Error(`Failed to refresh token: ${res.status}`);
    }
    const data = await res.json();
    this.saveTokens(data);
  }

  private static saveTokens(data: any) {
    if (data.access_token) localStorage.setItem(KEY_ACCESS_TOKEN, data.access_token);
    if (data.refresh_token) localStorage.setItem(KEY_REFRESH_TOKEN, data.refresh_token);
    if (data.expires_in) {
      const expiresAt = Date.now() + data.expires_in * 1000;
      localStorage.setItem(KEY_EXPIRES_AT, expiresAt.toString());
    }
  }

  static async getValidToken(): Promise<string> {
    const token = localStorage.getItem(KEY_ACCESS_TOKEN);
    const expiresAt = localStorage.getItem(KEY_EXPIRES_AT);
    
    if (!token || !expiresAt) throw new Error('Not authenticated');

    if (Date.now() > parseInt(expiresAt) - 60000) {
      await this.refreshToken();
      return localStorage.getItem(KEY_ACCESS_TOKEN)!;
    }

    return token;
  }

  // --- API Methods ---
  
  private static async fetchApi(endpoint: string, options: RequestInit = {}) {
    const token = await this.getValidToken();
    const res = await fetch(`https://api.spotify.com/v1${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (res.status === 429) {
      const errorData = await res.json().catch(() => null);
      if (errorData?.error?.reason === 'QUOTA_EXCEEDED' || errorData?.error?.message?.includes('quota')) {
        throw new Error(`Spotify Development Mode quota exhausted. The app has reached its API limit.`);
      }
      const retryAfter = res.headers.get('Retry-After') || '5';
      throw new Error(`Rate limited by Spotify. Try again in ${retryAfter} seconds.`);
    }

    if (res.status === 403) {
      throw new Error(`Spotify Access Denied (403). If Neural is in Development Mode, your Spotify account must be one of the 5 explicitly allowlisted users.`);
    }

    if (res.status === 401) {
       this.logout();
       throw new Error(`Spotify Session Expired (401). Please log in again.`);
    }

    if (res.status === 204) return null;

    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      console.error(`Spotify API Error [${endpoint}]:`, errorData);
      throw new Error(errorData?.error?.message || `API Error: ${res.status}`);
    }
    
    return res.json().catch(() => null);
  }

  static async getCurrentPlayback() {
    return this.fetchApi('/me/player');
  }

  static async getDevices() {
    return this.fetchApi('/me/player/devices');
  }

  static async play(body?: any) {
    return this.fetchApi('/me/player/play', { method: 'PUT', body: body ? JSON.stringify(body) : undefined });
  }

  static async pause() {
    return this.fetchApi('/me/player/pause', { method: 'PUT' });
  }

  static async next() {
    return this.fetchApi('/me/player/next', { method: 'POST' });
  }

  static async prev() {
    return this.fetchApi('/me/player/previous', { method: 'POST' });
  }

  static async setShuffle(state: boolean) {
    return this.fetchApi(`/me/player/shuffle?state=${state}`, { method: 'PUT' });
  }

  static async setRepeat(mode: 'track' | 'context' | 'off') {
    return this.fetchApi(`/me/player/repeat?state=${mode}`, { method: 'PUT' });
  }

  static async getPlaylists(limit = 50) {
    return this.fetchApi(`/me/playlists?limit=${limit}`);
  }

  static async getLikedSongs(limit = 50) {
    return this.fetchApi(`/me/tracks?limit=${limit}`);
  }

  static async getRecentlyPlayed(limit = 20) {
    return this.fetchApi(`/me/player/recently-played?limit=${limit}`);
  }

  static async search(query: string, type: string[] = ['track', 'playlist']) {
    const q = encodeURIComponent(query);
    const t = type.join(',');
    return this.fetchApi(`/search?q=${q}&type=${t}`);
  }

  static async getQueue() {
    return this.fetchApi('/me/player/queue');
  }

  static async checkSavedTracks(ids: string[]) {
    return this.fetchApi(`/me/tracks/contains?ids=${ids.join(',')}`);
  }

  static async saveTracks(ids: string[]) {
    return this.fetchApi(`/me/tracks?ids=${ids.join(',')}`, { method: 'PUT' });
  }

  static async removeTracks(ids: string[]) {
    return this.fetchApi(`/me/tracks?ids=${ids.join(',')}`, { method: 'DELETE' });
  }
}
