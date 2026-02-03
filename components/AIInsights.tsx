
import React, { useState } from 'react';
import { GoogleGenAI } from "@google/genai";
import { TransportRecord, Release } from '../types';
import { Language, translations } from '../utils/translations';

interface Props {
  records: TransportRecord[];
  releases: Release[];
  lang: Language;
}

const AIInsights: React.FC<Props> = ({ records, releases, lang }) => {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const t = translations[lang];

  const generateAnalysis = async () => {
    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // إعداد البيانات للذكاء الاصطناعي بشكل ملخص
      const summary = {
        totalTrips: records.length,
        totalWeight: records.reduce((s, r) => s + (r.weight || 0), 0),
        sites: Array.from(new Set(records.map(r => r.unloadingSite))),
        contractors: Array.from(new Set(records.map(r => r.contractorName))),
        topContractor: records.reduce((acc: any, curr) => {
          acc[curr.contractorName] = (acc[curr.contractorName] || 0) + 1;
          return acc;
        }, {})
      };

      const prompt = `
        حلل بيانات نقل الخامات التالية وقدم تقريراً احترافياً مختصراً باللغة ${lang === 'ar' ? 'العربية' : 'الإنجليزية'}:
        - إجمالي النقلات: ${summary.totalTrips}
        - إجمالي الأوزان: ${summary.totalWeight} طن
        - عدد المواقع النشطة: ${summary.sites.length}
        - قائمة المواقع: ${summary.sites.join(', ')}
        - قائمة المقاولين: ${summary.contractors.join(', ')}
        
        المطلوب:
        1. تقييم عام لمستوى الإنجاز.
        2. ملاحظات حول توزيع النقلات بين المواقع.
        3. توصيات لتحسين كفاءة النقل وتقليل الوقت.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      setAnalysis(response.text || '');
    } catch (error) {
      console.error("AI Analysis Error:", error);
      setAnalysis(lang === 'ar' ? "عذراً، فشل في الاتصال بذكاء المنصة." : "Sorry, AI connection failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-[40px] shadow-2xl border border-indigo-100 animate-in fade-in zoom-in duration-500 overflow-hidden relative">
      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl -mr-16 -mt-16"></div>
      
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-6 relative z-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-200">
            <i className="fas fa-brain text-2xl"></i>
          </div>
          <div className="text-right">
            <h3 className="text-2xl font-black text-slate-800">{lang === 'ar' ? 'محلل الذكاء الاصطناعي' : 'AI Operational Insights'}</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{lang === 'ar' ? 'تحليل ذكي للبيانات التشغيلية' : 'Smart operational data analysis'}</p>
          </div>
        </div>
        
        <button 
          onClick={generateAnalysis}
          disabled={loading || records.length === 0}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-black text-sm transition-all shadow-xl shadow-indigo-100 flex items-center gap-3 disabled:opacity-50"
        >
          {loading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-wand-sparkles"></i>}
          {lang === 'ar' ? 'توليد رؤى ذكية' : 'Generate Smart Insights'}
        </button>
      </div>

      <div className="relative z-10">
        {!analysis && !loading && (
          <div className="py-20 text-center border-2 border-dashed border-slate-100 rounded-[30px] bg-slate-50/30">
            <i className="fas fa-chart-line text-4xl text-slate-200 mb-4"></i>
            <p className="text-slate-400 font-bold">{lang === 'ar' ? 'اضغط على الزر أعلاه لبدء تحليل البيانات الحالية' : 'Click the button above to start analyzing current data'}</p>
          </div>
        )}

        {loading && (
          <div className="py-20 text-center space-y-4">
            <div className="flex justify-center gap-2">
              <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce delay-75"></div>
              <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce delay-150"></div>
              <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce delay-300"></div>
            </div>
            <p className="text-indigo-600 font-black animate-pulse">{lang === 'ar' ? 'جاري معالجة البيانات وبناء الرؤى...' : 'Processing data and building insights...'}</p>
          </div>
        )}

        {analysis && (
          <div className="p-8 bg-indigo-50/50 rounded-[30px] border border-indigo-100 text-slate-700 leading-relaxed whitespace-pre-line text-right font-medium">
            <div className="flex justify-between items-start mb-4">
               <span className="bg-indigo-600 text-white text-[10px] px-3 py-1 rounded-full font-black uppercase">التقرير الذكي</span>
               <button onClick={() => setAnalysis(null)} className="text-slate-300 hover:text-red-500 transition-colors"><i className="fas fa-times"></i></button>
            </div>
            {analysis}
          </div>
        )}
      </div>
    </div>
  );
};

export default AIInsights;
