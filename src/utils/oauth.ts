/**
 * 飞书 OAuth 认证工具
 */

import type { FeishuTokenResponse } from '@/types';
import { StorageManager } from './storage';
import { UUIDUtils } from './uuid';

export interface OAuthConfig {
  app_id: string;
  redirect_uri: string;
  scope: string[];
  base_url?: string;
}

export class FeishuOAuth {
  private config: OAuthConfig;

  constructor(config: OAuthConfig) {
    this.config = {
      base_url: 'https://open.feishu.cn',
      ...config
    };
  }

  /**
   * 生成授权URL
   */
  generateAuthUrl(): string {
    const state = UUIDUtils.generate();
    
    // 保存 state 用于验证
    StorageManager.setSession('oauth_state', state);

    const params = new URLSearchParams({
      client_id: this.config.app_id,
      redirect_uri: this.config.redirect_uri,
      response_type: 'code',
      scope: this.config.scope.join(' '),
      state: state
    });

    return `${this.config.base_url}/open-apis/authen/v1/authorize?${params.toString()}`;
  }

  /**
   * 处理授权回调
   */
  async handleAuthCallback(params: URLSearchParams): Promise<FeishuTokenResponse> {
    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    // 检查错误
    if (error) {
      throw new Error(`OAuth error: ${error}`);
    }

    // 验证 state
    const savedState = await StorageManager.getSession('oauth_state');
    if (!state || state !== savedState) {
      throw new Error('Invalid state parameter');
    }

    // 清除保存的 state
    await StorageManager.setSession('oauth_state', null);

    if (!code) {
      throw new Error('Authorization code not received');
    }

    // 交换访问令牌
    return await this.exchangeCodeForToken(code);
  }

  /**
   * 交换授权码获取访问令牌
   */
  private async exchangeCodeForToken(code: string): Promise<FeishuTokenResponse> {
    const response = await fetch(`${this.config.base_url}/open-apis/authen/v1/access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: this.config.app_id,
        code: code,
        redirect_uri: this.config.redirect_uri
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.msg || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.code !== 0) {
      throw new Error(data.msg || 'Failed to exchange token');
    }

    return data.data;
  }

  /**
   * 刷新访问令牌
   */
  async refreshToken(refreshToken: string): Promise<FeishuTokenResponse> {
    const response = await fetch(`${this.config.base_url}/open-apis/authen/v1/refresh_access_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.msg || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.code !== 0) {
      throw new Error(data.msg || 'Failed to refresh token');
    }

    return data.data;
  }

  /**
   * 获取用户信息
   */
  async getUserInfo(accessToken: string): Promise<any> {
    const response = await fetch(`${this.config.base_url}/open-apis/authen/v1/user_info`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.msg || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.code !== 0) {
      throw new Error(data.msg || 'Failed to get user info');
    }

    return data.data;
  }

  /**
   * 启动授权流程
   */
  async startAuthFlow(): Promise<void> {
    const authUrl = this.generateAuthUrl();
    
    // 在新标签页中打开授权页面
    await chrome.tabs.create({ url: authUrl });
  }

