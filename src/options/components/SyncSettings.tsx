import React, { useState, useEffect } from 'react';
import { Switch } from '@headlessui/react';
import { ClockIcon, ArrowPathIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { useConfigStore } from '../../stores/config';
import { useSyncStore } from '../../stores/sync';

export function SyncSettings() {
  const { syncConfig, updateSyncConfig } = useConfigStore();
  const { syncStatus, lastSyncTime, startSync, resetSyncData } = useSyncStore();
  const [isResetting, setIsResetting] = useState(false);

  const handleToggle = (key: keyof typeof syncConfig, value: boolean) => {
    updateSyncConfig({ [key]: value });
  };

  const handleIntervalChange = (interval: number) => {
    updateSyncConfig({ syncInterval: interval });
  };

  const handleBatchSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value);
    if (!isNaN(value) && value > 0 && value <= 1000) {
      updateSyncConfig({ batchSize: value });
    }
  };

  const handleManualSync = async () => {
    try {
      await startSync();
    } catch (error) {
      console.error('Manual sync failed:', error);
    }
  };

  const handleResetData = async () => {
    if (!confirm('确定要重置所有同步数据吗？此操作不可逆转。')) {
      return;
    }

    setIsResetting(true);
    try {
      await resetSyncData();
      alert('同步数据已重置');
    } catch (error) {
      alert('重置失败：' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setIsResetting(false);
    }
  };

  const formatLastSyncTime = (time: number | null) => {
    if (!time) return '从未同步';
    const date = new Date(time);
    return date.toLocaleString('zh-CN');
  };

  const getSyncStatusText = (status: typeof syncStatus) => {
    switch (status) {
      case 'idle': return '空闲';
      case 'syncing': return '同步中';
      case 'success': return '同步成功';
      case 'error': return '同步失败';
      default: return '未知状态';
    }
  };

  const getSyncStatusColor = (status: typeof syncStatus) => {
    switch (status) {
      case 'idle': return 'text-gray-600';
      case 'syncing': return 'text-blue-600';
      case 'success': return 'text-green-600';
      case 'error': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">同步设置</h2>
        
        {/* 同步状态 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">同步状态</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <ClockIcon className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-900">当前状态</p>
                  <p className={`text-sm ${getSyncStatusColor(syncStatus)}`}>
                    {getSyncStatusText(syncStatus)}
                  </p>
                </div>
              </div>
              <button
                onClick={handleManualSync}
                disabled={syncStatus === 'syncing'}
                className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowPathIcon className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>{syncStatus === 'syncing' ? '同步中...' : '立即同步'}</span>
              </button>
            </div>

            <div className="flex items-center space-x-3">
              <ClockIcon className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-900">上次同步</p>
                <p className="text-sm text-gray-600">{formatLastSyncTime(lastSyncTime)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* 自动同步设置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">自动同步</h3>
          
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">启用自动同步</h4>
                <p className="text-sm text-gray-500">定期将本地书签与飞书多维表格同步</p>
              </div>
              <Switch
                checked={syncConfig.autoSync}
                onChange={(checked) => handleToggle('autoSync', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  syncConfig.autoSync ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    syncConfig.autoSync ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            {syncConfig.autoSync && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  同步间隔
                </label>
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { value: 5, label: '5分钟' },
                    { value: 15, label: '15分钟' },
                    { value: 30, label: '30分钟' },
                    { value: 60, label: '1小时' }
                  ].map((interval) => (
                    <button
                      key={interval.value}
                      onClick={() => handleIntervalChange(interval.value)}
                      className={`p-3 text-sm font-medium rounded-lg border-2 transition-colors ${
                        syncConfig.syncInterval === interval.value
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {interval.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 同步选项 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">同步选项</h3>
          
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">双向同步</h4>
                <p className="text-sm text-gray-500">从飞书同步书签到本地，同时上传本地书签</p>
              </div>
              <Switch
                checked={syncConfig.bidirectionalSync}
                onChange={(checked) => handleToggle('bidirectionalSync', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  syncConfig.bidirectionalSync ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    syncConfig.bidirectionalSync ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">增量同步</h4>
                <p className="text-sm text-gray-500">只同步变更的书签，提高同步效率</p>
              </div>
              <Switch
                checked={syncConfig.incrementalSync}
                onChange={(checked) => handleToggle('incrementalSync', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  syncConfig.incrementalSync ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    syncConfig.incrementalSync ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">冲突解决</h4>
                <p className="text-sm text-gray-500">同步时如何处理数据冲突</p>
              </div>
              <select
                value={syncConfig.conflictResolution}
                onChange={(e) => updateSyncConfig({ 
                  conflictResolution: e.target.value as any 
                })}
                className="px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="remote">优先远程</option>
                <option value="local">优先本地</option>
                <option value="manual">手动处理</option>
                <option value="merge">智能合并</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                批量大小
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={syncConfig.batchSize}
                onChange={handleBatchSizeChange}
                className="w-32 px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="mt-1 text-sm text-gray-500">
                每次同步处理的书签数量（1-1000）
              </p>
            </div>
          </div>
        </div>

        {/* 数据管理 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">数据管理</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">重置同步数据</h4>
                <p className="text-sm text-gray-500">清除所有同步记录，重新开始同步</p>
              </div>
              <button
                onClick={handleResetData}
                disabled={isResetting}
                className="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResetting ? '重置中...' : '重置数据'}
              </button>
            </div>
          </div>

          <div className="mt-6 bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <ExclamationTriangleIcon className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-700">
                <p className="font-medium mb-1">注意事项</p>
                <ul className="space-y-1 text-xs">
                  <li>• 重置数据会清除所有同步记录，但不会删除已保存的书签</li>
                  <li>• 下次同步时会将所有本地书签重新上传到飞书</li>
                  <li>• 如果飞书中已有数据，可能会产生重复记录</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}