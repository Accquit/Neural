import { WebviewWindow } from '@tauri-apps/api/webviewWindow';

const REDIRECT_URI = 'http://127.0.0.1:1420/callback';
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
const KEY_CLIENT_ID = 'SPOTIFY_CLIENT_ID';
const KEY_ACCESS_TOKEN = 'SPOTIFY_ACCESS_TOKEN';
const KEY_REFRESH_TOKEN = 'SPOTIFY_REFRESH_TOKEN';
const KEY_EXPIRES_AT = 'SPOTIFY_EXPIRES_AT';

export class SpotifyService {
  static getClientId(): string | null {
    return localStorage.getItem(KEY_CLIENT_ID);
  }

  static setClientId(id: string) {
    localStorage.setItem(KEY_CLIENT_ID, id);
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

  static async initiateLogin(clientId: string) {
    this.setClientId(clientId);
    const codeVerifier = this.generateRandomString(128);
    localStorage.setItem('spotify_code_verifier', codeVerifier);
    const codeChallenge = await this.generateCodeChallenge(codeVerifier);

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
    });

    const authUrl = `https://accounts.spotify.com/authorize?${params.toString()}`;

    // Open in a new Tauri window
    const webview = new WebviewWindow(`spotify-auth-${Date.now()}`, {
      url: authUrl,
      title: 'Connect Spotify',
      width: 500,
      height: 700,
      center: true,
    });

    return webview;
  }

  static async exchangeCode(code: string) {
    const clientId = this.getClientId();
    const codeVerifier = localStorage.getItem('spotify_code_verifier');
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
        redirect_uri: REDIRECT_URI,
        code_verifier: codeVerifier,
      }),
    });

    if (!res.ok) throw new Error('Failed to exchange code');
    const data = await res.json();
    this.saveTokens(data);
    localStorage.removeItem('spotify_code_verifier');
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
      this.logout();
      throw new Error('Failed to refresh token');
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

    if (res.status === 204) return null;
    if (!res.ok) {
      const errorData = await res.json().catch(() => null);
      console.error(`Spotify API Error [${endpoint}]:`, errorData);
      throw new Error(errorData?.error?.message || `API Error: ${res.status}`);
    }
    return res.json();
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
