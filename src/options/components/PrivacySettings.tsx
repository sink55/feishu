import React, { useState, useEffect } from 'react';
import { Switch } from '@headlessui/react';
import { 
  ShieldCheckIcon, 
  EyeSlashIcon, 
  TrashIcon, 
  DocumentTextIcon,
  ExclamationTriangleIcon,
  KeyIcon,
  ChartBarIcon,
  BugAntIcon
} from '@heroicons/react/24/outline';
import { useConfigStoreWithExtended } from '../../stores/config';
import { StorageManager, SecureStorageManager } from '../../utils/storage';
import { DataLeakProtectionManager } from '../../utils/dataLeakProtection';
import { PermissionManager } from '../../utils/permissions';

export function PrivacySettings() {
  const { preferences, updatePreferences } = useConfigStoreWithExtended();
  const [isClearing, setIsClearing] = useState(false);
  const [clearType, setClearType] = useState<'all' | 'cache' | 'history' | 'security' | null>(null);
  const [securityStats, setSecurityStats] = useState<{
    dataLeakIncidents: number;
    permissionChecks: number;
    secureDataKeys: number;
  }>({ dataLeakIncidents: 0, permissionChecks: 0, secureDataKeys: 0 });
  const [isInitializingSecure, setIsInitializingSecure] = useState(false);

  // 初始化安全统计
  useEffect(() => {
    loadSecurityStats();
    // 初始化安全模块
    initializeSecurityModules();
  }, []);

  const loadSecurityStats = async () => {
    try {
      const dlpStats = DataLeakProtectionManager.getIncidentStats();
      const permStats = await PermissionManager.getPermissionStats();
      const secureKeys = await SecureStorageManager.listSecureKeys();
      
      setSecurityStats({
        dataLeakIncidents: dlpStats.unresolved,
        permissionChecks: permStats.totalChecks,
        secureDataKeys: secureKeys.length
      });
    } catch (error) {
      console.error('Failed to load security stats:', error);
    }
  };

  const initializeSecurityModules = async () => {
    try {
      await DataLeakProtectionManager.initialize();
      await PermissionManager.initialize();
    } catch (error) {
      console.error('Failed to initialize security modules:', error);
    }
  };

  const handleToggle = async (key: keyof typeof preferences, value: boolean) => {
    // 对于敏感设置，需要权限检查
    const sensitiveSettings = ['dataEncryption', 'contentAnalysis'];
    
    if (sensitiveSettings.includes(key)) {
      const hasPermission = await PermissionManager.checkPermission(
        'user_data.privacy_settings',
        `Toggle ${key} to ${value}`
      );
      
      if (!hasPermission) {
        alert('没有权限修改此设置');
        return;
      }
    }

    updatePreferences({ [key]: value });

    // 特殊处理数据加密设置
    if (key === 'dataEncryption' && value) {
      await initializeSecureStorage();
    }
  };

  const initializeSecureStorage = async () => {
    setIsInitializingSecure(true);
    try {
      // 这里可以提示用户设置加密密码
      await SecureStorageManager.initialize();
      alert('安全存储已启用');
      await loadSecurityStats();
    } catch (error) {
      console.error('Failed to initialize secure storage:', error);
      alert('安全存储初始化失败');
    } finally {
      setIsInitializingSecure(false);
    }
  };

  const handleClearData = async (type: 'all' | 'cache' | 'history' | 'security') => {
    // 权限检查
    const hasPermission = await PermissionManager.checkPermission(
      'user_data.clear',
      `Clear ${type} data`,
      true
    );
    
    if (!hasPermission) {
      alert('没有权限执行此操作');
      return;
    }

    if (!confirm(getClearConfirmMessage(type))) {
      return;
    }

    setIsClearing(true);
    setClearType(type);

    try {
      switch (type) {
        case 'all':
          await StorageManager.clearAllBookmarks();
          await SecureStorageManager.clearSecureData();
          await DataLeakProtectionManager.clearHistory();
          await PermissionManager.clearPermissionLogs();
          break;
        case 'cache':
          // 清除缓存数据
          const keys = await chrome.storage.local.get(null);
          const cacheKeys = Object.keys(keys).filter(key => 
            key.startsWith('cache_') || key.startsWith('temp_')
          );
          if (cacheKeys.length > 0) {
            await chrome.storage.local.remove(cacheKeys);
          }
          break;
        case 'history':
          await StorageManager.setConfig('sync_log', []);
          await StorageManager.setConfig('last_sync_time', null);
          break;
        case 'security':
          await SecureStorageManager.clearSecurityAuditLog();
          await DataLeakProtectionManager.clearHistory();
          await PermissionManager.clearPermissionLogs();
          break;
      }
      alert('数据已清除');
      await loadSecurityStats();
    } catch (error) {
      alert('清除失败：' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setIsClearing(false);
      setClearType(null);
    }
  };

  const getClearConfirmMessage = (type: 'all' | 'cache' | 'history' | 'security') => {
    switch (type) {
      case 'all':
        return '确定要清除所有数据吗？包括书签、配置、安全数据等。此操作不可逆转。';
      case 'cache':
        return '确定要清除所有缓存数据吗？这不会影响已保存的书签。';
      case 'history':
        return '确定要清除同步历史记录吗？这不会影响已保存的书签。';
      case 'security':
        return '确定要清除所有安全日志和审计记录吗？这将删除权限记录、数据泄露事件等。';
      default:
        return '确定要继续此操作吗？';
    }
  };

  const exportData = async () => {
    // 权限检查
    const hasPermission = await PermissionManager.checkPermission(
      'user_data.export',
      'Export user data'
    );
    
    if (!hasPermission) {
      alert('没有权限导出数据');
      return;
    }

    try {
      const rawData = await StorageManager.exportData();
      
      // 对导出数据进行安全扫描
      const dataLeakIncidents = await DataLeakProtectionManager.scanObjectForDataLeaks(
        rawData, 
        'data_export'
      );
      
      // 如果发现敏感数据，提示用户
      if (dataLeakIncidents.length > 0) {
        const proceed = confirm(
          `检测到 ${dataLeakIncidents.length} 个潜在的敏感数据。是否继续导出？导出的数据将自动脱敏处理。`
        );
        
        if (!proceed) {
          return;
        }
      }
      
      // 对导出数据进行脱敏处理
      const sanitizedData = await DataLeakProtectionManager.sanitizeData(
        JSON.stringify(rawData),
        { mode: 'mask' }
      );
      
      const exportData = {
        ...JSON.parse(sanitizedData),
        exportMeta: {
          version: '1.0',
          exportedAt: new Date().toISOString(),
          securityScan: {
            totalIncidents: dataLeakIncidents.length,
            sanitized: true
          }
        }
      };
      
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `feishu-bookmarks-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      if (dataLeakIncidents.length > 0) {
        alert(`数据导出完成。已自动处理 ${dataLeakIncidents.length} 个敏感数据项。`);
      }
    } catch (error) {
      alert('导出失败：' + (error instanceof Error ? error.message : '未知错误'));
    }
  };

  const importData = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // 权限检查
    const hasPermission = await PermissionManager.checkPermission(
      'user_data.import',
      'Import user data',
      true
    );
    
    if (!hasPermission) {
      alert('没有权限导入数据');
      return;
    }

    try {
      const text = await file.text();
      
      // 对导入数据进行安全扫描
      const dataLeakIncidents = await DataLeakProtectionManager.scanForDataLeaks(
        text,
        'data_import'
      );
      
      // 如果发现敏感数据，警告用户
      if (dataLeakIncidents.length > 0) {
        const proceed = confirm(
          `警告：在导入文件中检测到 ${dataLeakIncidents.length} 个潜在的敏感数据。` +
          '这可能存在安全风险。是否仍要继续导入？'
        );
        
        if (!proceed) {
          event.target.value = '';
          return;
        }
      }
      
      const data = JSON.parse(text);
      
      // 验证数据格式
      if (!data || typeof data !== 'object') {
        throw new Error('无效的数据格式');
      }
      
      if (!confirm('确定要导入数据吗？这将覆盖现有的设置和数据。')) {
        return;
      }

      const result = await StorageManager.importData(text);
      
      if (dataLeakIncidents.length > 0) {
        alert(
          `数据导入成功！导入了 ${result.success} 条记录，${result.errors} 个错误。\n` +
          `检测到 ${dataLeakIncidents.length} 个敏感数据项，建议检查安全设置。\n` +
          '请刷新页面。'
        );
      } else {
        alert(`数据导入成功！导入了 ${result.success} 条记录，${result.errors} 个错误。请刷新页面。`);
      }
      
      location.reload();
    } catch (error) {
      alert('导入失败：' + (error instanceof Error ? error.message : '未知错误'));
    }
    
    // 清除文件选择
    event.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">隐私安全</h2>
        
        {/* 安全状态面板 */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-blue-900 mb-4">安全状态概览</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg p-4 border border-blue-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">数据泄露事件</p>
                  <p className="text-2xl font-bold text-red-600">{securityStats.dataLeakIncidents}</p>
                </div>
                <ExclamationTriangleIcon className="w-8 h-8 text-red-500" />
              </div>
            </div>
            <div className="bg-white rounded-lg p-4 border border-blue-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">权限检查次数</p>
                  <p className="text-2xl font-bold text-blue-600">{securityStats.permissionChecks}</p>
                </div>
                <ChartBarIcon className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <div className="bg-white rounded-lg p-4 border border-blue-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">安全存储项</p>
                  <p className="text-2xl font-bold text-green-600">{securityStats.secureDataKeys}</p>
                </div>
                <KeyIcon className="w-8 h-8 text-green-500" />
              </div>
            </div>
          </div>
        </div>
        
        {/* 隐私保护 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">隐私保护</h3>
          
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">数据加密</h4>
                <p className="text-sm text-gray-500">
                  对敏感数据进行本地加密存储
                  {isInitializingSecure && <span className="text-blue-600"> (初始化中...)</span>}
                </p>
              </div>
              <Switch
                checked={preferences.dataEncryption}
                onChange={(checked) => handleToggle('dataEncryption', checked)}
                disabled={isInitializingSecure}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.dataEncryption ? 'bg-blue-600' : 'bg-gray-200'
                } ${isInitializingSecure ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.dataEncryption ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">匿名统计</h4>
                <p className="text-sm text-gray-500">发送匿名使用统计以改进产品</p>
              </div>
              <Switch
                checked={preferences.anonymousStats}
                onChange={(checked) => handleToggle('anonymousStats', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.anonymousStats ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.anonymousStats ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">错误报告</h4>
                <p className="text-sm text-gray-500">自动发送错误报告以帮助诊断问题</p>
              </div>
              <Switch
                checked={preferences.errorReporting}
                onChange={(checked) => handleToggle('errorReporting', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.errorReporting ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.errorReporting ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">页面内容分析</h4>
                <p className="text-sm text-gray-500">分析页面内容以提供智能分类</p>
              </div>
              <Switch
                checked={preferences.contentAnalysis}
                onChange={(checked) => handleToggle('contentAnalysis', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.contentAnalysis ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.contentAnalysis ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>
          </div>
        </div>

        {/* 数据管理 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">数据管理</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <DocumentTextIcon className="w-5 h-5 text-gray-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">导出数据</h4>
                  <p className="text-sm text-gray-500">将所有数据导出为JSON文件</p>
                </div>
              </div>
              <button
                onClick={exportData}
                className="px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
              >
                导出
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <DocumentTextIcon className="w-5 h-5 text-gray-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">导入数据</h4>
                  <p className="text-sm text-gray-500">从JSON文件恢复数据</p>
                </div>
              </div>
              <label className="px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 cursor-pointer">
                选择文件
                <input
                  type="file"
                  accept=".json"
                  onChange={importData}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        {/* 数据清除 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">数据清除</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <EyeSlashIcon className="w-5 h-5 text-gray-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">清除缓存</h4>
                  <p className="text-sm text-gray-500">清除页面分析缓存和临时数据</p>
                </div>
              </div>
              <button
                onClick={() => handleClearData('cache')}
                disabled={isClearing && clearType === 'cache'}
                className="px-4 py-2 text-sm font-medium text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-md hover:bg-yellow-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isClearing && clearType === 'cache' ? '清除中...' : '清除缓存'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <TrashIcon className="w-5 h-5 text-gray-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">清除历史记录</h4>
                  <p className="text-sm text-gray-500">清除同步日志和操作历史</p>
                </div>
              </div>
              <button
                onClick={() => handleClearData('history')}
                disabled={isClearing && clearType === 'history'}
                className="px-4 py-2 text-sm font-medium text-orange-700 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isClearing && clearType === 'history' ? '清除中...' : '清除历史'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <BugAntIcon className="w-5 h-5 text-purple-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">清除安全日志</h4>
                  <p className="text-sm text-gray-500">清除权限记录、数据泄露事件和审计日志</p>
                </div>
              </div>
              <button
                onClick={() => handleClearData('security')}
                disabled={isClearing && clearType === 'security'}
                className="px-4 py-2 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-md hover:bg-purple-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isClearing && clearType === 'security' ? '清除中...' : '清除日志'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <TrashIcon className="w-5 h-5 text-red-400" />
                <div>
                  <h4 className="text-sm font-medium text-gray-900">清除所有数据</h4>
                  <p className="text-sm text-gray-500">删除所有书签、配置、安全数据等</p>
                </div>
              </div>
              <button
                onClick={() => handleClearData('all')}
                disabled={isClearing && clearType === 'all'}
                className="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isClearing && clearType === 'all' ? '清除中...' : '清除所有'}
              </button>
            </div>
          </div>
        </div>

        {/* 隐私声明 */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <ShieldCheckIcon className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-800 mb-2">隐私与安全承诺</h3>
              <div className="text-sm text-blue-700 space-y-2">
                <p>• 您的书签数据仅存储在本地和您配置的飞书多维表格中</p>
                <p>• 我们不会收集或上传您的个人书签内容</p>
                <p>• 敏感数据使用AES-GCM算法进行本地加密存储</p>
                <p>• 实时监测数据泄露风险，自动脱敏处理敏感信息</p>
                <p>• 详细的权限控制系统，记录所有敏感操作</p>
                <p>• 启用的统计信息仅包含匿名的使用情况数据</p>
                <p>• 所有网络通信均通过HTTPS加密传输</p>
                <p>• 您可以随时导出或删除所有数据，包括安全日志</p>
                <p>• 完整的安全审计追踪，确保数据操作可追溯</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}