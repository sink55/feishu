import React from 'react';
import { Switch } from '@headlessui/react';
import { useConfigStoreWithExtended } from '../../stores/config';

export function GeneralSettings() {
  const { preferences, updatePreferences } = useConfigStoreWithExtended();

  const handleToggle = (key: keyof typeof preferences, value: boolean) => {
    updatePreferences({ [key]: value });
  };

  const handleThemeChange = (theme: 'light' | 'dark' | 'auto') => {
    updatePreferences({ theme });
  };

  const handleLanguageChange = (language: 'zh' | 'en') => {
    updatePreferences({ language });
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-6">通用设置</h2>
        
        {/* 主题设置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">外观</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">主题</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: 'light', label: '浅色' },
                  { value: 'dark', label: '深色' },
                  { value: 'auto', label: '跟随系统' }
                ].map((theme) => (
                  <button
                    key={theme.value}
                    onClick={() => handleThemeChange(theme.value as any)}
                    className={`p-3 text-sm font-medium rounded-lg border-2 transition-colors ${
                      preferences.theme === theme.value
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">语言</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'zh', label: '中文' },
                  { value: 'en', label: 'English' }
                ].map((lang) => (
                  <button
                    key={lang.value}
                    onClick={() => handleLanguageChange(lang.value as any)}
                    className={`p-3 text-sm font-medium rounded-lg border-2 transition-colors ${
                      preferences.language === lang.value
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 功能设置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">功能选项</h3>
          
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">自动保存书签</h4>
                <p className="text-sm text-gray-500">访问页面时自动提取页面信息并保存</p>
              </div>
              <Switch
                checked={preferences.autoSave}
                onChange={(checked) => handleToggle('autoSave', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.autoSave ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.autoSave ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">显示通知</h4>
                <p className="text-sm text-gray-500">同步完成或出现错误时显示通知</p>
              </div>
              <Switch
                checked={preferences.showNotifications}
                onChange={(checked) => handleToggle('showNotifications', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.showNotifications ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.showNotifications ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">智能分类</h4>
                <p className="text-sm text-gray-500">根据页面内容自动分配标签和优先级</p>
              </div>
              <Switch
                checked={preferences.smartCategories}
                onChange={(checked) => handleToggle('smartCategories', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.smartCategories ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.smartCategories ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">重复检测</h4>
                <p className="text-sm text-gray-500">保存前检查是否已存在相同书签</p>
              </div>
              <Switch
                checked={preferences.duplicateDetection}
                onChange={(checked) => handleToggle('duplicateDetection', checked)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  preferences.duplicateDetection ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    preferences.duplicateDetection ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </Switch>
            </div>
          </div>
        </div>

        {/* 快捷键设置 */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">快捷键</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">快速保存</h4>
                <p className="text-sm text-gray-500">快速保存当前页面为书签</p>
              </div>
              <div className="flex items-center space-x-1 px-3 py-1 bg-gray-100 rounded-md">
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">Ctrl</kbd>
                <span className="text-gray-500">+</span>
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">Shift</kbd>
                <span className="text-gray-500">+</span>
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">S</kbd>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium text-gray-900">保存选中内容</h4>
                <p className="text-sm text-gray-500">保存当前选中的文本为书签备注</p>
              </div>
              <div className="flex items-center space-x-1 px-3 py-1 bg-gray-100 rounded-md">
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">Ctrl</kbd>
                <span className="text-gray-500">+</span>
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">Shift</kbd>
                <span className="text-gray-500">+</span>
                <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded">Q</kbd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}