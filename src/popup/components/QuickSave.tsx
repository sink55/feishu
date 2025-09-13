import React, { useState, useEffect } from 'react';
import { Plus, Save, Tag, Star, ChevronDown } from 'lucide-react';
import { useBookmarkStore } from '../stores/bookmarkStore';
import type { UserPreferences } from '@/types';

interface QuickSaveProps {
  currentTab: chrome.tabs.Tab | null;
  userPreferences: UserPreferences;
}

export const QuickSave: React.FC<QuickSaveProps> = ({ currentTab, userPreferences }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [remark, setRemark] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isSaving, setIsSaving] = useState(false);

  const { saveBookmark } = useBookmarkStore();

  // 当前标签页变化时重置表单
  useEffect(() => {
    if (currentTab) {
      setTitle(currentTab.title || '');
      setRemark('');
      setSelectedTags(userPreferences.default_tags || []);
      setPriority('medium');
    }
  }, [currentTab, userPreferences.default_tags]);

  const handleQuickSave = async () => {
    if (!currentTab?.url || !currentTab?.title) return;

    try {
      setIsSaving(true);
      
      await saveBookmark({
        title: currentTab.title,
        url: currentTab.url,
        favicon: currentTab.favIconUrl,
        remark: '',
        tags: userPreferences.quick_tags || [],
        priority: 'medium'
      });

      // 显示成功提示
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon-48.png',
        title: '书签已保存',
        message: `已将"${currentTab.title}"快速保存到飞书`
      });

    } catch (error) {
      console.error('Quick save failed:', error);
      // 可以显示错误提示
    } finally {
      setIsSaving(false);
    }
  };

  const handleDetailedSave = async () => {
    if (!currentTab?.url || !title.trim()) return;

    try {
      setIsSaving(true);
      
      await saveBookmark({
        title: title.trim(),
        url: currentTab.url,
        favicon: currentTab.favIconUrl,
        remark: remark.trim(),
        tags: selectedTags,
        priority
      });

      // 重置表单
      setIsExpanded(false);
      setRemark('');
      setSelectedTags(userPreferences.default_tags || []);
      setPriority('medium');

      // 显示成功提示
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon-48.png',
        title: '书签已保存',
        message: `已将"${title}"保存到飞书`
      });

    } catch (error) {
      console.error('Detailed save failed:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  const availableTags = userPreferences.quick_tags || [];

  if (!currentTab?.url) {
    return (
      <div className="text-center py-4 text-gray-500">
        <p className="text-sm">无法获取当前页面信息</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Quick Actions */}
      <div className="flex items-center space-x-2">
        <button
          onClick={handleQuickSave}
          disabled={isSaving}
          className="btn-primary flex-1 flex items-center justify-center space-x-2"
        >
          {isSaving ? (
            <div className="loading-spinner w-4 h-4" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          <span>快速保存</span>
        </button>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="btn-secondary flex items-center space-x-1"
          aria-expanded={isExpanded}
        >
          <span>详细</span>
          <ChevronDown 
            className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
          />
        </button>
      </div>

      {/* Current Page Info */}
      <div className="flex items-start space-x-2 p-2 bg-gray-50 rounded-lg">
        {currentTab.favIconUrl && (
          <img 
            src={currentTab.favIconUrl} 
            alt="" 
            className="w-4 h-4 mt-0.5 flex-shrink-0"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 truncate">
            {currentTab.title}
          </p>
          <p className="text-xs text-gray-500 truncate">
            {currentTab.url}
          </p>
        </div>
      </div>

      {/* Detailed Form */}
      {isExpanded && (
        <div className="space-y-3 fade-in">
          {/* Title Input */}
          <div>
            <label htmlFor="bookmark-title" className="block text-xs font-medium text-gray-700 mb-1">
              标题
            </label>
            <input
              id="bookmark-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input text-sm"
              placeholder="输入书签标题"
            />
          </div>

          {/* Remark Input */}
          <div>
            <label htmlFor="bookmark-remark" className="block text-xs font-medium text-gray-700 mb-1">
              备注
            </label>
            <textarea
              id="bookmark-remark"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              className="textarea text-sm"
              rows={2}
              placeholder="添加备注（可选）"
            />
          </div>

          {/* Tags Selection */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              标签
            </label>
            <div className="flex flex-wrap gap-1">
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center px-2 py-1 text-xs rounded-md transition-colors ${
                    selectedTags.includes(tag)
                      ? 'bg-blue-100 text-blue-700 border border-blue-200'
                      : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
                  }`}
                >
                  <Tag className="w-3 h-3 mr-1" />
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Priority Selection */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              优先级
            </label>
            <div className="flex space-x-2">
              {(['low', 'medium', 'high'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`flex-1 inline-flex items-center justify-center px-3 py-1 text-xs rounded-md transition-colors ${
                    priority === p
                      ? 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                      : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
                  }`}
                >
                  <Star className={`w-3 h-3 mr-1 ${p === 'high' ? 'fill-current' : ''}`} />
                  {p === 'low' ? '低' : p === 'medium' ? '中' : '高'}
                </button>
              ))}
            </div>
          </div>

          {/* Save Button */}
          <button
            onClick={handleDetailedSave}
            disabled={isSaving || !title.trim()}
            className="btn-primary w-full flex items-center justify-center space-x-2"
          >
            {isSaving ? (
              <div className="loading-spinner w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>保存书签</span>
          </button>
        </div>
      )}
    </div>
  );
};