  /**
   * 验证令牌有效性
   */
  async validateToken(accessToken: string): Promise<boolean> {
    try {
      await this.getUserInfo(accessToken);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 撤销令牌
   */
  async revokeToken(accessToken: string): Promise<void> {
    const response = await fetch(`${this.config.base_url}/open-apis/authen/v1/revoke`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.msg || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.code !== 0) {
      throw new Error(data.msg || 'Failed to revoke token');
    }
  }
}

/**
 * OAuth 管理器 - 处理令牌存储和自动刷新
 */
export class OAuthManager {
  private oauth: FeishuOAuth;
  private refreshTimer: NodeJS.Timeout | null = null;

  constructor(config: OAuthConfig) {
    this.oauth = new FeishuOAuth(config);
  }

  /**
   * 保存令牌
   */
  async saveTokens(tokens: FeishuTokenResponse): Promise<void> {
    const expiryTime = Date.now() + (tokens.expires_in * 1000) - 60000; // 提前1分钟过期

    await Promise.all([
      StorageManager.setSession('oauth_access_token', tokens.access_token),
      StorageManager.setSession('oauth_refresh_token', tokens.refresh_token),
      StorageManager.setSession('oauth_token_expiry', expiryTime),
      StorageManager.setSession('oauth_scope', tokens.scope)
    ]);

    // 设置自动刷新
    this.scheduleTokenRefresh(expiryTime);
  }

  /**
   * 获取有效的访问令牌
   */
  async getValidAccessToken(): Promise<string | null> {
    const accessToken = await StorageManager.getSession('oauth_access_token');
    const expiry = await StorageManager.getSession('oauth_token_expiry');

    if (!accessToken) {
      return null;
    }

    // 检查是否过期
    if (expiry && Date.now() >= expiry) {
      // 尝试刷新令牌
      const refreshed = await this.refreshAccessToken();
      return refreshed ? await StorageManager.getSession('oauth_access_token') : null;
    }

    return accessToken;
  }

  /**
   * 刷新访问令牌
   */
  async refreshAccessToken(): Promise<boolean> {
    try {
      const refreshToken = await StorageManager.getSession('oauth_refresh_token');
      
      if (!refreshToken) {
        return false;
      }

      const newTokens = await this.oauth.refreshToken(refreshToken);
      await this.saveTokens(newTokens);
      
      return true;
    } catch (error) {
      console.error('Failed to refresh access token:', error);
      
      // 如果刷新失败，清除所有令牌
      await this.clearTokens();
      return false;
    }
  }

  /**
   * 清除令牌
   */
  async clearTokens(): Promise<void> {
    await Promise.all([
      StorageManager.setSession('oauth_access_token', null),
      StorageManager.setSession('oauth_refresh_token', null),
      StorageManager.setSession('oauth_token_expiry', null),
      StorageManager.setSession('oauth_scope', null)
    ]);

    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /**
   * 检查是否已认证
   */
  async isAuthenticated(): Promise<boolean> {
    const accessToken = await this.getValidAccessToken();
    
    if (!accessToken) {
      return false;
    }

    // 验证令牌有效性
    return await this.oauth.validateToken(accessToken);
  }

  /**
   * 启动认证流程
   */
  async authenticate(): Promise<void> {
    await this.oauth.startAuthFlow();
  }

  /**
   * 登出
   */
  async logout(): Promise<void> {
    const accessToken = await StorageManager.getSession('oauth_access_token');
    
    if (accessToken) {
      try {
        await this.oauth.revokeToken(accessToken);
      } catch (error) {
        console.error('Failed to revoke token:', error);
      }
    }

    await this.clearTokens();
  }

  /**
   * 安排令牌刷新
   */
  private scheduleTokenRefresh(expiryTime: number): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    const refreshTime = expiryTime - Date.now() - 300000; // 提前5分钟刷新
    
    if (refreshTime > 0) {
      this.refreshTimer = setTimeout(async () => {
        await this.refreshAccessToken();
      }, refreshTime);
    }
  }

  /**
   * 获取用户信息
   */
  async getUserInfo(): Promise<any> {
    const accessToken = await this.getValidAccessToken();
    
    if (!accessToken) {
      throw new Error('Not authenticated');
    }

    return await this.oauth.getUserInfo(accessToken);
  }

  /**
   * 获取令牌信息
   */
  async getTokenInfo(): Promise<{
    hasToken: boolean;
    expiresAt?: number;
    scope?: string;
  }> {
    const accessToken = await StorageManager.getSession('oauth_access_token');
    const expiry = await StorageManager.getSession('oauth_token_expiry');
    const scope = await StorageManager.getSession('oauth_scope');

    return {
      hasToken: !!accessToken,
      expiresAt: expiry || undefined,
      scope: scope || undefined
    };
  }
}