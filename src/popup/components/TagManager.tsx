import React, { useState, useRef, useEffect } from 'react';
import { Tag, Plus, X, Edit2, Trash2, TrendingUp } from 'lucide-react';
import { useSearchStore } from '../../stores/search';
import { useBookmarkStore } from '../stores/bookmarkStore';

interface TagManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TagManager: React.FC<TagManagerProps> = ({ isOpen, onClose }) => {
  const { allTags, popularTags, tagUsageCount, updateTags } = useSearchStore();
  const { updateBookmark, deleteBookmark } = useBookmarkStore();
  
  const [newTagName, setNewTagName] = useState('');
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editTagName, setEditTagName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  const inputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      updateTags();
    }
  }, [isOpen, updateTags]);

  useEffect(() => {
    if (isCreating && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isCreating]);

  useEffect(() => {
    if (editingTag && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingTag]);

  const filteredTags = allTags.filter(tag =>
    tag.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCreateTag = async () => {
    const trimmedName = newTagName.trim();
    if (!trimmedName || allTags.includes(trimmedName)) {
      return;
    }

    // 这里可以添加创建标签的逻辑
    // 实际上标签是通过书签使用自动创建的
    setNewTagName('');
    setIsCreating(false);
    await updateTags();
  };

  const handleEditTag = async (oldTag: string, newTag: string) => {
    const trimmedNewTag = newTag.trim();
    if (!trimmedNewTag || trimmedNewTag === oldTag) {
      setEditingTag(null);
      setEditTagName('');
      return;
    }

    if (allTags.includes(trimmedNewTag)) {
      alert('标签已存在');
      return;
    }

    try {
      // 更新所有使用该标签的书签
      const bookmarks = await chrome.storage.local.get('bookmarks');
      const bookmarkList = bookmarks.bookmarks || [];
      
      const updatedBookmarks = bookmarkList.map((bookmark: any) => {
        if (bookmark.tags.includes(oldTag)) {
          return {
            ...bookmark,
            tags: bookmark.tags.map((tag: string) => 
              tag === oldTag ? trimmedNewTag : tag
            )
          };
        }
        return bookmark;
      });

      await chrome.storage.local.set({ bookmarks: updatedBookmarks });
      await updateTags();
      
      setEditingTag(null);
      setEditTagName('');
    } catch (error) {
      console.error('Failed to rename tag:', error);
      alert('重命名标签失败');
    }
  };

  const handleDeleteTag = async (tag: string) => {
    if (!confirm(`确定要删除标签 "${tag}" 吗？这将从所有书签中移除该标签。`)) {
      return;
    }

    try {
      // 从所有书签中移除该标签
      const bookmarks = await chrome.storage.local.get('bookmarks');
      const bookmarkList = bookmarks.bookmarks || [];
      
      const updatedBookmarks = bookmarkList.map((bookmark: any) => ({
        ...bookmark,
        tags: bookmark.tags.filter((t: string) => t !== tag)
      }));

      await chrome.storage.local.set({ bookmarks: updatedBookmarks });
      await updateTags();
    } catch (error) {
      console.error('Failed to delete tag:', error);
      alert('删除标签失败');
    }
  };

  const startEditing = (tag: string) => {
    setEditingTag(tag);
    setEditTagName(tag);
  };

  const cancelEditing = () => {
    setEditingTag(null);
    setEditTagName('');
  };

  const handleKeyDown = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      action();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (isCreating) {
        setIsCreating(false);
        setNewTagName('');
      } else if (editingTag) {
        cancelEditing();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Tag className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">标签管理</h2>
            <span className="text-sm text-gray-500">({allTags.length} 个标签)</span>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Search and Create */}
          <div className="mb-6 space-y-3">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="搜索标签..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            
            {!isCreating ? (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full flex items-center justify-center space-x-2 px-4 py-2 text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>创建新标签</span>
              </button>
            ) : (
              <div className="flex space-x-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, handleCreateTag)}
                  placeholder="输入标签名称..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <button
                  onClick={handleCreateTag}
                  disabled={!newTagName.trim()}
                  className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  创建
                </button>
                <button
                  onClick={() => {
                    setIsCreating(false);
                    setNewTagName('');
                  }}
                  className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  取消
                </button>
              </div>
            )}
          </div>

          {/* Popular Tags */}
          {popularTags.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center space-x-1">
                <TrendingUp className="w-4 h-4" />
                <span>热门标签</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {popularTags.slice(0, 10).map((tag) => (
                  <div
                    key={tag}
                    className="inline-flex items-center px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                  >
                    <Tag className="w-3 h-3 mr-1" />
                    <span>{tag}</span>
                    <span className="ml-2 text-xs text-blue-500">
                      {tagUsageCount[tag] || 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Tags */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              所有标签 ({filteredTags.length})
            </h3>
            
            {filteredTags.length > 0 ? (
              <div className="space-y-2">
                {filteredTags.map((tag) => (
                  <div
                    key={tag}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg group hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center space-x-3 flex-1">
                      <Tag className="w-4 h-4 text-gray-400" />
                      
                      {editingTag === tag ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editTagName}
                          onChange={(e) => setEditTagName(e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, () => handleEditTag(tag, editTagName))}
                          className="flex-1 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      ) : (
                        <span className="flex-1 text-gray-900">{tag}</span>
                      )}
                      
                      <span className="text-xs text-gray-500 bg-gray-200 px-2 py-1 rounded-full">
                        {tagUsageCount[tag] || 0} 次使用
                      </span>
                    </div>

                    <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {editingTag === tag ? (
                        <>
                          <button
                            onClick={() => handleEditTag(tag, editTagName)}
                            className="p-1 text-green-600 hover:text-green-800 transition-colors"
                            title="保存"
                          >
                            <X className="w-4 h-4 rotate-45" />
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="p-1 text-gray-600 hover:text-gray-800 transition-colors"
                            title="取消"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEditing(tag)}
                            className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                            title="编辑"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTag(tag)}
                            className="p-1 text-red-600 hover:text-red-800 transition-colors"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                {searchTerm ? (
                  <p>未找到匹配的标签</p>
                ) : (
                  <p>还没有任何标签</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};