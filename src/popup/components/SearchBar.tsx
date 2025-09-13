import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Filter, Clock, Tag } from 'lucide-react';
import { useSearchStore } from '../../stores/search';

interface SearchBarProps {
  onFiltersToggle?: () => void;
  showFilters?: boolean;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  onFiltersToggle,
  showFilters = false,
  className = ''
}) => {
  const {
    query,
    search,
    clearSearch,
    recentSearches,
    getTagSuggestions,
    addToHistory,
    isSearching
  } = useSearchStore();

  const [inputValue, setInputValue] = useState(query);
  const [isFocused, setIsFocused] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  useEffect(() => {
    const delayedSearch = setTimeout(() => {
      if (inputValue.trim()) {
        search(inputValue.trim());
      } else if (inputValue === '') {
        clearSearch();
      }
    }, 300);

    return () => clearTimeout(delayedSearch);
  }, [inputValue, search, clearSearch]);

  useEffect(() => {
    // 生成建议
    if (inputValue.trim()) {
      const tagSuggestions = getTagSuggestions(inputValue);
      const historySuggestions = recentSearches.filter(recent => 
        recent.toLowerCase().includes(inputValue.toLowerCase()) &&
        recent !== inputValue
      ).slice(0, 3);
      
      setSuggestions([...historySuggestions, ...tagSuggestions].slice(0, 8));
    } else {
      setSuggestions(recentSearches.slice(0, 5));
    }
  }, [inputValue, recentSearches, getTagSuggestions]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setActiveSuggestion(-1);
    if (isFocused) {
      setShowSuggestions(true);
    }
  };

  const handleInputFocus = () => {
    setIsFocused(true);
    setShowSuggestions(true);
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    // 延迟隐藏，允许点击建议
    setTimeout(() => setShowSuggestions(false), 150);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestion(prev => 
        prev < suggestions.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestion(prev => prev > 0 ? prev - 1 : -1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeSuggestion >= 0) {
        selectSuggestion(suggestions[activeSuggestion]);
      } else if (inputValue.trim()) {
        search(inputValue.trim());
        setShowSuggestions(false);
        inputRef.current?.blur();
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      inputRef.current?.blur();
    }
  };

  const selectSuggestion = (suggestion: string) => {
    setInputValue(suggestion);
    search(suggestion);
    setShowSuggestions(false);
    addToHistory(suggestion);
  };

  const handleClear = () => {
    setInputValue('');
    clearSearch();
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <div className={`relative flex items-center border rounded-lg transition-colors ${
        isFocused ? 'border-blue-500 ring-2 ring-blue-100' : 'border-gray-300'
      }`}>
        {/* Search Icon */}
        <Search className={`w-4 h-4 ml-3 transition-colors ${
          isFocused ? 'text-blue-500' : 'text-gray-400'
        }`} />
        
        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          onKeyDown={handleKeyDown}
          placeholder="搜索书签..."
          className="flex-1 px-3 py-2 text-sm bg-transparent border-none outline-none placeholder-gray-400"
        />
        
        {/* Clear Button */}
        {inputValue && (
          <button
            onClick={handleClear}
            className="p-1 mr-1 text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="清除搜索"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Filter Toggle Button */}
        {onFiltersToggle && (
          <button
            onClick={onFiltersToggle}
            className={`p-1 mr-2 transition-colors rounded ${
              showFilters 
                ? 'text-blue-600 bg-blue-50' 
                : 'text-gray-400 hover:text-gray-600'
            }`}
            aria-label="过滤器"
          >
            <Filter className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 搜索建议 */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto">
          {suggestions.map((suggestion, index) => {
            const isRecent = recentSearches.includes(suggestion);
            const isTag = !isRecent && getTagSuggestions(inputValue).includes(suggestion);
            
            return (
              <button
                key={suggestion}
                onClick={() => selectSuggestion(suggestion)}
                className={`w-full px-3 py-2 text-left flex items-center space-x-2 hover:bg-gray-50 transition-colors text-sm ${
                  index === activeSuggestion ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                }`}
              >
                {isRecent ? (
                  <Clock className="w-4 h-4 text-gray-400" />
                ) : isTag ? (
                  <Tag className="w-4 h-4 text-gray-400" />
                ) : (
                  <Search className="w-4 h-4 text-gray-400" />
                )}
                <span className="flex-1 truncate">{suggestion}</span>
                {isRecent && (
                  <span className="text-xs text-gray-400">最近</span>
                )}
                {isTag && (
                  <span className="text-xs text-gray-400">标签</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 搜索状态指示器 */}
      {isSearching && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-40 p-3">
          <div className="flex items-center space-x-2 text-gray-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span className="text-sm">搜索中...</span>
          </div>
        </div>
      )}
    </div>
  );
};