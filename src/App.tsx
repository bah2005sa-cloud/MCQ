/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  FileText, 
  Settings, 
  Play, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ChevronRight, 
  ChevronLeft, 
  RotateCcw, 
  Instagram,
  BrainCircuit,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import ReactMarkdown from 'react-markdown';

// --- Types ---

type Language = 'ar' | 'en';

const translations = {
  ar: {
    setupTitle: "إعدادات الاختبار",
    numQuestions: "عدد الأسئلة",
    difficulty: "مستوى الصعوبة",
    easy: "سهل",
    medium: "متوسط",
    hard: "صعب",
    additionalInstructions: "تعليمات إضافية",
    instructionsPlaceholder: "مثال: ركز على الفصل الثالث...",
    generateBtn: "توليد الأسئلة الذكية",
    mainTitle: "CH.B AI MCQ",
    mainSubtitle: "ارفع مستندك ودع الذكاء الاصطناعي يختبر معلوماتك",
    uploadPlaceholder: "اسحب الملف هنا أو انقر للرفع",
    uploadSuccess: "تم التعرف على المستند بنجاح",
    fileSupport: "ندعم ملفات PDF, DOCX, TXT",
    readyToGenerate: "جاهز للتوليد",
    processing: "جاري المعالجة...",
    extractingText: "نحلل المستند الخاص بك الآن باستخلاص النصوص...",
    generatingQuestions: "محرك Gemini Pro يقوم بإنشاء أسئلة ذكية متوافقة مع محتوى المستند...",
    questionPrefix: "س",
    timeElapsed: "المدة الزمنية",
    prevBtn: "السابق",
    nextBtn: "التالي",
    finishBtn: "إنهاء الاختبار",
    finalResult: "النتيجة النهائية",
    correctAnswers: "الإجابات الصحيحة",
    evaluation: "التقييم",
    expert: "خبير متميز",
    veryGood: "جيد جداً",
    needsReview: "بحاجة للمراجعة",
    restartBtn: "إعادة الاختبار",
    contactDev: "تواصل مع المطور",
    reviewTitle: "مراجعة الأسئلة وتفسير النتائج",
    explanationTitle: "التفسير التعليمي",
    home: "الرئيسية",
    about: "عن النظام",
    rightsReserved: "جميع الحقوق محفوظة © CH.B",
    developedBy: "صمم وطور بواسطة فريق CH.B",
    fileRequired: "يرجى اختيار ملف أولاً",
    extractionError: "فشل في استخراج النص من المستند",
    invalidFormat: "تنسيق استجابة الخادم غير صالح",
    emptyDoc: "المستند فارغ أو غير مقروء",
    generationError: "حدث خطأ أثناء إنشاء الاختبار",
    unsupportedType: "تنسيق الملف غير مدعوم",
    pdfEngineError: "فشل محرك قراءة الملفات - يرجى المحاولة مرة أخرى أو استخدام ملف بتنسيق Docx/Txt",
    emptyDocError: "المستند فارغ أو لم يتم العثور على نص قابل للقراءة",
    langToggle: "English",
    submitAnswer: "تأكيد الإجابة"
  },
  en: {
    setupTitle: "Quiz Settings",
    numQuestions: "Number of Questions",
    difficulty: "Difficulty Level",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    additionalInstructions: "Additional Instructions",
    instructionsPlaceholder: "Example: Focus on chapter three...",
    generateBtn: "Generate AI Questions",
    mainTitle: "CH.B AI MCQ",
    mainSubtitle: "Upload your document and let AI test your knowledge",
    uploadPlaceholder: "Drag and drop file here or click to upload",
    uploadSuccess: "Document recognized successfully",
    fileSupport: "We support PDF, DOCX, TXT files",
    readyToGenerate: "Ready to generate",
    processing: "Processing...",
    extractingText: "Analyzing your document by extracting text...",
    generatingQuestions: "Gemini Pro engine is generating smart questions compatible with the document...",
    questionPrefix: "Question",
    timeElapsed: "Time Elapsed",
    prevBtn: "Previous",
    nextBtn: "Next",
    finishBtn: "Finish Quiz",
    finalResult: "Final Result",
    correctAnswers: "Correct Answers",
    evaluation: "Evaluation",
    expert: "Distinguished Expert",
    veryGood: "Very Good",
    needsReview: "Needs Review",
    restartBtn: "Restart Quiz",
    contactDev: "Contact Developer",
    reviewTitle: "Review Questions and Explanations",
    explanationTitle: "Educational Explanation",
    home: "Home",
    about: "About",
    rightsReserved: "All rights reserved © CH.B",
    developedBy: "Designed and developed by CH.B Team",
    fileRequired: "Please select a file first",
    extractionError: "Failed to extract text from document",
    invalidFormat: "Invalid server response format",
    emptyDoc: "Document is empty or unreadable",
    generationError: "An error occurred while creating the quiz",
    unsupportedType: "Unsupported file format",
    pdfEngineError: "PDF reading engine failed - please try again or use Docx/Txt format",
    emptyDocError: "Document is empty or no readable text found",
    langToggle: "العربية",
    submitAnswer: "Submit Answer"
  }
};

