import React, { useState, useRef, useEffect, useMemo, memo } from 'react';

interface Props {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  suggestions: string[];
  placeholder: string;
  required?: boolean;
}

const AutocompleteInput: React.FC<Props> = memo(({ label, name, value, onChange, suggestions = [], placeholder, required }) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const cleanSuggestions = useMemo(() => {
    if (!Array.isArray(suggestions)) return [];
    return Array.from(new Set(suggestions.filter(Boolean)));
  }, [suggestions]);

  const filteredSuggestions = useMemo(() => {
    if (!showSuggestions) return [];
    if (!value) return cleanSuggestions.slice(0, 10);
    const searchVal = value.toLowerCase();
    return cleanSuggestions
      .filter(s => s.toLowerCase().includes(searchVal))
      .slice(0, 15);
  }, [value, cleanSuggestions, showSuggestions]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e);
    if (!showSuggestions) setShowSuggestions(true);
  };

  const selectSuggestion = (suggestion: string) => {
    onChange({ target: { name, value: suggestion } } as any);
    setShowSuggestions(false);
  };

  return (
    <div className="flex flex-col relative w-full" ref={wrapperRef}>
      <label className="text-[11px] font-black text-gray-500 px-1 mb-1.5">{label}</label>
      <div className="relative group">
        <input
          required={required}
          type="text"
          name={name}
          value={value}
          onChange={handleInputChange}
          onFocus={() => setShowSuggestions(true)}
          placeholder={placeholder}
          className="w-full bg-[#F8F9FD] border-transparent p-4 rounded-[18px] font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-50 shadow-sm transition-all group-hover:bg-[#F2F4F9] text-sm"
          autoComplete="off"
        />
        <i className="fas fa-chevron-down absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-hover:text-indigo-300 transition-colors pointer-events-none text-[9px]"></i>
      </div>
      
      {showSuggestions && filteredSuggestions.length > 0 && (
        <ul className="absolute z-[110] top-[calc(100%+6px)] left-0 right-0 bg-white border border-gray-100 rounded-[24px] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.1)] max-h-52 overflow-y-auto divide-y divide-gray-50 animate-in fade-in slide-in-from-top-2 duration-300">
          {filteredSuggestions.map((suggestion, index) => (
            <li
              key={index}
              onClick={() => selectSuggestion(suggestion)}
              className="px-5 py-3 hover:bg-indigo-50 cursor-pointer text-xs font-bold text-gray-700 transition-all flex items-center justify-between"
            >
              <span>{suggestion}</span>
              <i className="fas fa-plus text-[8px] text-gray-200"></i>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default AutocompleteInput;