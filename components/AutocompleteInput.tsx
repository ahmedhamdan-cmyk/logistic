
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

  // تنظيف القائمة لمرة واحدة فقط عند تغير الاقتراحات الأصلية
  const cleanSuggestions = useMemo(() => {
    if (!Array.isArray(suggestions)) return [];
    return Array.from(new Set(suggestions.filter(Boolean)));
  }, [suggestions]);

  // فلترة الاقتراحات بناءً على القيمة المدخلة بكفاءة عالية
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
    <div className="flex flex-col gap-1 relative" ref={wrapperRef}>
      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">{label}</label>
      <div className="relative">
        <input
          required={required}
          type="text"
          name={name}
          value={value}
          onChange={handleInputChange}
          onFocus={() => setShowSuggestions(true)}
          placeholder={placeholder}
          className="w-full bg-gray-50 border-none p-4 rounded-2xl font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-100 transition-all pr-10"
          autoComplete="off"
        />
        <i className="fas fa-chevron-down absolute left-4 top-1/2 -translate-y-1/2 text-[10px] text-gray-300 pointer-events-none"></i>
      </div>
      {showSuggestions && filteredSuggestions.length > 0 && (
        <ul className="absolute z-[100] top-full left-0 right-0 bg-white border border-gray-100 rounded-[24px] shadow-2xl mt-2 max-h-56 overflow-y-auto divide-y divide-gray-50 overflow-hidden shadow-indigo-100/50">
          {filteredSuggestions.map((suggestion, index) => (
            <li
              key={index}
              onClick={() => selectSuggestion(suggestion)}
              className="px-5 py-4 hover:bg-indigo-50 cursor-pointer text-sm font-bold text-gray-700 transition-colors"
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export default AutocompleteInput;
