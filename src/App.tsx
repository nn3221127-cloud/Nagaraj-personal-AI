import * as React from 'react';
import { useState, useMemo } from 'react';
import { 
  BookOpen, 
  Brain, 
  Zap, 
  ChevronRight, 
  Menu, 
  X, 
  GraduationCap, 
  Atom, 
  Calculator, 
  FileText, 
  CheckCircle2, 
  ArrowLeft,
  Loader2,
  Sparkles,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import Fuse from 'fuse.js';
import { ACADEMIC_MEMORY, DISPLAY_ONLY_DATA } from './constants';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

type View = 'dashboard' | 'learn' | 'lba' | 'booster' | 'displayOnly' | 'aiAssistant' | 'topicDetail' | 'lbaQuiz';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [previousView, setPreviousView] = useState<View>('dashboard');
  const [selectedSubject, setSelectedSubject] = useState<'Maths' | 'Science' | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'Physics' | 'Chemistry' | 'Biology' | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);
  const [topicExample, setTopicExample] = useState<string | null>(null);
  const [topicLBA, setTopicLBA] = useState<string[] | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantResult, setAssistantResult] = useState<{ subject: string, topic: string, questions: string[] } | null>(null);
  const [assistantChatInput, setAssistantChatInput] = useState('');
  const [assistantChatResponse, setAssistantChatResponse] = useState<string | null>(null);
  const [isAssistantChatLoading, setIsAssistantChatLoading] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [isQuizLoading, setIsQuizLoading] = useState(false);
  const [quizSelectedOption, setQuizSelectedOption] = useState<number | null>(null);
  const [quizShowResult, setQuizShowResult] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  // Prepare search data for Fuse.js
  const searchData = useMemo(() => {
    const data: any[] = [];
    // Maths
    Object.entries(ACADEMIC_MEMORY.Maths).forEach(([chapter, chapterData]) => {
      chapterData.Subtopics.forEach(sub => {
        data.push({ topic: sub, chapter, type: 'Maths' });
      });
    });
    // Science
    ['Physics', 'Chemistry', 'Biology'].forEach(cat => {
      Object.entries((ACADEMIC_MEMORY.Science as any)[cat]).forEach(([chapter, chapterData]: [string, any]) => {
        chapterData.Subtopics.forEach((sub: string) => {
          data.push({ topic: sub, chapter, type: cat });
        });
      });
    });
    // Display Only
    Object.keys(DISPLAY_ONLY_DATA).forEach(topic => {
      data.push({ topic, type: 'Display' });
    });
    return data;
  }, []);

  const fuse = useMemo(() => new Fuse(searchData, {
    keys: ['topic', 'chapter'],
    threshold: 0.4,
    includeScore: true
  }), [searchData]);

  const searchResults = useMemo(() => {
    if (!searchQuery) return [];
    return fuse.search(searchQuery).map(result => result.item);
  }, [searchQuery, fuse]);

  const displayOnlyFuse = useMemo(() => new Fuse(Object.keys(DISPLAY_ONLY_DATA).map(t => ({ topic: t })), {
    keys: ['topic'],
    threshold: 0.4
  }), []);

  const displayOnlyFilteredTopics = useMemo(() => {
    return searchQuery 
      ? displayOnlyFuse.search(searchQuery).map(r => r.item.topic)
      : Object.keys(DISPLAY_ONLY_DATA);
  }, [searchQuery, displayOnlyFuse]);

  const generateContentWithRetry = async (params: any, retries = 3, delay = 2000): Promise<any> => {
    try {
      return await ai.models.generateContent(params);
    } catch (error: any) {
      const errorString = JSON.stringify(error);
      const isQuotaExceeded = errorString.includes('429') || errorString.includes('RESOURCE_EXHAUSTED') || error?.message?.includes('429');
      
      if (isQuotaExceeded && retries > 0) {
        console.warn(`Quota exceeded. Retrying in ${delay}ms... (${retries} retries left)`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return generateContentWithRetry(params, retries - 1, delay * 2);
      }
      throw error;
    }
  };

  const handleLearn = async (subtopic: string, chapter?: string, type?: string) => {
    setPreviousView(view);
    setSelectedSubtopic(subtopic);
    setIsLoading(true);
    setExplanation(null);
    setTopicExample(null);
    setTopicLBA(null);
    setView('topicDetail');

    // Find LBA questions if it's an academic topic
    let lba: string[] = [];
    if (chapter) {
      setSelectedChapter(chapter);
      if (type === 'Maths') {
        lba = ACADEMIC_MEMORY.Maths[chapter]?.LBA || [];
      } else if (['Physics', 'Chemistry', 'Biology'].includes(type || '')) {
        lba = (ACADEMIC_MEMORY.Science as any)[type || '']?.[chapter]?.LBA || [];
      }
    } else {
      // Try to find chapter from searchData if not provided
      const item = searchData.find(d => d.topic === subtopic && d.type !== 'Display');
      if (item) {
        setSelectedChapter(item.chapter);
        if (item.type === 'Maths') {
          lba = ACADEMIC_MEMORY.Maths[item.chapter]?.LBA || [];
        } else {
          lba = (ACADEMIC_MEMORY.Science as any)[item.type]?.[item.chapter]?.LBA || [];
        }
      }
    }
    setTopicLBA(lba.length > 0 ? lba : null);

    // Check if it's a display-only topic
    if (DISPLAY_ONLY_DATA[subtopic]) {
      setExplanation(DISPLAY_ONLY_DATA[subtopic].explanation);
      setTopicExample(DISPLAY_ONLY_DATA[subtopic].example);
      setIsLoading(false);
      return;
    }

    try {
      const response = await generateContentWithRetry({
        model: "gemini-3-flash-preview",
        contents: `Provide a detailed explanation and a separate example for the topic "${subtopic}" for a 10th-grade student.
        
        Format your response as a JSON object with two keys:
        "explanation": "A clear, detailed explanation with markdown formatting (bullet points, bold text).",
        "example": "A specific real-world example or numerical problem with solution."
        
        Ensure the explanation is comprehensive and the example is practical.`,
        config: {
          responseMimeType: "application/json"
        }
      });
      
      const data = JSON.parse(response.text || "{}");
      setExplanation(data.explanation || "No explanation available.");
      setTopicExample(data.example || "No example available.");
    } catch (error: any) {
      console.error("Gemini Error:", error);
      setExplanation("Failed to load explanation. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const startLBAQuiz = async (topic: string) => {
    setIsQuizLoading(true);
    setView('lbaQuiz');
    setCurrentQuizIndex(0);
    setQuizScore(0);
    setQuizSelectedOption(null);
    setQuizShowResult(false);
    setQuizFinished(false);
    
    try {
      const response = await generateContentWithRetry({
        model: "gemini-3-flash-preview",
        contents: `Create a 5-question multiple-choice quiz about the topic "${topic}" for a 10th-grade student.
        
        Format your response as a JSON array of objects, each with:
        "question": "The question text",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctIndex": 0, // Index of the correct option (0-3)
        "explanation": "A brief explanation of why the correct option is right"
        
        Ensure the questions are challenging but fair.`,
        config: {
          responseMimeType: "application/json"
        }
      });
      
      const data = JSON.parse(response.text || "[]");
      setQuizQuestions(data);
    } catch (error) {
      console.error("Quiz Generation Error:", error);
      setQuizQuestions([]);
    } finally {
      setIsQuizLoading(false);
    }
  };

  const handleQuizAnswer = (index: number) => {
    if (quizShowResult) return;
    setQuizSelectedOption(index);
    setQuizShowResult(true);
    if (index === quizQuestions[currentQuizIndex].correctIndex) {
      setQuizScore(prev => prev + 1);
    }
  };

  const nextQuizQuestion = () => {
    if (currentQuizIndex < quizQuestions.length - 1) {
      setCurrentQuizIndex(prev => prev + 1);
      setQuizSelectedOption(null);
      setQuizShowResult(false);
    } else {
      setQuizFinished(true);
    }
  };

  const resetSelection = () => {
    setSelectedSubject(null);
    setSelectedCategory(null);
    setSelectedChapter(null);
    setSelectedSubtopic(null);
    setExplanation(null);
    setTopicExample(null);
    setTopicLBA(null);
    setAssistantResult(null);
    setAssistantInput('');
    setAssistantChatInput('');
    setAssistantChatResponse(null);
    setView('dashboard');
  };

  const detectTopic = (input: string) => {
    if (!input.trim()) return null;
    
    // Use Fuse for fuzzy matching
    const options = {
      keys: ['topic'],
      threshold: 0.4,
      includeScore: true
    };
    
    const fuseInstance = new Fuse(searchData, options);
    const results = fuseInstance.search(input);
    
    if (results.length > 0) {
      const bestMatch = results[0].item as any;
      return { subject: bestMatch.type, topic: bestMatch.topic };
    }

    return null;
  };

  const handleAssistantChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistantChatInput.trim() || !assistantResult) return;

    setIsAssistantChatLoading(true);
    setAssistantChatResponse(null);

    try {
      const response = await generateContentWithRetry({
        model: "gemini-3-flash-preview",
        contents: `User is asking about "${assistantResult.topic}" in the context of "${assistantResult.subject}".
        Question: ${assistantChatInput}
        
        Provide a concise, helpful answer suitable for a 10th-grade student.`,
      });
      setAssistantChatResponse(response.text || "No response available.");
    } catch (error) {
      console.error("Assistant Chat Error:", error);
      setAssistantChatResponse("Sorry, I encountered an error. Please try again.");
    } finally {
      setIsAssistantChatLoading(false);
    }
  };

  const generateQuestions = (topic: string, count = 5) => {
    const templates = [
      `What is ${topic}?`,
      `Explain ${topic}.`,
      `Define ${topic}.`,
      `Write short note on ${topic}.`,
      `Describe ${topic} with example.`,
      `State the concept of ${topic}.`,
      `Why is ${topic} important?`
    ];

    const questions: string[] = [];
    const usedIndices = new Set();

    while (questions.length < Math.min(count, templates.length)) {
      const idx = Math.floor(Math.random() * templates.length);
      if (!usedIndices.has(idx)) {
        questions.push(`Q${questions.length + 1}. ${templates[idx]}`);
        usedIndices.add(idx);
      }
    }

    return questions;
  };

  const handleAssistantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistantInput.trim()) return;

    const result = detectTopic(assistantInput);
    if (result) {
      const questions = generateQuestions(result.topic);
      setAssistantResult({ ...result, questions });
    } else {
      setAssistantResult(null);
    }
  };

  const getChapters = (): any => {
    if (!selectedSubject) return {};
    if (selectedSubject === 'Maths') return ACADEMIC_MEMORY.Maths;
    if (selectedSubject === 'Science' && selectedCategory) {
      return (ACADEMIC_MEMORY.Science as any)[selectedCategory];
    }
    return {};
  };

  const chapters = getChapters();

  return (
    <div className="flex h-screen bg-[#F8F9FA] overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside 
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            className="w-72 bg-white border-r border-gray-200 flex flex-col z-20"
          >
            <div className="p-6 border-b border-gray-100 flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                <Brain size={24} />
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-tight">NAGARAJ'S AI</h1>
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold">Personal Intelligence</p>
              </div>
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              <SidebarItem 
                icon={<GraduationCap size={18} />} 
                label="Dashboard" 
                active={view === 'dashboard'} 
                onClick={() => setView('dashboard')} 
              />
              <SidebarItem 
                icon={<Brain size={18} />} 
                label="AI Assistant" 
                active={view === 'aiAssistant'} 
                onClick={() => setView('aiAssistant')} 
              />
              <SidebarItem 
                icon={<Zap size={18} />} 
                label="Exam Booster" 
                active={view === 'booster'} 
                onClick={() => setView('booster')} 
              />
              <SidebarItem 
                icon={<Sparkles size={18} />} 
                label="Display Feature" 
                active={view === 'displayOnly'} 
                onClick={() => setView('displayOnly')} 
              />
              
              <div className="pt-4 pb-2 px-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Subjects</p>
              </div>

              <SidebarItem 
                icon={<Calculator size={18} />} 
                label="Mathematics" 
                active={selectedSubject === 'Maths'} 
                onClick={() => {
                  setSelectedSubject('Maths');
                  setSelectedCategory(null);
                  setSelectedChapter(null);
                  setView('dashboard');
                }} 
              />

              <div className="space-y-1">
                <SidebarItem 
                  icon={<Atom size={18} />} 
                  label="Science" 
                  active={selectedSubject === 'Science'} 
                  onClick={() => {
                    setSelectedSubject('Science');
                    setSelectedChapter(null);
                    setView('dashboard');
                  }} 
                />
                {selectedSubject === 'Science' && (
                  <div className="ml-6 space-y-1 border-l-2 border-gray-100 pl-2">
                    {['Physics', 'Chemistry', 'Biology'].map((cat) => (
                      <motion.button
                        key={cat}
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setSelectedCategory(cat as any);
                          setSelectedChapter(null);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all ${
                          selectedCategory === cat 
                            ? 'bg-blue-50 text-blue-600 font-bold' 
                            : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                        }`}
                      >
                        {cat}
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 pb-2 px-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">Tools</p>
              </div>

              <SidebarItem 
                icon={<Zap size={18} />} 
                label="Exam Booster" 
                active={view === 'booster'} 
                onClick={() => setView('booster')} 
              />

              <SidebarItem 
                icon={<BookOpen size={18} />} 
                label="Display Feature" 
                active={view === 'displayOnly'} 
                onClick={() => {
                  setView('displayOnly');
                  setSelectedSubtopic(null);
                }} 
              />
            </nav>

            <div className="p-4 border-t border-gray-100">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-2">Current Session</p>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <span className="text-sm font-medium">Active Learning</span>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Header */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-gray-200 flex items-center justify-between px-6 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"
            >
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="h-6 w-[1px] bg-gray-200 mx-2" />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span className="hover:text-blue-600 cursor-pointer" onClick={resetSelection}>Home</span>
              {selectedSubject && (
                <>
                  <ChevronRight size={14} />
                  <span className="font-medium text-gray-900">{selectedSubject}</span>
                </>
              )}
              {selectedCategory && (
                <>
                  <ChevronRight size={14} />
                  <span className="font-medium text-gray-900">{selectedCategory}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative hidden md:block">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <Search size={16} />
              </div>
              <input 
                type="text"
                placeholder="Search topics..."
                className="pl-10 pr-4 py-2 bg-gray-100 border-transparent focus:bg-white focus:ring-2 focus:ring-blue-500 rounded-xl text-sm w-64 transition-all outline-none"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.length > 0) setIsSearchOpen(true);
                  else setIsSearchOpen(false);
                }}
              />
              
              <AnimatePresence>
                {isSearchOpen && searchQuery.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 max-h-96 overflow-y-auto p-2"
                  >
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-center text-gray-400 text-sm">No topics found</div>
                    ) : (
                      searchResults.map((res: any, i: number) => (
                        <button
                          key={i}
                          onClick={() => {
                            handleLearn(res.topic, res.chapter, res.type);
                            setSearchQuery('');
                            setIsSearchOpen(false);
                          }}
                          className="w-full text-left p-3 hover:bg-blue-50 rounded-xl transition-colors group"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-700 group-hover:text-blue-700">{res.topic}</span>
                            <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded-full text-gray-500 uppercase font-bold">{res.type}</span>
                          </div>
                          {res.chapter && <div className="text-[10px] text-gray-400 mt-1">{res.chapter}</div>}
                        </button>
                      ))
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden md:flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full text-xs font-semibold">
              <Sparkles size={14} />
              <span>AI Powered Intelligence</span>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <AnimatePresence mode="wait">
            {view === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-5xl mx-auto space-y-8"
              >
                {!selectedSubject ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <SubjectCard 
                      title="Mathematics" 
                      description="Master Real Numbers, Polynomials, Trigonometry and more."
                      icon={<Calculator size={40} className="text-blue-600" />}
                      color="blue"
                      onClick={() => setSelectedSubject('Maths')}
                    />
                    <SubjectCard 
                      title="Science" 
                      description="Explore Physics, Chemistry, and Biology with interactive AI."
                      icon={<Atom size={40} className="text-purple-600" />}
                      color="purple"
                      onClick={() => setSelectedSubject('Science')}
                    />
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-2xl font-bold tracking-tight">
                        {selectedCategory || selectedSubject} Chapters
                      </h2>
                      <button 
                        onClick={() => setSelectedSubject(null)}
                        className="text-sm text-blue-600 font-medium hover:underline flex items-center gap-1"
                      >
                        <ArrowLeft size={14} /> Change Subject
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {Object.keys(chapters).map((chapterName) => (
                        <ChapterCard 
                          key={chapterName}
                          title={chapterName}
                          subtopicsCount={(chapters as any)[chapterName].Subtopics.length}
                          onClick={() => {
                            setSelectedChapter(chapterName);
                            setView('dashboard'); 
                          }}
                          active={selectedChapter === chapterName}
                        />
                      ))}
                    </div>

                    {selectedChapter && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm"
                      >
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="text-lg font-bold">{selectedChapter} - Topics</h3>
                          <button 
                            onClick={() => setView('lba')}
                            className="bg-green-50 text-green-700 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-green-100 transition-colors"
                          >
                            <CheckCircle2 size={16} />
                            View LBA Questions
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {(chapters as any)[selectedChapter].Subtopics.map((sub: string) => (
                            <button
                              key={sub}
                              onClick={() => handleLearn(sub, selectedChapter!, selectedCategory || selectedSubject!)}
                              className="flex items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition-all group text-left"
                            >
                              <span className="font-medium text-gray-700 group-hover:text-blue-700">{sub}</span>
                              <div className="p-1.5 bg-gray-50 rounded-lg group-hover:bg-blue-100 text-gray-400 group-hover:text-blue-600 transition-colors">
                                <BookOpen size={16} />
                              </div>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {view === 'topicDetail' && (
              <motion.div 
                key="topicDetail"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-4xl mx-auto pb-20"
              >
                <div className="mb-6 flex items-center justify-between">
                  <button 
                    onClick={() => setView(previousView)}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-medium transition-colors"
                  >
                    <ArrowLeft size={18} />
                    Back
                  </button>
                  <div className="text-sm font-mono text-gray-400">TOPIC INTELLIGENCE</div>
                </div>

                <div className="bg-white rounded-3xl border border-gray-200 shadow-xl overflow-hidden">
                  <div className="bg-blue-600 p-8 text-white relative overflow-hidden">
                    <div className="relative z-10">
                      {selectedChapter && (
                        <p className="text-blue-100 text-sm font-bold uppercase tracking-widest mb-2">{selectedChapter}</p>
                      )}
                      <h2 className="text-3xl font-bold">{selectedSubtopic}</h2>
                    </div>
                    <Sparkles className="absolute top-1/2 right-8 -translate-y-1/2 text-white/10 w-32 h-32" />
                  </div>

                  <div className="p-8 md:p-12 space-y-12">
                    {isLoading ? (
                      <div className="flex flex-col items-center justify-center h-full space-y-4 py-20">
                        <Loader2 className="animate-spin text-blue-600" size={48} />
                        <p className="text-gray-500 font-medium animate-pulse">AI is generating your explanation...</p>
                      </div>
                    ) : (
                      <>
                        {/* Explanation Section */}
                        <section className="space-y-4">
                          <div className="flex items-center gap-2 text-blue-600 font-bold uppercase tracking-wider text-xs">
                            <BookOpen size={16} />
                            <span>Explanation</span>
                          </div>
                          <div className="prose prose-blue max-w-none text-gray-700 leading-relaxed">
                            {explanation?.split('\n').map((line, i) => {
                              if (line.startsWith('# ')) return <h1 key={i} className="text-3xl font-bold mb-4 mt-8">{line.replace('# ', '')}</h1>;
                              if (line.startsWith('## ')) return <h2 key={i} className="text-2xl font-bold mb-3 mt-6 text-blue-700">{line.replace('## ', '')}</h2>;
                              if (line.startsWith('### ')) return <h3 key={i} className="text-xl font-bold mb-2 mt-4">{line.replace('### ', '')}</h3>;
                              if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 mb-1">{line.substring(2)}</li>;
                              if (line.trim() === '') return <div key={i} className="h-4" />;
                              return <p key={i} className="mb-4">{line}</p>;
                            })}
                          </div>
                        </section>

                        {/* Example Section */}
                        {topicExample && (
                          <section className="space-y-4 bg-blue-50/50 p-6 rounded-2xl border border-blue-100">
                            <div className="flex items-center gap-2 text-blue-600 font-bold uppercase tracking-wider text-xs">
                              <Zap size={16} />
                              <span>Practical Example</span>
                            </div>
                            <div className="text-gray-700 leading-relaxed italic">
                              {topicExample}
                            </div>
                          </section>
                        )}

                        {/* LBA Questions Section */}
                        {topicLBA && topicLBA.length > 0 && (
                          <section className="space-y-6">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-green-600 font-bold uppercase tracking-wider text-xs">
                                <CheckCircle2 size={16} />
                                <span>Related LBA Questions</span>
                              </div>
                              <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => startLBAQuiz(selectedSubtopic!)}
                                className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all"
                              >
                                <Zap size={16} />
                                Start Interactive Quiz
                              </motion.button>
                            </div>
                            <div className="grid gap-3">
                              {topicLBA.map((q, i) => (
                                <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 flex gap-3 text-sm">
                                  <span className="font-mono text-blue-600 font-bold">{i + 1}</span>
                                  <p className="text-gray-700 font-medium">{q}</p>
                                </div>
                              ))}
                            </div>
                          </section>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {view === 'lbaQuiz' && (
              <motion.div 
                key="lbaQuiz"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-3xl mx-auto pb-20"
              >
                <div className="mb-6 flex items-center justify-between">
                  <button 
                    onClick={() => setView('topicDetail')}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-medium transition-colors"
                  >
                    <ArrowLeft size={18} />
                    Back to Topic
                  </button>
                  <div className="text-sm font-mono text-gray-400">INTERACTIVE ASSESSMENT</div>
                </div>

                <div className="bg-white rounded-3xl border border-gray-200 shadow-xl overflow-hidden min-h-[500px] flex flex-col">
                  {isQuizLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-4 py-20">
                      <Loader2 className="animate-spin text-blue-600" size={48} />
                      <p className="text-gray-500 font-medium animate-pulse">AI is crafting your quiz questions...</p>
                    </div>
                  ) : quizFinished ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-8">
                      <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle2 size={48} />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-3xl font-bold text-gray-900">Quiz Completed!</h3>
                        <p className="text-gray-500">Great job! You've completed the assessment for {selectedSubtopic}.</p>
                      </div>
                      
                      <div className="bg-gray-50 rounded-3xl p-8 w-full max-w-sm mx-auto border border-gray-100">
                        <p className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-2">Your Score</p>
                        <div className="text-5xl font-black text-blue-600">
                          {quizScore} <span className="text-2xl text-gray-300">/ {quizQuestions.length}</span>
                        </div>
                        <div className="mt-4 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${(quizScore / quizQuestions.length) * 100}%` }}
                            className="h-full bg-blue-600"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md mx-auto">
                        <button 
                          onClick={() => setView('topicDetail')}
                          className="flex-1 bg-gray-900 text-white px-6 py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all"
                        >
                          Back to Topic
                        </button>
                        <button 
                          onClick={() => startLBAQuiz(selectedSubtopic!)}
                          className="flex-1 bg-blue-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                        >
                          Retake Quiz
                        </button>
                      </div>
                    </div>
                  ) : quizQuestions.length > 0 ? (
                    <>
                      {/* Progress Bar */}
                      <div className="h-2 bg-gray-100 w-full">
                        <motion.div 
                          className="h-full bg-blue-600"
                          initial={{ width: 0 }}
                          animate={{ width: `${((currentQuizIndex + 1) / quizQuestions.length) * 100}%` }}
                        />
                      </div>

                      <div className="p-8 md:p-12 flex-1 flex flex-col">
                        <div className="flex items-center justify-between mb-8">
                          <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Question {currentQuizIndex + 1} of {quizQuestions.length}</span>
                          <span className="text-xs font-bold text-green-600 uppercase tracking-widest">Score: {quizScore}</span>
                        </div>

                        <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-8 leading-tight">
                          {quizQuestions[currentQuizIndex].question}
                        </h3>

                        <div className="grid gap-4 mb-8">
                          {quizQuestions[currentQuizIndex].options.map((option, i) => {
                            const isSelected = quizSelectedOption === i;
                            const isCorrect = i === quizQuestions[currentQuizIndex].correctIndex;
                            const showCorrect = quizShowResult && isCorrect;
                            const showWrong = quizShowResult && isSelected && !isCorrect;

                            return (
                              <button
                                key={i}
                                onClick={() => handleQuizAnswer(i)}
                                disabled={quizShowResult}
                                className={`w-full text-left p-5 rounded-2xl border-2 transition-all flex items-center justify-between group ${
                                  showCorrect 
                                    ? 'bg-green-50 border-green-500 text-green-700' 
                                    : showWrong 
                                      ? 'bg-red-50 border-red-500 text-red-700'
                                      : isSelected
                                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                                        : 'border-gray-100 hover:border-blue-200 hover:bg-gray-50'
                                }`}
                              >
                                <span className="font-medium">{option}</span>
                                {showCorrect && <CheckCircle2 size={20} className="text-green-500" />}
                                {showWrong && <X size={20} className="text-red-500" />}
                              </button>
                            );
                          })}
                        </div>

                        <AnimatePresence>
                          {quizShowResult && (
                            <motion.div 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="bg-gray-50 p-6 rounded-2xl border border-gray-100 mb-8"
                            >
                              <div className="flex items-center gap-2 text-blue-600 font-bold text-xs uppercase mb-2">
                                <Sparkles size={14} />
                                <span>AI Explanation</span>
                              </div>
                              <p className="text-sm text-gray-600 leading-relaxed">
                                {quizQuestions[currentQuizIndex].explanation}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="mt-auto flex justify-end">
                          {quizShowResult && (
                            <motion.button
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              onClick={nextQuizQuestion}
                              className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                            >
                              {currentQuizIndex === quizQuestions.length - 1 ? 'Finish Quiz' : 'Next Question'}
                              <ChevronRight size={18} />
                            </motion.button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-4 py-20">
                      <p className="text-gray-500">Failed to load quiz. Please try again.</p>
                      <button 
                        onClick={() => setView('topicDetail')}
                        className="text-blue-600 font-bold hover:underline"
                      >
                        Go Back
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {view === 'lba' && selectedChapter && (
              <motion.div 
                key="lba"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-3xl mx-auto space-y-6"
              >
                <div className="flex items-center justify-between">
                  <button 
                    onClick={() => setView('dashboard')}
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-medium transition-colors"
                  >
                    <ArrowLeft size={18} />
                    Back to Topics
                  </button>
                  <h2 className="text-xl font-bold">LBA Questions</h2>
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="p-3 bg-green-50 text-green-600 rounded-xl">
                      <FileText size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">{selectedChapter}</h3>
                      <p className="text-sm text-gray-500">Learning Based Assessment</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {(chapters[selectedChapter] as any).LBA.map((q: string, i: number) => (
                      <div key={i} className="p-5 bg-gray-50 rounded-xl border border-gray-100 flex gap-4">
                        <span className="font-mono text-blue-600 font-bold">{String(i + 1).padStart(2, '0')}</span>
                        <p className="font-medium text-gray-800">{q}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {view === 'booster' && (
              <motion.div 
                key="booster"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-5xl mx-auto space-y-8"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-3xl font-bold tracking-tight">🚀 Science Exam Booster</h2>
                  <p className="text-gray-500 max-w-2xl mx-auto">Optimized strategies and high-priority concepts for slow learners and quick revision.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <BoosterSection 
                    title="Daily Strategy" 
                    items={ACADEMIC_MEMORY.Science_Exam_Booster["Daily Strategy"]}
                    icon={<Zap className="text-orange-500" />}
                    color="orange"
                  />
                  <BoosterSection 
                    title="High Priority" 
                    items={ACADEMIC_MEMORY.Science_Exam_Booster["High Priority Concepts"]}
                    icon={<Sparkles className="text-blue-500" />}
                    color="blue"
                  />
                  <BoosterSection 
                    title="Quick Revision" 
                    items={ACADEMIC_MEMORY.Science_Exam_Booster["Quick Revision Questions"]}
                    icon={<CheckCircle2 className="text-green-500" />}
                    color="green"
                  />
                </div>
              </motion.div>
            )}

            {view === 'aiAssistant' && (
              <motion.div 
                key="aiAssistant"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-3xl mx-auto"
              >
                <div className="bg-white rounded-3xl p-8 shadow-xl border border-gray-100">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="p-3 bg-indigo-100 rounded-2xl text-indigo-600">
                      <Brain size={32} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900">Nagaraj Personal AI</h2>
                      <p className="text-gray-500">Topic Detection & Question Generation</p>
                    </div>
                  </div>

                  <form onSubmit={handleAssistantSubmit} className="space-y-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Enter topic request</label>
                      <div className="relative">
                        <input 
                          type="text"
                          value={assistantInput}
                          onChange={(e) => setAssistantInput(e.target.value)}
                          placeholder="e.g., Tell me about Ohm's Law or Trigonometry"
                          className="w-full p-4 pr-12 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                        />
                        <button 
                          type="submit"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
                        >
                          <ChevronRight size={20} />
                        </button>
                      </div>
                    </div>
                  </form>

                  <AnimatePresence mode="wait">
                    {assistantResult ? (
                      <motion.div 
                        key="result"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-12 space-y-8"
                      >
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Detected Subject</span>
                            <p className="text-lg font-bold text-gray-900">{assistantResult.subject}</p>
                          </div>
                          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Detected Topic</span>
                            <p className="text-lg font-bold text-gray-900">{assistantResult.topic}</p>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <FileText size={20} className="text-indigo-600" />
                            Generated Questions
                          </h3>
                          <div className="space-y-3">
                            {assistantResult.questions.map((q, i) => (
                              <motion.div 
                                key={i}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.1 }}
                                className="p-4 bg-white border border-gray-100 rounded-2xl shadow-sm hover:shadow-md transition-shadow flex items-start gap-3"
                              >
                                <span className="text-indigo-600 font-bold mt-0.5">{i + 1}.</span>
                                <p className="text-gray-700 font-medium">{q.replace(/^Q\d+\.\s/, '')}</p>
                              </motion.div>
                            ))}
                          </div>
                        </div>

                        <button 
                          onClick={() => handleLearn(assistantResult.topic, undefined, assistantResult.subject)}
                          className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
                        >
                          <Sparkles size={20} />
                          Learn More with AI
                        </button>

                        <div className="pt-8 border-t border-gray-100">
                          <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <Brain size={20} className="text-indigo-600" />
                            Ask a Specific Question
                          </h3>
                          <form onSubmit={handleAssistantChat} className="space-y-4">
                            <div className="relative">
                              <input 
                                type="text"
                                value={assistantChatInput}
                                onChange={(e) => setAssistantChatInput(e.target.value)}
                                placeholder={`Ask anything about ${assistantResult.topic}...`}
                                className="w-full p-4 pr-12 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                              />
                              <button 
                                type="submit"
                                disabled={isAssistantChatLoading}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
                              >
                                {isAssistantChatLoading ? <Loader2 size={20} className="animate-spin" /> : <ChevronRight size={20} />}
                              </button>
                            </div>
                          </form>

                          <AnimatePresence>
                            {assistantChatResponse && (
                              <motion.div 
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="mt-4 p-6 bg-indigo-50 rounded-2xl border border-indigo-100 text-gray-800 leading-relaxed"
                              >
                                {assistantChatResponse}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    ) : assistantInput && !assistantResult && (
                      <motion.div 
                        key="no-result"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-12 p-8 text-center bg-red-50 rounded-3xl border border-red-100"
                      >
                        <p className="text-red-600 font-medium">Topic not found in AI memory</p>
                        <p className="text-red-400 text-sm mt-1">Try searching for specific concepts like "Ohm's Law" or "Polynomials"</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
            {view === 'displayOnly' && (
              <motion.div 
                key="displayOnly"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center relative min-h-[500px]"
              >
                <div className="mb-12 w-full max-w-md z-10 space-y-4">
                  <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-[0.2em] text-center">Search & Select a Topic</label>
                  
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                      <Search size={18} />
                    </div>
                    <input 
                      type="text"
                      placeholder="Type to filter topics..."
                      className="w-full pl-12 pr-4 py-4 rounded-2xl border border-gray-200 bg-white shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all font-medium"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto bg-white border border-gray-100 rounded-2xl shadow-sm p-2 space-y-1">
                    {displayOnlyFilteredTopics.length === 0 ? (
                      <div className="p-4 text-center text-gray-400 text-sm italic">No matching topics</div>
                    ) : (
                      displayOnlyFilteredTopics.map(topic => (
                        <button
                          key={topic}
                          onClick={() => handleLearn(topic, undefined, 'Display')}
                          className={`w-full text-left px-4 py-3 rounded-xl transition-all ${
                            selectedSubtopic === topic 
                              ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-200' 
                              : 'text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {topic}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="text-center max-w-2xl px-4">
                  <h2 className="text-4xl font-serif italic text-gray-800 leading-tight">
                    {selectedSubtopic ? DISPLAY_ONLY_DATA[selectedSubtopic].explanation : "Select a Topic to begin"}
                  </h2>
                </div>

                <AnimatePresence>
                  {selectedSubtopic && (
                    <motion.div 
                      initial={{ opacity: 0, x: 50, scale: 0.9 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: 50, scale: 0.9 }}
                      className="absolute top-0 right-0 md:top-8 md:right-8 w-full md:w-72 bg-[#2c2c2c] rounded-3xl p-6 shadow-2xl border border-white/5 mt-4 md:mt-0"
                    >
                      <div className="flex items-center gap-2 mb-4">
                        <span className="text-xl">📌</span>
                        <h3 className="text-[#00ffcc] font-bold text-lg tracking-tight">Example</h3>
                      </div>
                      <p className="text-white text-sm leading-relaxed font-mono bg-black/20 p-4 rounded-xl border border-white/5">
                        {DISPLAY_ONLY_DATA[selectedSubtopic].example}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) {
  return (
    <motion.button
      whileHover={{ x: 4 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all relative overflow-hidden group ${
        active 
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' 
          : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
      }`}
    >
      {active && (
        <motion.div 
          layoutId="sidebar-active"
          className="absolute left-0 top-0 bottom-0 w-1 bg-white rounded-r-full"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        />
      )}
      <span className={`${active ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'}`}>
        {icon}
      </span>
      <span>{label}</span>
    </motion.button>
  );
}

function SubjectCard({ title, description, icon, color, onClick }: { title: string, description: string, icon: any, color: string, onClick: () => void }) {
  const colors: any = {
    blue: 'hover:border-blue-200 hover:bg-blue-50/30',
    purple: 'hover:border-purple-200 hover:bg-purple-50/30'
  };

  return (
    <button
      onClick={onClick}
      className={`p-8 bg-white rounded-3xl border border-gray-200 text-left transition-all duration-300 group ${colors[color]} shadow-sm hover:shadow-xl`}
    >
      <div className="mb-6 p-4 bg-gray-50 rounded-2xl w-fit group-hover:scale-110 transition-transform duration-300">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-2">{title}</h3>
      <p className="text-gray-500 text-sm leading-relaxed">{description}</p>
      <div className="mt-6 flex items-center gap-2 text-sm font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
        Explore Subject <ChevronRight size={16} />
      </div>
    </button>
  );
}

function ChapterCard({ title, subtopicsCount, onClick, active }: { title: string, subtopicsCount: number, onClick: () => void, active: boolean, key?: string }) {
  return (
    <button
      onClick={onClick}
      className={`p-5 rounded-2xl border transition-all text-left group ${
        active 
          ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100' 
          : 'bg-white border-gray-200 text-gray-900 hover:border-blue-300 hover:shadow-md'
      }`}
    >
      <h4 className="font-bold mb-1 line-clamp-1">{title}</h4>
      <p className={`text-xs ${active ? 'text-blue-100' : 'text-gray-400'}`}>
        {subtopicsCount} Subtopics
      </p>
    </button>
  );
}

function BoosterSection({ title, items, icon, color }: { title: string, items: string[], icon: any, color: string }) {
  const colors: any = {
    orange: 'bg-orange-50 text-orange-700 border-orange-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    green: 'bg-green-50 text-green-700 border-green-100'
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      <div className={`p-4 border-b flex items-center gap-2 font-bold ${colors[color]}`}>
        {icon}
        {title}
      </div>
      <div className="p-6 space-y-4">
        {items.map((item, i) => (
          <div key={i} className="flex gap-3 text-sm">
            <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0" />
            <p className="text-gray-600 leading-relaxed">{item}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
