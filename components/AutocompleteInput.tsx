
import React, { useState, useRef, useEffect } from 'react';

interface Props {
  label: string;
  name: string;
  value: string;
  onChange: (e: any) => void;
  suggestions: string[];
  placeholder: string;
  required?: boolean;
}

const AutocompleteInput: React.FC<Props> = ({ label, name, value, onChange, suggestions, placeholder, required }) => {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = suggestions.filter(s => s && s.toLowerCase().includes(value.toLowerCase())).slice(0, 10);

  useEffect(() => {
    const click = (e: any) => { if (ref.current && !ref.current.contains(e.target)) setShow(false); };
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, []);

  return (
    <div className="flex flex-col gap-2 relative" ref={ref}>
      <label className="text-[10px] font-black text-gray-400 uppercase px-2">{label}</label>
      <input 
        required={required} 
        autoComplete="off"
        type="text" 
        name={name} 
        value={value} 
        onChange={onChange} 
        onFocus={() => setShow(true)}
        placeholder={placeholder} 
        className="bg-gray-50 p-4 rounded-2xl font-bold border-2 border-transparent focus:border-indigo-100 outline-none transition-all" 
      />
      {show && filtered.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-[100] mt-2 bg-white border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2">
          {filtered.map((s, i) => (
            <div key={i} onClick={() => { onChange({ target: { name, value: s }}); setShow(false); }} className="p-3 hover:bg-indigo-50 cursor-pointer font-bold text-sm text-gray-700">
              {s}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AutocompleteInput;
