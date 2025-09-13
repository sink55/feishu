import React, { useState, useEffect } from 'react';
import { Cog6ToothIcon, BookmarkIcon, CloudArrowUpIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import { GeneralSettings } from './components/GeneralSettings';
import { FeishuSettings } from './components/FeishuSettings';
import { SyncSettings } from './components/SyncSettings';
import { PrivacySettings } from './components/PrivacySettings';
import { useConfigStore } from '../stores/config';

type SettingsTab = 'general' | 'feishu' | 'sync' | 'privacy';

const tabs = [
  { id: 'general' as const, name: '通用', icon: Cog6ToothIcon },
  { id: 'feishu' as const, name: '飞书配置', icon: BookmarkIcon },
  { id: 'sync' as const, name: '同步设置', icon: CloudArrowUpIcon },
  { id: 'privacy' as const, name: '隐私安全', icon: ShieldCheckIcon },
];

export function OptionsApp() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const { loadConfig } = useConfigStore();

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const renderContent = () => {
    switch (activeTab) {
      case 'general':
        return <GeneralSettings />;
      case 'feishu':
        return <FeishuSettings />;
      case 'sync':
        return <SyncSettings />;
      case 'privacy':
        return <PrivacySettings />;
      default:
        return <GeneralSettings />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow-sm rounded-lg overflow-hidden">
          <div className="flex">
            {/* 侧边栏 */}
            <div className="w-64 bg-gray-50 border-r border-gray-200">
              <div className="p-6">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                    <BookmarkIcon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-semibold text-gray-900">飞书书签同步</h1>
                    <p className="text-sm text-gray-500">浏览器扩展设置</p>
                  </div>
                </div>
              </div>
              
              <nav className="px-3 pb-6">
                <ul className="space-y-1">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <li key={tab.id}>
                        <button
                          onClick={() => setActiveTab(tab.id)}
                          className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                            activeTab === tab.id
                              ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-600'
                              : 'text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          <Icon className="w-5 h-5 mr-3" />
                          {tab.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            {/* 主内容区域 */}
            <div className="flex-1">
              <div className="p-8">
                {renderContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}