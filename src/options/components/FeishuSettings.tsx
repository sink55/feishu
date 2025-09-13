import React, { useState, useEffect } from 'react';
import { ExclamationTriangleIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { useConfigStore } from '../../stores/config';
import { OAuthManager } from '../../utils/oauth';

interface ConnectionStatus {
  connected: boolean;
  userInfo?: any;
  error?: string;
}

export function FeishuSettings() {
  const { feishuConfig, updateFeishuConfig } = useConfigStore();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({ connected: false });
  const [isConnecting, setIsConnecting] = useState(false);
  const [formData, setFormData] = useState({
    appId: feishuConfig?.appId || '',
    redirectUri: feishuConfig?.redirectUri || '',
    appToken: feishuConfig?.appToken || '',
    tableId: feishuConfig?.tableId || '',
  });

  const oauthManager = new OAuthManager({
    app_id: formData.appId,
    redirect_uri: formData.redirectUri,
    scope: ['bitable:app', 'bitable:app:readonly']
  });

  useEffect(() => {
    checkConnectionStatus();
  }, []);

  const checkConnectionStatus = async () => {
    try {
      const isAuth = await oauthManager.isAuthenticated();
      if (isAuth) {
        const userInfo = await oauthManager.getUserInfo();
        setConnectionStatus({ connected: true, userInfo });
      } else {
        setConnectionStatus({ connected: false });
      }
    } catch (error) {
      setConnectionStatus({ 
        connected: false, 
        error: error instanceof Error ? error.message : '连接检查失败' 
      });
    }
  };

  const handleConnect = async () => {
    if (!formData.appId || !formData.redirectUri) {
      setConnectionStatus({ 
        connected: false, 
        error: '请先填写应用ID和重定向URI' 
      });
      return;
    }

    setIsConnecting(true);
    try {
      await oauthManager.authenticate();
      // 连接成功后会在回调中处理
    } catch (error) {
      setConnectionStatus({ 
        connected: false, 
        error: error instanceof Error ? error.message : '连接失败' 
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await oauthManager.logout();
      setConnectionStatus({ connected: false });
    } catch (error) {
      console.error('Disconnect failed:', error);
    }
  };

  const handleSave = () => {
    updateFeishuConfig({
      appId: formData.appId,
      redirectUri: formData.redirectUri,
      appToken: formData.appToken,
      tableId: formData.tableId,
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">飞书配置</h2>
        
        {/* 连接状态 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">连接状态</h3>
          
          <div className="flex items-center space-x-3 mb-4">
            {connectionStatus.connected ? (
              <>
                <CheckCircleIcon className="w-6 h-6 text-green-600" />
                <div>
                  <p className="text-sm font-medium text-green-800">已连接</p>
                  {connectionStatus.userInfo && (
                    <p className="text-sm text-gray-600">
                      用户: {connectionStatus.userInfo.name || connectionStatus.userInfo.email}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <XCircleIcon className="w-6 h-6 text-red-600" />
                <div>
                  <p className="text-sm font-medium text-red-800">未连接</p>
                  {connectionStatus.error && (
                    <p className="text-sm text-red-600">{connectionStatus.error}</p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex space-x-3">
            {connectionStatus.connected ? (
              <button
                onClick={handleDisconnect}
                className="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100"
              >
                断开连接
              </button>
            ) : (
              <button
                onClick={handleConnect}
                disabled={isConnecting || !formData.appId || !formData.redirectUri}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isConnecting ? '连接中...' : '连接飞书'}
              </button>
            )}
            <button
              onClick={checkConnectionStatus}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              检查状态
            </button>
          </div>
        </div>

        {/* 应用配置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">应用配置</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                应用ID (App ID)
              </label>
              <input
                type="text"
                value={formData.appId}
                onChange={(e) => handleInputChange('appId', e.target.value)}
                placeholder="cli_xxxxxxxxxxxxxxxx"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                在飞书开发者后台创建应用后获得
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                重定向URI (Redirect URI)
              </label>
              <input
                type="url"
                value={formData.redirectUri}
                onChange={(e) => handleInputChange('redirectUri', e.target.value)}
                placeholder="https://your-extension-id.chromiumapp.org/"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                OAuth 授权回调地址，需要在飞书应用中配置
              </p>
            </div>
          </div>
        </div>

        {/* 多维表格配置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">多维表格配置</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                应用Token (App Token)
              </label>
              <input
                type="password"
                value={formData.appToken}
                onChange={(e) => handleInputChange('appToken', e.target.value)}
                placeholder="bascxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                多维表格的应用Token，用于访问表格数据
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                数据表ID (Table ID)
              </label>
              <input
                type="text"
                value={formData.tableId}
                onChange={(e) => handleInputChange('tableId', e.target.value)}
                placeholder="tblxxxxxxxxxxxxxxx"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                存储书签数据的数据表ID
              </p>
            </div>
          </div>
        </div>

        {/* 配置说明 */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <ExclamationTriangleIcon className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 mb-2">配置说明</h3>
              <div className="text-sm text-amber-700 space-y-2">
                <p>1. 在飞书开发者后台创建自建应用，获取App ID</p>
                <p>2. 配置OAuth重定向URI为扩展的回调地址</p>
                <p>3. 创建多维表格，获取App Token和Table ID</p>
                <p>4. 确保应用具有多维表格的读写权限</p>
                <p>
                  <a 
                    href="https://open.feishu.cn/document/home/introduction-to-custom-app-development/self-built-application-development-process" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-amber-600 hover:text-amber-500 underline"
                  >
                    查看详细配置指南 →
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="flex justify-end">
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}