interface Question {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

interface QuizResult {
  score: number;
  total: number;
  answers: number[]; // user answers
  timeSpent: number;
  date: string;
}

type AppState = 'setup' | 'generating' | 'quiz' | 'results';

// --- Components ---

export default function App() {
  const [state, setState] = useState<AppState>('setup');
  const [file, setFile] = useState<File | null>(null);
  const [numQuestions, setNumQuestions] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const [instructions, setInstructions] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [timer, setTimer] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [language, setLanguage] = useState<Language>('ar');
  const [isRevealed, setIsRevealed] = useState(false);

  const t = translations[language];

  // Timer logic
  useEffect(() => {
    let interval: any;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimer((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // --- Handlers ---

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const generateQuiz = async () => {
    if (!file) {
      setError(t.fileRequired);
      return;
    }

    setState('generating');
    setError(null);

    try {
      // 1. Extract text via Backend
      setIsExtracting(true);
      const formData = new FormData();
      formData.append('file', file);

      const extractResponse = await fetch('/api/extract-text', {
        method: 'POST',
        body: formData,
      });

      if (!extractResponse.ok) {
        let errorMessage = t.extractionError;
        try {
          const contentType = extractResponse.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errorData = await extractResponse.json();
            errorMessage = errorData.error || errorMessage;
          }
        } catch (e) {
          console.error("Error parsing error response:", e);
        }
        throw new Error(errorMessage);
      }

      const contentType = extractResponse.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error(t.invalidFormat);
      }

      const { text: documentContent } = await extractResponse.json();
      setIsExtracting(false);

      if (!documentContent || documentContent.trim().length === 0) {
        throw new Error(t.emptyDoc);
      }

      // 2. Generate MCQs via Gemini (Frontend)
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const prompt = language === 'ar' 
        ? `أنت خبير أكاديمي متخصص في صياغة الاختبارات الجامعية والمعايير التعليمية العالية. 
مهمتك هي إنشاء ${numQuestions} سؤال اختيار من متعدد (MCQ) بمستوى أكاديمي جامعي رصين بناءً على محتوى المستند المرفق.

المتطلبات الأكاديمية:
1. محاكاة النمط: يرجى محاكاة نمط وطريقة طرح الأسئلة، وطول الخيارات، واللغة المستخدمة الموجودة في المستند المرفق بصورة دقيقة (إذا كان المستند يحتوي على أسئلة سابقة).
2. مستوى الصعوبة: ${difficulty === 'easy' ? 'أساسي (مفاهيم محورية)' : difficulty === 'medium' ? 'متوسط (تحليل وتطبيق)' : 'متقدم (تفكير نقدي وتركيب)'}.
3. التميز العلمي: استخدم مصطلحات أكاديمية دقيقة وتجنب الأسئلة السطحية. ركز على المفاهيم العميقة، العلاقات بين الأفكار، والاستنتاجات العلمية.
4. صياغة الخيارات: يجب أن تكون الخيارات ذكية ومتقاربة علمياً (Distractors) لاختبار مدى فهم الطالب بدقة، مع وجود إجابة واحدة صحيحة لا لبس فيها.
5. التفسير التعليمي: يجب أن يكون التفسير موجزاً ومباشراً (جملة واحدة أو جملتين) لتسريع الأداء وتحليل الفهم السريع.

تعليمات إضافية من المستخدم: ${instructions || 'لا يوجد'}

المحتوى المراد تحليله:
${documentContent.substring(0, 15000)}

يجب إخراج النتيجة كـ JSON Array حصراً وتجنب أي نص خارج المصفوفة:
[
  {
    "question": "صيغة السؤال الأكاديمية هنا",
    "options": ["خيار علمي 1", "خيار علمي 2", "خيار علمي 3", "خيار علمي 4"],
    "correctAnswer": 0,
    "explanation": "تقديم شرح أكاديمي مفصل ومنطقي للإجابة ولماذا تم استبعاد البدائل الأخرى."
  }
]`
        : `You are an academic expert specializing in university-level assessment design and higher education standards.
Your task is to generate ${numQuestions} high-quality Multiple Choice Questions (MCQ) at an advanced academic level based on the provided document.

Academic Requirements:
1. Style Mimicry: Please closely mimic the style, method of asking questions, length of options, and language of the questions found in the provided document (if it contains past questions).
2. Difficulty Level: ${difficulty === 'easy' ? 'Foundational (Core concepts)' : difficulty === 'medium' ? 'Intermediate (Analysis and application)' : 'Advanced (Critical thinking and synthesis)'}.
3. Scientific Precision: Use precise academic terminology and avoid superficial questions. Focus on deep concepts, relationships between ideas, and scientific inferences.
4. Option Design: Options must be intellectually challenging and scientifically plausible (Distractors) to accurately test student understanding, with exactly one unambiguous correct answer.
5. Educational Explanation: Explanations must be concise and direct (1-2 sentences) to ensure fast generation and quick reading.

Additional user instructions: ${instructions || 'None'}

Content to analyze:
${documentContent.substring(0, 15000)}

The output must be strictly a JSON Array without any leading or trailing text:
[
  {
    "question": "Academic question phrasing here",
    "options": ["Scientific option 1", "Scientific option 2", "Scientific option 3", "Scientific option 4"],
    "correctAnswer": 0,
    "explanation": "Provide a detailed, logical academic justification for the answer and the exclusion of other alternatives."
  }
]`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { 
                  type: Type.ARRAY, 
                  items: { type: Type.STRING },
                  minItems: 4,
                  maxItems: 4
                },
                correctAnswer: { type: Type.INTEGER },
                explanation: { type: Type.STRING }
              },
              required: ["question", "options", "correctAnswer", "explanation"]
            }
          }
        }
      });

      const generatedQuestions = JSON.parse(response.text.trim());
      setQuestions(generatedQuestions);
      setCurrentQuestionIndex(0);
      setUserAnswers(new Array(generatedQuestions.length).fill(-1));
      setTimer(0);
      setIsTimerRunning(true);
      setState('quiz');
    } catch (err: any) {
      console.error(err);
      setError(err.message || t.generationError);
      setState('setup');
    }
  };

  const handleAnswerSelect = (optionIndex: number) => {
    if (isRevealed) return; // Prevent changing answer once revealed
    const newAnswers = [...userAnswers];
    newAnswers[currentQuestionIndex] = optionIndex;
    setUserAnswers(newAnswers);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setIsRevealed(false);
    } else {
      setIsTimerRunning(false);
      setState('results');
    }
  };

  const prevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
      // When going back, we might want to see previous result or hide it. 
      // For simplicity, we'll keep it revealed if they already answered it.
      setIsRevealed(userAnswers[currentQuestionIndex - 1] !== -1);
    }
  };

  const restart = () => {
    setState('setup');
    setFile(null);
    setQuestions([]);
    setError(null);
    setIsRevealed(false);
  };

  const toggleLanguage = () => {
    setLanguage(prev => prev === 'ar' ? 'en' : 'ar');
  };

  // --- UI Sections ---

  const renderSetup = () => (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 p-6"
    >
      {/* Sidebar Controls */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-surface border border-border p-6 rounded-3xl space-y-6 shadow-xl">
          <h3 className={`text-xs font-semibold text-secondary uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} font-cairo`}>{t.setupTitle}</h3>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label className={`text-xs font-semibold text-secondary uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} block font-cairo`}>{t.numQuestions}</label>
              <div className="flex items-center gap-4">
                <input 
                  type="range" 
                  min="3" 
                  max="100" 
                  value={numQuestions} 
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                  className="flex-1 accent-accent"
                />
                <span className="text-sm font-mono font-bold w-12">{numQuestions}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className={`text-xs font-semibold text-secondary uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} block font-cairo`}>{t.difficulty}</label>
              <div className="grid grid-cols-3 gap-2">
                {['easy', 'medium', 'hard'].map((level) => (
                  <button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    className={`py-2 rounded-xl text-[10px] font-bold border transition-all font-cairo ${
                      difficulty === level 
                        ? 'bg-accent border-accent text-white shadow-lg shadow-accent/20' 
                        : 'bg-background border-border text-secondary hover:border-accent/40'
                    }`}
                  >
                    {t[level as keyof typeof t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className={`text-xs font-semibold text-secondary uppercase tracking-widest ${language === 'ar' ? 'text-right' : 'text-left'} block font-cairo`}>{t.additionalInstructions}</label>
              <textarea 
                placeholder={t.instructionsPlaceholder}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className={`w-full bg-background border border-border rounded-xl p-3 text-xs ${language === 'ar' ? 'text-right' : 'text-left'} h-24 focus:ring-1 focus:ring-accent outline-none font-cairo text-primary`}
              />
            </div>
          </div>

          <button 
            onClick={generateQuiz}
            disabled={!file}
            className="w-full py-4 bg-accent hover:bg-accent-hover text-white rounded-xl font-bold shadow-lg shadow-accent/20 transition-all flex items-center justify-center gap-2 font-cairo disabled:opacity-50"
          >
            <Play size={18} fill="currentColor" />
            {t.generateBtn}
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 text-red-400 p-4 rounded-2xl flex items-center gap-3 border border-red-500/20">
            <AlertCircle size={20} />
            <span className="text-xs font-medium font-cairo">{error}</span>
          </div>
        )}
      </div>

      {/* Main Upload Area */}
      <div className="lg:col-span-8">
        <div className="text-center space-y-4 mb-8">
          <h1 className="text-4xl md:text-5xl font-display font-extrabold tracking-tight text-white leading-tight">{t.mainTitle}</h1>
          <p className="text-secondary text-lg max-w-2xl mx-auto">{t.mainSubtitle}</p>
        </div>

        <div 
          onClick={() => document.getElementById('fileInput')?.click()}
          className={`h-[400px] border-2 border-dashed rounded-[2.5rem] p-10 transition-all cursor-pointer flex flex-col items-center justify-center space-y-6 relative overflow-hidden group ${
            file 
              ? 'border-emerald-500/50 bg-emerald-500/5' 
              : 'border-border bg-surface/50 hover:border-accent/50 hover:bg-accent/5'
          }`}
        >
          {/* Decorative background elements */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 blur-3xl rounded-full translate-x-10 -translate-y-10 group-hover:bg-accent/10 transition-colors" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/5 blur-3xl rounded-full -translate-x-10 translate-y-10" />

          <input 
            id="fileInput"
            type="file" 
            className="hidden" 
            accept=".pdf,.docx,.txt"
            onChange={handleFileUpload}
          />
          
          <div className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all ${file ? 'bg-emerald-500 text-white' : 'bg-surface border border-border text-secondary group-hover:text-accent group-hover:border-accent/30'}`}>
            {file ? <FileText size={40} /> : <Upload size={40} />}
          </div>

          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-white font-cairo">
              {file ? file.name : t.uploadPlaceholder}
            </h3>
            <p className="text-secondary text-sm font-cairo">
              {file ? t.uploadSuccess : t.fileSupport}
            </p>
          </div>

          {file && (
             <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 text-xs font-bold font-cairo">
                <CheckCircle2 size={14} />
                {t.readyToGenerate}
             </div>
          )}
        </div>
      </div>
    </motion.div>
  );

  const renderGenerating = () => (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8 text-center p-6">
      <div className="relative">
        <div className="absolute inset-0 bg-accent/20 rounded-full blur-3xl animate-pulse" />
        <div className="w-24 h-24 rounded-3xl bg-surface border border-border flex items-center justify-center relative">
          <Loader2 size={40} className="text-accent animate-spin" />
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="text-3xl font-display font-extrabold text-white">{t.processing}</h2>
        <p className="text-secondary max-w-sm font-cairo">
          {isExtracting 
            ? t.extractingText 
            : t.generatingQuestions}
        </p>
      </div>
    </div>
  );

  const renderQuiz = () => {
    const q = questions[currentQuestionIndex];
    if (!q) return null;

    const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

    return (
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className={`flex items-center justify-between ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className="space-y-4">
            <div className={`flex items-center gap-4 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
              <span className="text-3xl font-display font-extrabold text-white tracking-tight">{t.questionPrefix} {currentQuestionIndex + 1}</span>
              <span className="text-secondary font-mono text-lg">{String(currentQuestionIndex + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}</span>
            </div>
            <div className="w-64 h-2 bg-surface rounded-full overflow-hidden border border-border">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                className="h-full bg-accent shadow-[0_0_15px_rgba(99,102,241,0.5)]"
              />
            </div>
          </div>
          <div className="bg-surface border border-border px-6 py-3 rounded-2xl flex items-center gap-4 shadow-lg shadow-black/20">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
            <span className="text-xl font-mono font-bold text-white tracking-widest">{formatTime(timer)}</span>
          </div>
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div 
            key={currentQuestionIndex}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="bg-surface/40 backdrop-blur-sm border border-border p-10 md:p-14 rounded-[2.5rem] shadow-2xl relative"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
             <div className={`absolute -top-3 ${language === 'ar' ? 'right-10' : 'left-10'} bg-accent text-white text-[10px] px-4 py-1.5 rounded-full font-bold uppercase tracking-widest shadow-lg shadow-accent/20`}>{language === 'ar' ? 'محتوى المستند' : 'Document Content'}</div>
            
            <h2 className={`text-2xl md:text-3xl font-display font-extrabold leading-relaxed text-white mb-12 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
              {q.question}
            </h2>

            <div className="grid grid-cols-1 gap-4">
              {q.options.map((option, idx) => {
                  const isSelected = userAnswers[currentQuestionIndex] === idx;
                  const isCorrect = q.correctAnswer === idx;
                  
                  let buttonStyle = 'border-border bg-surface/50 hover:border-accent/30 hover:bg-accent/5';
                  if (isRevealed) {
                    if (isCorrect) {
                      buttonStyle = 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/5';
                    } else if (isSelected) {
                      buttonStyle = 'border-red-500 bg-red-500/10 shadow-lg shadow-red-500/5';
                    } else {
                      buttonStyle = 'border-border bg-surface/30 opacity-60';
                    }
                  } else if (isSelected) {
                    buttonStyle = 'border-accent bg-accent/10 shadow-lg shadow-accent/5';
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => handleAnswerSelect(idx)}
                      disabled={isRevealed}
                      className={`w-full p-5 rounded-2xl border-2 transition-all flex items-center justify-between group ${buttonStyle} ${language === 'ar' ? 'text-right flex-row' : 'text-left flex-row-reverse'}`}
                    >
                      <span className={`text-lg font-medium font-cairo ${isSelected ? 'text-white font-bold' : 'text-secondary group-hover:text-primary'}`}>
                        {language === 'ar' ? ['أ', 'ب', 'ج', 'د'][idx] || String.fromCharCode(1571 + idx) : String.fromCharCode(65 + idx)}) {option}
                      </span>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                        isRevealed && isCorrect ? 'border-emerald-500 bg-emerald-500' : 
                        isRevealed && isSelected && !isCorrect ? 'border-red-500 bg-red-500' :
                        isSelected ? 'border-accent bg-accent' : 'border-slate-600 group-hover:border-accent'
                      }`}>
                        {isSelected || (isRevealed && isCorrect) ? (
                          isRevealed && !isCorrect && isSelected ? <XCircle size={14} className="text-white" /> :
                          isRevealed && isCorrect ? <CheckCircle2 size={14} className="text-white" /> :
                          <div className="w-2 h-2 bg-white rounded-full" />
                        ) : null}
                      </div>
                    </button>
                  );
              })}
            </div>

            <AnimatePresence>
              {isRevealed && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className={`mt-8 p-6 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 overflow-hidden ${language === 'ar' ? 'text-right' : 'text-left'}`}
                >
                  <div className={`flex items-center gap-2 mb-3 ${language === 'ar' ? 'justify-end' : 'justify-start'}`}>
                    <span className="text-accent text-xs font-bold uppercase tracking-widest font-cairo">{t.explanationTitle}</span>
                    <BrainCircuit size={16} className="text-accent" />
                  </div>
                  <div className="text-slate-300 text-sm leading-relaxed font-cairo">
                    <ReactMarkdown>{q.explanation}</ReactMarkdown>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>

        <div className={`flex items-center justify-between mt-8 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
          <button
            onClick={prevQuestion}
            disabled={currentQuestionIndex === 0}
            className={`px-8 py-3 rounded-xl border font-bold font-cairo transition-all ${
              currentQuestionIndex === 0 ? 'opacity-0' : 'border-border text-secondary hover:bg-surface hover:text-white'
            }`}
          >
            {t.prevBtn}
          </button>
          
          <div className="flex gap-2">
            {questions.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-all ${i === currentQuestionIndex ? 'bg-accent w-4' : 'bg-surface border border-border'}`} />
            ))}
          </div>

          {!isRevealed ? (
            <button
              onClick={() => setIsRevealed(true)}
              disabled={userAnswers[currentQuestionIndex] === -1}
              className="px-10 py-3 bg-accent text-white rounded-xl font-bold font-cairo hover:bg-accent-hover disabled:opacity-50 transition-all shadow-lg shadow-accent/20"
            >
              {t.submitAnswer}
            </button>
          ) : (
            <button
              onClick={nextQuestion}
              className="px-10 py-3 bg-emerald-500 text-white rounded-xl font-bold font-cairo hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
            >
              {currentQuestionIndex === questions.length - 1 ? t.finishBtn : t.nextBtn}
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderResults = () => {
    const correctCount = userAnswers.reduce((acc, ans, idx) => acc + (ans === questions[idx].correctAnswer ? 1 : 0), 0);
    const scorePercentage = Math.round((correctCount / questions.length) * 100);

    return (
      <div className="max-w-5xl mx-auto p-6 space-y-12 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-4 flex flex-col items-center">
                <div className="relative inline-block">
                    <svg className="w-56 h-56 transform -rotate-90">
                    <circle cx="112" cy="112" r="100" stroke="currentColor" strokeWidth="16" fill="transparent" className="text-surface" />
                    <circle cx="112" cy="112" r="100" stroke="currentColor" strokeWidth="16" fill="transparent" strokeDasharray={2 * Math.PI * 100} strokeDashoffset={2 * Math.PI * 100 * (1 - scorePercentage / 100)} className="text-accent transition-all duration-1000 ease-out" strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="flex items-baseline gap-1">
                      <span className="text-6xl font-display font-bold text-white">{scorePercentage}</span>
                      <span className="text-2xl font-bold text-accent">/ 100</span>
                    </div>
                    <span className="text-secondary text-sm font-cairo">{t.finalResult}</span>
                    </div>
                </div>
            </div>

            <div className="md:col-span-8 bg-surface border border-border p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 blur-[80px] rounded-full" />
                <div className="relative z-10 space-y-6">
                    <div className={`flex flex-col md:flex-row gap-4 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                        <div className="flex-1 bg-background/50 border border-border p-5 rounded-2xl">
                            <p className="text-secondary text-xs uppercase font-bold tracking-widest mb-1 font-cairo">{t.correctAnswers}</p>
                            <p className="text-2xl font-bold text-emerald-400 font-mono">{correctCount} / {questions.length}</p>
                        </div>
                        <div className="flex-1 bg-background/50 border border-border p-5 rounded-2xl">
                            <p className="text-secondary text-xs uppercase font-bold tracking-widest mb-1 font-cairo">{t.timeElapsed}</p>
                            <p className="text-2xl font-bold text-white font-mono">{formatTime(timer)}</p>
                        </div>
                        <div className="flex-1 bg-background/50 border border-border p-5 rounded-2xl">
                            <p className="text-secondary text-xs uppercase font-bold tracking-widest mb-1 font-cairo">{t.evaluation}</p>
                            <p className="text-xl font-bold text-accent font-cairo">
                              {scorePercentage >= 80 ? t.expert : scorePercentage >= 50 ? t.veryGood : t.needsReview}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <button onClick={restart} className="flex-1 bg-accent hover:bg-accent-hover text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-accent/20">
                            <RotateCcw size={20} />
                            {t.restartBtn}
                        </button>
                        <a href="https://www.instagram.com/bah2005sa" target="_blank" rel="noopener noreferrer" className="flex-1 bg-background border border-border text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-surface transition-all">
                            <Instagram size={20} />
                            {t.contactDev}
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <div className="space-y-8">
          <div className="flex items-center gap-3">
             <div className="h-0.5 flex-1 bg-border" />
             <h3 className="text-2xl md:text-3xl font-display font-extrabold text-white font-cairo">{t.reviewTitle}</h3>
             <div className="h-0.5 flex-1 bg-border" />
          </div>
          
          <div className="grid grid-cols-1 gap-6" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            {questions.map((q, idx) => (
                <div key={idx} className={`bg-surface/30 border border-border p-8 rounded-[2rem] space-y-6 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                    <div className={`flex items-start justify-between gap-6 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
                        <p className={`text-xl md:text-2xl font-display font-extrabold flex-1 text-white leading-relaxed ${language === 'ar' ? 'text-right' : 'text-left'}`}>{q.question}</p>
                        <div className={`p-2 rounded-xl border ${userAnswers[idx] === q.correctAnswer ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
                            {userAnswers[idx] === q.correctAnswer ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {q.options.map((opt, oIdx) => (
                            <div key={oIdx} className={`p-4 rounded-xl text-sm border-2 font-cairo transition-all flex gap-3 ${language === 'ar' ? 'text-right' : 'text-left'} ${
                                oIdx === q.correctAnswer 
                                    ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-100 font-bold' 
                                    : oIdx === userAnswers[idx] 
                                        ? 'bg-red-500/10 border-red-500/50 text-red-100 font-bold' 
                                        : 'bg-background border-border text-slate-500'
                            }`}>
                                <span className={`font-bold ${
                                    oIdx === q.correctAnswer 
                                      ? 'text-emerald-400' 
                                      : oIdx === userAnswers[idx] 
                                        ? 'text-red-400' 
                                        : 'text-slate-400'
                                  }`}>
                                    {language === 'ar' ? ['أ', 'ب', 'ج', 'د'][oIdx] || String.fromCharCode(1571 + oIdx) : String.fromCharCode(65 + oIdx)})
                                </span>
                                <div>{opt}</div>
                            </div>
                        ))}
                    </div>

                    <div className={`p-5 rounded-2xl bg-indigo-500/5 border border-indigo-500/20 ${language === 'ar' ? 'text-right' : 'text-left'}`}>
                        <div className={`flex items-center gap-2 mb-3 ${language === 'ar' ? 'justify-end' : 'justify-start'}`}>
                            <span className="text-accent text-xs font-bold uppercase tracking-widest font-cairo">{t.explanationTitle}</span>
                            <BrainCircuit size={16} className="text-accent" />
                        </div>
                        <div className="text-slate-300 text-sm leading-relaxed prose prose-invert max-w-none prose-sm font-cairo">
                            <ReactMarkdown>{q.explanation}</ReactMarkdown>
                        </div>
                    </div>
                </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-accent/30 overflow-x-hidden" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Top Navigation */}
      <nav className={`flex items-center justify-between px-8 py-5 border-b border-border bg-surface/50 backdrop-blur-md sticky top-0 z-[100] ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
        <div className={`flex items-center gap-3 cursor-pointer group ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`} onClick={restart}>
          <div className="w-10 h-10 bg-accent rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-accent/20 text-xl font-cairo transition-transform group-hover:scale-105">
            B
          </div>
          <div className={`flex flex-col ${language === 'ar' ? 'items-end' : 'items-start'}`}>
            <span className="text-lg font-bold tracking-tight text-white font-cairo">CH.B AI</span>
            <span className="text-[10px] text-secondary uppercase tracking-[0.2em] -mt-1">MCQ Generator</span>
          </div>
        </div>
        
        <div className={`flex items-center gap-8 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className="flex items-center gap-4">
            <button 
              onClick={toggleLanguage}
              className="px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-xs text-accent hover:bg-accent/20 transition-all font-bold font-cairo"
            >
              {t.langToggle}
            </button>
            <a href="https://www.instagram.com/bah2005sa" target="_blank" className="flex items-center gap-2 px-4 py-2 rounded-full bg-surface border border-border text-xs text-white hover:bg-slate-800 transition-all shadow-lg font-cairo">
                <Instagram size={14} className="text-accent" />
                @bah2005sa
            </a>
          </div>
          <div className={`hidden md:flex gap-6 text-sm font-medium ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
            <a onClick={restart} className="text-accent hover:text-accent-hover cursor-pointer font-cairo">{t.home}</a>
            <a className="text-secondary hover:text-white transition-colors cursor-pointer font-cairo">{t.about}</a>
          </div>
        </div>
      </nav>

      <main className="flex-1 w-full pt-12">
        <AnimatePresence mode="wait">
          {state === 'setup' && renderSetup()}
          {state === 'generating' && renderGenerating()}
          {state === 'quiz' && renderQuiz()}
          {state === 'results' && renderResults()}
        </AnimatePresence>
      </main>

      {/* Bottom Status Bar */}
      <footer className={`bg-surface border-t border-border px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4 mt-auto ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
        <div className={`flex items-center gap-4 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className={`flex items-center gap-2 ${language === 'ar' ? 'flex-row' : 'flex-row-reverse'}`}>
            <div className="w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
            <span className="text-[10px] text-secondary uppercase font-bold tracking-widest">Gemini Pro: Live</span>
          </div>
          <span className="text-[10px] text-slate-700 hidden md:inline">|</span>
          <span className="text-[10px] text-secondary font-mono">v2.2.0 - CH.B Enterprise Edition</span>
        </div>
        <div className={`flex flex-col items-center gap-1 ${language === 'ar' ? 'md:items-start' : 'md:items-end'}`}>
          <span className="text-[10px] text-secondary font-cairo">{t.rightsReserved} {new Date().getFullYear()}</span>
          <p className="text-[10px] font-bold text-accent font-cairo">{t.developedBy}</p>
        </div>
      </footer>
    </div>
  );
}
