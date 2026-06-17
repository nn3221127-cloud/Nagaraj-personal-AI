import * as React from 'react';
import { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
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
  PenTool,
  ArrowLeft,
  Loader2,
  Sparkles,
  Search,
  BarChart3,
  History,
  TrendingUp,
  Activity,
  Award,
  Trophy,
  Flame,
  Star,
  Play,
  Pause,
  Square,
  Video,
  User,
  Settings,
  LogOut,
  Target,
  Clock,
  Camera,
  Send,
  Volume2,
  ChevronUp,
  Plus,
  Minus,
  Divide,
  X as MultiplyIcon,
  Equal,
  Trash2,
  Beaker,
  Dna,
  Cloud,
  Mail,
  ChevronLeft,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, ThinkingLevel, Modality } from "@google/genai";
import Fuse from 'fuse.js';
import Markdown from 'react-markdown';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area,
  BarChart,
  Bar,
  Cell,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis
} from 'recharts';
import { ACADEMIC_MEMORY, DISPLAY_ONLY_DATA, NAGARAJ_SYSTEM_PROMPT } from './constants';
import WorkspaceView from './WorkspaceView';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// Global cache for high-performance mode
const AI_RESPONSE_CACHE = new Map<string, any>();

// Helper to convert raw PCM to WAV for browser playback
const pcmToWav = (pcmData: Uint8Array, sampleRate: number = 24000): Blob => {
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);

  // RIFF chunk descriptor
  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + pcmData.length, true); // Total length
  view.setUint32(8, 0x57415645, false); // "WAVE"

  // fmt sub-chunk
  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true); // Size of fmt chunk
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true); // Sample rate
  view.setUint32(28, sampleRate * 2, true); // Byte rate (sampleRate * channels * bitsPerSample / 8)
  view.setUint16(32, 2, true); // Block align (channels * bitsPerSample / 8)
  view.setUint16(34, 16, true); // Bits per sample

  // data sub-chunk
  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, pcmData.length, true); // Data length

  return new Blob([wavHeader, pcmData], { type: 'audio/wav' });
};

type View = 'dashboard' | 'learn' | 'lba' | 'booster' | 'displayOnly' | 'aiAssistant' | 'topicDetail' | 'lbaQuiz' | 'performance' | 'profile' | 'videoLesson' | 'mathSolver' | 'onboarding' | 'workspace';

interface Badge {
  id: string;
  name: string;
  iconName: string;
  description: string;
  unlockedAt?: string;
}

const BadgeIcon = ({ name, size = 16 }: { name: string, size?: number }) => {
  switch (name) {
    case 'sparkles': return <Sparkles size={size} />;
    case 'trophy': return <Trophy size={size} />;
    case 'star': return <Star size={size} />;
    default: return <Award size={size} />;
  }
};

const getErrorMessage = (error: any): string => {
  const msg = error?.message || String(error);
  if (msg.includes('429') || msg.includes('exceeded your current quota') || msg.includes('RESOURCE_EXHAUSTED')) {
    return "API Quota Exceeded. Please check your Gemini API plan or try again later.";
  }
  return "I encountered an error. Please try again.";
};

const logError = (context: string, error: any) => {
  const msg = error?.message || String(error);
  if (msg.includes('429') || msg.includes('exceeded your current quota') || msg.includes('RESOURCE_EXHAUSTED')) {
    console.warn(`[Quota Exceeded] ${context}:`, msg);
  } else {
    console.error(context + ":", error);
  }
};

interface SubjectProgress {
  [subjectName: string]: { completedTopics: string[] };
}

interface StudentProfile {
  name: string;
  points: number;
  level: number;
  streak: number;
  lastActive: string;
  badges: Badge[];
  totalQuizzes: number;
  totalLessons: number;
  subjectProgress: SubjectProgress;
  dailyHabits?: {
    date: string;
    reading: boolean;
    problemSolving: boolean;
    notes: boolean;
  };
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: string;
  detectedTopic?: { topic: string, chapter?: string, type?: string };
}

const MathSolver = ({ onBack }: { onBack: () => void }) => {
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [image, setImage] = useState<string | null>(null);

  const solveMath = async () => {
    if (!problem && !image) return;
    setIsLoading(true);
    setSolution('');

    try {
      const parts: any[] = [{ text: `Solve the following math problem step-by-step. 
      Problem: ${problem}` }];

      if (image) {
        parts.push({
          inlineData: {
            mimeType: "image/png",
            data: image.split(',')[1],
          },
        });
      }

      const responseStream = await ai.models.generateContentStream({
        model: "gemini-3-flash-preview",
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: NAGARAJ_SYSTEM_PROMPT + "\nFocus specifically on solving this math problem using the defined writing style.",
        }
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const chunkText = chunk.text || '';
        fullText += chunkText;
        setSolution(fullText);
      }
    } catch (error) {
      logError("Math Solver Error", error);
      setSolution(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto p-6"
    >
      <div className="flex items-center gap-4 mb-8">
        <button onClick={onBack} className="p-2 hover:bg-white rounded-full transition-colors">
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-3xl font-serif font-bold">Math Solver</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <label className="block text-sm font-medium text-slate-500 mb-2 uppercase tracking-wider">
              Enter Math Problem
            </label>
            <textarea
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="e.g., Solve for x: 2x^2 + 5x - 3 = 0"
              className="w-full h-40 p-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-indigo-500 resize-none font-mono"
            />
            
            <div className="mt-4 flex items-center gap-4">
              <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 p-3 rounded-2xl border-2 border-dashed border-slate-200 hover:border-indigo-400 transition-colors text-slate-500">
                <Camera size={20} />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
              {image && (
                <button 
                  onClick={() => setImage(null)}
                  className="p-3 rounded-2xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                >
                  <Trash2 size={20} />
                </button>
              )}
            </div>

            {image && (
              <div className="mt-4 relative rounded-2xl overflow-hidden border border-slate-100">
                <img src={image} alt="Problem" className="w-full h-auto" />
              </div>
            )}

            <button
              onClick={solveMath}
              disabled={isLoading || (!problem && !image)}
              className="w-full mt-6 bg-indigo-600 text-white p-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  <span>Solving...</span>
                </>
              ) : (
                <>
                  <Calculator size={20} />
                  <span>Solve Problem</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100">
            <h3 className="font-bold text-indigo-900 mb-2 flex items-center gap-2">
              <Sparkles size={18} />
              Pro Tips
            </h3>
            <ul className="text-sm text-indigo-800 space-y-2">
              <li>• You can type problems in plain text or LaTeX.</li>
              <li>• Upload a photo of your homework for instant help.</li>
              <li>• Ask for specific steps if you're stuck.</li>
            </ul>
          </div>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 min-h-[400px]">
          <label className="block text-sm font-medium text-slate-500 mb-4 uppercase tracking-wider">
            Step-by-Step Solution
          </label>
          {solution ? (
            <div className="prose prose-indigo max-w-none whitespace-pre-wrap">
              <MemoizedMarkdown content={solution} />
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-8">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <Brain size={32} />
              </div>
              <p>Your solution will appear here after you click "Solve Problem".</p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

const MemoizedMarkdown = React.memo(({ content }: { content: string }) => (
  <Markdown>{content}</Markdown>
));

const ACADEMIC_MEMORY_DATA = ACADEMIC_MEMORY;

const SYMBOL_MAP: Record<string, string> = {
  "+": "plus",
  "-": "minus",
  "−": "minus",
  "×": "multiplied by",
  "*": "multiplied by",
  "÷": "divided by",
  "/": "divided by",
  "=": "equals",
  "²": "square",
  "³": "cube",
  "√": "square root of"
};

const CHEM_MAP: Record<string, string> = {
  "H2O": "H two O",
  "CO2": "C O two",
  "O2": "O two",
  "N2": "N two",
  "NaCl": "N A C L"
};

const processTextForSpeech = (text: string) => {
  // Extract "Speech:" lines if they exist
  const lines = text.split('\n');
  const speechLines = lines
    .filter(line => line.trim().toLowerCase().startsWith('speech:'))
    .map(line => line.replace(/^speech:\s*/i, ''));
  
  let targetText = speechLines.length > 0 ? speechLines.join(' ') : text;

  // Clean markdown
  targetText = targetText.replace(/[*#_>`~]/g, '').replace(/\[.*?\]\(.*?\)/g, '');

  const words = targetText.split(/\s+/);
  const result = words.map(word => {
    // 1. Check direct chemistry map
    if (CHEM_MAP[word]) return CHEM_MAP[word];

    // 2. Check math symbols
    const hasSymbol = Object.keys(SYMBOL_MAP).some(sym => word.includes(sym));
    if (hasSymbol) {
      let speech = word;
      Object.entries(SYMBOL_MAP).forEach(([sym, val]) => {
        speech = speech.split(sym).join(` ${val} `);
      });
      // Add spaces around digits in math context
      speech = speech.replace(/(\d)/g, ' $1 ');
      return speech;
    }

    // 3. Heuristic for other chemical formulas (e.g. H2SO4)
    if (/^[A-Z][a-z]?\d+([A-Z][a-z]?\d*)*$/.test(word)) {
      return word.split('').map(char => /\d/.test(char) ? ` ${char} ` : char).join('');
    }

    return word;
  });

  return result.join(' ').replace(/\s+/g, ' ').trim();
};

export default function App() {
  const [view, setView] = useState<View>(() => {
    const saved = localStorage.getItem('nagaraj_student_profile');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.name === 'Student' || !data.name) return 'onboarding';
      } catch (e) {}
    }
    return 'dashboard';
  });
  const [previousView, setPreviousView] = useState<View>('dashboard');
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'Physics' | 'Chemistry' | 'Biology' | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState<string | null>(null);
  const [topicExample, setTopicExample] = useState<string | null>(null);
  const [topicLBA, setTopicLBA] = useState<string[] | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isPendingSearch, startSearchTransition] = React.useTransition();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { role: 'model', text: 'Hello! I am Nagaraj AI, your personal 10th-grade tutor. How can I help you with your studies today?' }
  ]);
  const [isAssistantChatLoading, setIsAssistantChatLoading] = useState(false);
  const chatScrollRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  React.useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [isQuizLoading, setIsQuizLoading] = useState(false);
  const [quizSelectedOption, setQuizSelectedOption] = useState<number | null>(null);
  const [quizShowResult, setQuizShowResult] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [isAutoSpeechEnabled, setIsAutoSpeechEnabled] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isHighPerformanceMode, setIsHighPerformanceMode] = useState(true);
  const [isStudyMode, setIsStudyMode] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [prefetchedData, setPrefetchedData] = useState<Map<string, any>>(new Map());
  const [isProgressOpen, setIsProgressOpen] = useState(false);
  const [profile, setProfile] = useState<StudentProfile>(() => {
    const saved = localStorage.getItem('nagaraj_student_profile');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        // Migration: Ensure badges have iconName and no React elements
        if (data.badges) {
          data.badges = data.badges.map((b: any) => ({
            ...b,
            iconName: b.iconName || 'award'
          }));
        }
        // Migration: Ensure subjectProgress exists and is dynamic
        if (!data.subjectProgress) {
          data.subjectProgress = {};
        }
        Object.keys(ACADEMIC_MEMORY).forEach(sub => {
          if (!sub.includes('Booster') && !data.subjectProgress[sub]) {
            data.subjectProgress[sub] = { completedTopics: [] };
          }
        });
        return data;
      } catch (e) {
        console.error("Error loading profile", e);
      }
    }
    return {
      name: 'Student',
      points: 0,
      level: 1,
      streak: 1,
      lastActive: new Date().toISOString().split('T')[0],
      badges: [
        { id: 'welcome', name: 'New Explorer', iconName: 'sparkles', description: 'Started the learning journey!' }
      ],
      totalQuizzes: 0,
      totalLessons: 0,
      subjectProgress: Object.keys(ACADEMIC_MEMORY).reduce((acc, sub) => {
        if (sub.includes('Booster')) return acc;
        acc[sub] = { completedTopics: [] };
        return acc;
      }, {} as any)
    };
  });

  const [videoScript, setVideoScript] = useState<{
    title: string;
    scenes: { time: string; visual: string; audio: string }[];
  } | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);

  // Save profile to local storage
  React.useEffect(() => {
    localStorage.setItem('nagaraj_student_profile', JSON.stringify(profile));
  }, [profile]);

  const addPoints = (amount: number, reason: string) => {
    setProfile(prev => {
      const newPoints = prev.points + amount;
      const newLevel = Math.floor(newPoints / 500) + 1;
      
      // Check for new level badge
      let newBadges = [...prev.badges];
      if (newLevel > prev.level) {
        newBadges.push({
          id: `level-${newLevel}`,
          name: `Level ${newLevel} Achiever`,
          iconName: 'trophy',
          description: `Reached level ${newLevel}!`,
          unlockedAt: new Date().toISOString()
        });
      }

      return {
        ...prev,
        points: newPoints,
        level: newLevel,
        badges: newBadges
      };
    });
  };

  const toggleHabit = (habitKey: 'reading' | 'problemSolving' | 'notes') => {
    const today = new Date().toISOString().split('T')[0];
    
    setProfile(prev => {
      const isDifferentDay = !prev.dailyHabits || prev.dailyHabits.date !== today;
      const currentHabits = isDifferentDay 
        ? { date: today, reading: false, problemSolving: false, notes: false } 
        : { ...(prev.dailyHabits || { date: today, reading: false, problemSolving: false, notes: false }) };
      
      const wasCompleted = currentHabits[habitKey];
      currentHabits[habitKey] = !wasCompleted;
      
      if (!wasCompleted) {
        setTimeout(() => addPoints(10, `Completed daily habit: ${habitKey}`), 0);
      }
      
      return { ...prev, dailyHabits: currentHabits };
    });
  };

  const recordLessonCompletion = () => {
    setProfile(prev => ({ ...prev, totalLessons: prev.totalLessons + 1 }));
    addPoints(50, 'Completed a lesson');
  };

  const recordQuizCompletion = (score: number) => {
    setProfile(prev => ({ ...prev, totalQuizzes: prev.totalQuizzes + 1 }));
    addPoints(score * 2, 'Completed a quiz');
    
    if (score === 100) {
      setProfile(prev => {
        if (prev.badges.find(b => b.id === 'perfect-score')) return prev;
        return {
          ...prev,
          badges: [...prev.badges, {
            id: 'perfect-score',
            name: 'Perfect Score',
            iconName: 'star',
            description: 'Scored 100% in a quiz!',
            unlockedAt: new Date().toISOString()
          }]
        };
      });
    }
  };

  const [performanceStats, setPerformanceStats] = useState<{
    date: string;
    score: number;
    topic: string;
  }[]>(() => {
    const saved = localStorage.getItem('nagaraj_performance_stats');
    return saved ? JSON.parse(saved) : [
      { date: '2024-03-01', score: 70, topic: 'Algebra' },
      { date: '2024-03-02', score: 85, topic: 'Trigonometry' },
      { date: '2024-03-03', score: 60, topic: 'Light' },
      { date: '2024-03-04', score: 90, topic: 'Electricity' },
      { date: '2024-03-05', score: 75, topic: 'Metals' },
    ];
  });

  const predictedRank = useMemo(() => {
    if (performanceStats.length === 0) return "No Data";
    const avg = performanceStats.reduce((acc, s) => acc + s.score, 0) / performanceStats.length;
    if (avg >= 90) return "Top 5%";
    if (avg >= 80) return "Top 10%";
    if (avg >= 70) return "Top 25%";
    if (avg >= 60) return "Above Average";
    return "Needs Improvement";
  }, [performanceStats]);

  const generateVideoLesson = async (topic: string) => {
    setIsVideoLoading(true);
    setView('videoLesson');
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `${NAGARAJ_SYSTEM_PROMPT}

        Generate a structured video script for an educational video about "${topic}". 
        Return JSON format: { "title": string, "scenes": [ { "time": "0:00", "visual": "Description of visual", "audio": "Script to be read" } ] }`,
        config: { responseMimeType: "application/json" }
      });
      
      const data = JSON.parse(response.text);
      setVideoScript(data);
    } catch (error) {
      logError("Video Gen Error", error);
    } finally {
      setIsVideoLoading(false);
    }
  };

  // Save stats to local storage
  React.useEffect(() => {
    localStorage.setItem('nagaraj_performance_stats', JSON.stringify(performanceStats));
  }, [performanceStats]);

  const addPerformanceRecord = (score: number, topic: string) => {
    const newRecord = {
      date: new Date().toISOString().split('T')[0],
      score,
      topic
    };
    setPerformanceStats(prev => [...prev, newRecord].slice(-20)); // Keep last 20
  };

  const stopSpeech = () => {
    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
    }
    setIsSpeaking(false);
    setIsPaused(false);
    window.speechSynthesis.cancel();
  };

  const pauseSpeech = () => {
    if (currentAudio) {
      currentAudio.pause();
      setIsPaused(true);
      setIsSpeaking(false);
    }
    window.speechSynthesis.pause();
  };

  const resumeSpeech = () => {
    if (currentAudio) {
      currentAudio.play();
      setIsPaused(false);
      setIsSpeaking(true);
    }
    window.speechSynthesis.resume();
  };

  const speakText = async (text: string) => {
    stopSpeech();
    setIsPaused(false);
    
    // Process text using the VoiceAITeacher logic
    const cleanText = processTextForSpeech(text);
    if (!cleanText) return;

    // Fallback function to browser TTS
    const useBrowserTTS = () => {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.1;
      window.speechSynthesis.speak(utterance);
    };

    // If text is too long, use browser TTS directly to avoid 500 errors or timeouts
    if (cleanText.length > 1000) {
      useBrowserTTS();
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: cleanText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      if (part?.inlineData) {
        const { data: base64Audio, mimeType } = part.inlineData;
        try {
          let blob: Blob;
          
          // If it's raw PCM (common for Gemini TTS), wrap it in a WAV header
          if (mimeType?.includes('pcm') || !mimeType) {
            const binaryString = atob(base64Audio);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            blob = pcmToWav(bytes, 24000);
          } else {
            // Otherwise try to create blob normally
            const response = await fetch(`data:${mimeType};base64,${base64Audio}`);
            blob = await response.blob();
          }

          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          setCurrentAudio(audio);
          
          audio.onplay = () => setIsSpeaking(true);
          audio.onended = () => {
            setIsSpeaking(false);
            URL.revokeObjectURL(url);
          };
          audio.onerror = (e) => {
            logError("Audio element error", e);
            setIsSpeaking(false);
            useBrowserTTS();
          };
          
          audio.play().catch(e => {
            logError("Audio play error", e);
            useBrowserTTS();
          });
        } catch (e) {
          logError("Audio creation error", e);
          useBrowserTTS();
        }
      } else {
        useBrowserTTS();
      }
    } catch (error) {
      logError("TTS Error", error);
      useBrowserTTS();
    }
  };

  // Auto-speak for lessons
  React.useEffect(() => {
    if (isAutoSpeechEnabled && explanation && view === 'topicDetail' && !isStreaming) {
      speakText(explanation);
    }
    return () => stopSpeech();
  }, [explanation, view, isAutoSpeechEnabled, isStreaming]);

  // Auto-speak for chat
  React.useEffect(() => {
    const lastMessage = chatMessages[chatMessages.length - 1];
    if (isAutoSpeechEnabled && lastMessage?.role === 'model' && lastMessage.text && view === 'aiAssistant' && !isAssistantChatLoading) {
      speakText(lastMessage.text);
    }
  }, [chatMessages, view, isAutoSpeechEnabled, isAssistantChatLoading]);

  // Auto-speak for quiz
  React.useEffect(() => {
    if (isAutoSpeechEnabled && view === 'lbaQuiz' && quizQuestions.length > 0) {
      if (quizFinished) {
        speakText(`Quiz Completed! Your score is ${quizScore} out of ${quizQuestions.length}. Great job!`);
      } else {
        const currentQuestion = quizQuestions[currentQuizIndex];
        if (quizShowResult) {
          speakText(`That's ${quizSelectedOption === currentQuestion.correctIndex ? 'correct' : 'incorrect'}. ${currentQuestion.explanation}`);
        } else {
          const optionsText = currentQuestion.options.map((opt, i) => `Option ${String.fromCharCode(65 + i)}: ${opt}`).join('. ');
          speakText(`Question ${currentQuizIndex + 1}: ${currentQuestion.question}. ${optionsText}`);
        }
      }
    }
    return () => stopSpeech();
  }, [view, currentQuizIndex, quizShowResult, quizFinished, isAutoSpeechEnabled]);

  // Prepare search data for Fuse.js
  const searchData = useMemo(() => {
    const data: any[] = [];
    
    // Academic Memory (Dynamic Subjects)
    Object.entries(ACADEMIC_MEMORY).forEach(([subject, subjectData]) => {
      if (subject.includes('Booster')) return;
      
      // Check if it's a nested structure like Science (Physics, Chemistry, Biology)
      // or a flat structure like Maths
      const firstKey = Object.keys(subjectData)[0];
      const firstValue = subjectData[firstKey];
      
      if (firstValue && typeof firstValue === 'object' && !('Subtopics' in firstValue)) {
        // Nested structure (e.g., Science -> Physics -> Chapter)
        Object.entries(subjectData).forEach(([category, categoryData]: [string, any]) => {
          Object.entries(categoryData).forEach(([chapter, chapterData]: [string, any]) => {
            if (chapterData.Subtopics) {
              chapterData.Subtopics.forEach((sub: string) => {
                data.push({ topic: sub, chapter, type: category, subject });
              });
            }
          });
        });
      } else {
        // Flat structure (e.g., Maths -> Chapter)
        Object.entries(subjectData).forEach(([chapter, chapterData]: [string, any]) => {
          if (chapterData.Subtopics) {
            chapterData.Subtopics.forEach((sub: string) => {
              data.push({ topic: sub, chapter, type: subject, subject });
            });
          }
        });
      }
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

  const generateContentWithRetry = async (params: any, retries = 3, delay = 1000): Promise<any> => {
    // High-Performance Caching Layer
    const cacheKey = JSON.stringify(params.contents);
    if (isHighPerformanceMode && AI_RESPONSE_CACHE.has(cacheKey) && !params.isStream) {
      console.log("🚀 High-Performance Cache Hit!");
      return AI_RESPONSE_CACHE.get(cacheKey);
    }

    // Default to low thinking level for structured tasks to improve speed
    if (params.config && !params.config.thinkingConfig) {
      params.config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else if (!params.config) {
      params.config = { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
    }

    try {
      let result;
      if (params.isStream) {
        result = await ai.models.generateContentStream(params);
      } else {
        result = await ai.models.generateContent(params);
        if (isHighPerformanceMode) {
          AI_RESPONSE_CACHE.set(cacheKey, result);
        }
      }
      return result;
    } catch (error: any) {
      const errorMsg = error?.message || String(error);
      const isQuotaExceeded = errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED');
      
      if (isQuotaExceeded && retries > 0) {
        console.warn(`Quota exceeded. Retrying in ${delay}ms... (${retries} retries left)`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return generateContentWithRetry(params, retries - 1, delay * 2);
      }
      throw error;
    }
  };

  const handleLearn = async (subtopic: string, chapter?: string, type?: string, isPrefetch = false) => {
    if (!isPrefetch) {
      setPreviousView(view);
      setSelectedSubtopic(subtopic);
      setIsLoading(true);
      setExplanation(null);
      setTopicExample(null);
      setTopicLBA(null);
      setView('topicDetail');
    }

    // Check prefetch cache
    if (!isPrefetch && prefetchedData.has(subtopic)) {
      const data = prefetchedData.get(subtopic);
      setExplanation(data.explanation);
      setTopicExample(data.example);
      setTopicLBA(data.lba);
      setIsLoading(false);
      return;
    }

    // Find LBA questions and DetailedOverview if it's an academic topic
    let lba: string[] = [];
    let overview: string = "";
    if (chapter) {
      setSelectedChapter(chapter);
      
      // Find the topic data in ACADEMIC_MEMORY
      for (const subject of Object.values(ACADEMIC_MEMORY)) {
        if (subject[chapter]) {
          const topicData = subject[chapter];
          lba = topicData?.LBA || [];
          overview = topicData?.DetailedOverview || "";
          break;
        }
        // Check nested categories
        for (const category of Object.values(subject)) {
          if (category && typeof category === 'object' && (category as any)[chapter]) {
            const topicData = (category as any)[chapter];
            lba = topicData?.LBA || [];
            overview = topicData?.DetailedOverview || "";
            break;
          }
        }
        if (lba.length > 0) break;
      }
    } else {
      // Try to find chapter from searchData if not provided
      const item = searchData.find(d => d.topic === subtopic && d.type !== 'Display');
      if (item) {
        setSelectedChapter(item.chapter);
        
        // Find the topic data in ACADEMIC_MEMORY
        for (const subject of Object.values(ACADEMIC_MEMORY)) {
          if (subject[item.chapter]) {
            const topicData = subject[item.chapter];
            lba = topicData?.LBA || [];
            overview = topicData?.DetailedOverview || "";
            break;
          }
          // Check nested categories
          for (const category of Object.values(subject)) {
            if (category && typeof category === 'object' && (category as any)[item.chapter]) {
              const topicData = (category as any)[item.chapter];
              lba = topicData?.LBA || [];
              overview = topicData?.DetailedOverview || "";
              break;
            }
          }
          if (lba.length > 0) break;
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
      // Parallel requests for faster perceived performance
      const [explanationPromise, examplePromise] = [
        generateContentWithRetry({
          model: "gemini-3-flash-preview",
          contents: `${NAGARAJ_SYSTEM_PROMPT}

          STRICT TOPIC FOCUS: Provide a high-impact, direct, and engaging explanation for the topic "${subtopic}" ONLY. Do not mention unrelated chapters or concepts.
          Curriculum Context (Chapter Overview): ${overview}
          
          Markdown structure:
          1. **The Hook**: Relatable scenario.
          2. **Definition**: > Blockquote.
          3. **Breakdown**: Simple steps.
          4. **Analogy**: Relatable.
          5. **Checkpoint**: 1 question.
          6. **Examples**: 2 specific examples.
          7. **Takeaways**: Bullet points.
          8. **Exam Tip**: 1 tip.
          
          Tone: Energetic, mentor-like, concise.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
          },
          isStream: true
        }),
        generateContentWithRetry({
          model: "gemini-3-flash-preview",
          contents: `Provide a concise step-by-step problem + 'Your Turn' challenge for the topic "${subtopic}".`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
          }
        })
      ];

      // Handle streaming explanation
      setIsStreaming(true);
      const explanationStream = await explanationPromise;
      let fullExplanation = '';
      for await (const chunk of explanationStream) {
        fullExplanation += chunk.text || '';
        if (!isPrefetch) {
          setExplanation(fullExplanation);
          setIsLoading(false); // Show content as soon as first chunk arrives
        }
      }
      setIsStreaming(false);

      // Handle example
      const exampleResponse = await examplePromise;
      const finalExample = exampleResponse.text || "No example available.";
      
      if (isPrefetch) {
        setPrefetchedData(prev => new Map(prev).set(subtopic, {
          explanation: fullExplanation,
          example: finalExample,
          lba: lba.length > 0 ? lba : null
        }));
      } else {
        setTopicExample(finalExample);
      }
    } catch (error: any) {
      logError("Gemini Error", error);
      setExplanation(getErrorMessage(error));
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
        contents: `${NAGARAJ_SYSTEM_PROMPT}

        Create a fast, engaging 5-question MCQ quiz for "${topic}" (10th grade).
        
        Requirements:
        1. **Scenario-Based**: 3+ questions.
        2. **Reasoning**: Focus on 'Why/What if'.
        3. **Fast Explanations**: Conversational, analogy-rich, but concise.
        
        Format as JSON array of objects:
        {"question": "...", "options": ["..."], "correctIndex": 0, "explanation": "...", "difficulty": "..."}`,
        config: {
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
        }
      });
      
      const data = JSON.parse(response.text || "[]");
      setQuizQuestions(data);
    } catch (error) {
      logError("Quiz Generation Error", error);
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

  // Dynamic Subject Theme Helper
  const getSubjectTheme = (subject: string) => {
    const s = (subject || '').toLowerCase();
    if (s.includes('math')) return { icon: <Calculator size={18} />, color: 'blue', iconLarge: <Calculator size={24} />, iconXLarge: <Calculator size={32} className="text-blue-600" />, bg: 'bg-blue-50', text: 'text-blue-600', bar: 'bg-blue-600' };
    if (s.includes('science')) return { icon: <Atom size={18} />, color: 'emerald', iconLarge: <Atom size={24} />, iconXLarge: <Atom size={32} className="text-emerald-600" />, bg: 'bg-emerald-50', text: 'text-emerald-600', bar: 'bg-emerald-600' };
    if (s.includes('physics')) return { icon: <Zap size={18} />, color: 'purple', iconLarge: <Zap size={24} />, iconXLarge: <Zap size={32} className="text-purple-600" />, bg: 'bg-purple-50', text: 'text-purple-600', bar: 'bg-purple-600' };
    if (s.includes('chemistry')) return { icon: <Beaker size={18} />, color: 'pink', iconLarge: <Beaker size={24} />, iconXLarge: <Beaker size={32} className="text-pink-600" />, bg: 'bg-pink-50', text: 'text-pink-600', bar: 'bg-pink-600' };
    if (s.includes('biology')) return { icon: <Dna size={18} />, color: 'green', iconLarge: <Dna size={24} />, iconXLarge: <Dna size={32} className="text-green-600" />, bg: 'bg-green-50', text: 'text-green-600', bar: 'bg-green-600' };
    return { icon: <BookOpen size={18} />, color: 'gray', iconLarge: <BookOpen size={24} />, iconXLarge: <BookOpen size={32} className="text-gray-600" />, bg: 'bg-gray-50', text: 'text-gray-600', bar: 'bg-gray-600' };
  };

  const getSubjectProgress = (subject: string) => {
    if (!profile.subjectProgress[subject]) return 0;
    const completed = profile.subjectProgress[subject]?.completedTopics?.length || 0;
    
    // Calculate total topics for this subject
    let total = 0;
    const subjectData = ACADEMIC_MEMORY[subject];
    if (subjectData) {
      const firstKey = Object.keys(subjectData)[0];
      const firstValue = subjectData[firstKey];
      const isNested = firstValue && typeof firstValue === 'object' && !('Subtopics' in firstValue);
      
      if (isNested) {
        Object.values(subjectData).forEach((cat: any) => {
          Object.values(cat).forEach((chapter: any) => {
            total += chapter.Subtopics?.length || 0;
          });
        });
      } else {
        Object.values(subjectData).forEach((chapter: any) => {
          total += chapter.Subtopics?.length || 0;
        });
      }
    }
    
    if (total === 0) return 0;
    return Math.min(Math.round((completed / total) * 100), 100);
  };

  const getRecommendations = () => {
    const recommendations: { topic: string; chapter: string; type: string }[] = [];
    
    // Iterate through all subjects in ACADEMIC_MEMORY
    for (const [subject, subjectData] of Object.entries(ACADEMIC_MEMORY)) {
      if (subject.includes('Booster')) continue;
      
      const firstKey = Object.keys(subjectData)[0];
      const firstValue = subjectData[firstKey];
      const isNested = firstValue && typeof firstValue === 'object' && !('Subtopics' in firstValue);
      
      if (isNested) {
        for (const [cat, catData] of Object.entries(subjectData)) {
          for (const [chapter, chapterData] of Object.entries(catData as any)) {
            const subtopics = (chapterData as any).Subtopics || [];
            for (const sub of subtopics) {
              if (!profile.subjectProgress[subject]?.completedTopics.includes(sub)) {
                recommendations.push({ topic: sub, chapter, type: cat });
                if (recommendations.length >= 4) return recommendations;
              }
            }
          }
        }
      } else {
        for (const [chapter, chapterData] of Object.entries(subjectData)) {
          const subtopics = (chapterData as any).Subtopics || [];
          for (const sub of subtopics) {
            if (!profile.subjectProgress[subject]?.completedTopics.includes(sub)) {
              recommendations.push({ topic: sub, chapter, type: subject });
              if (recommendations.length >= 4) return recommendations;
            }
          }
        }
      }
    }

    return recommendations;
  };

  const markTopicCompleted = (topic: string) => {
    // Find which subject this topic belongs to
    let subject = selectedSubject;
    if (!subject) {
      const item = searchData.find(d => d.topic === topic);
      subject = item?.subject || item?.type || '';
    }
    
    if (!subject || !profile.subjectProgress[subject]) return;
    
    setProfile(prev => {
      if (prev.subjectProgress[subject!].completedTopics.includes(topic)) return prev;
      
      const newCompleted = [...prev.subjectProgress[subject!].completedTopics, topic];
      const newPoints = prev.points + 50;
      const newLevel = Math.floor(newPoints / 500) + 1;
      
      return {
        ...prev,
        points: newPoints,
        level: newLevel,
        totalLessons: prev.totalLessons + 1,
        subjectProgress: {
          ...prev.subjectProgress,
          [subject!]: {
            ...prev.subjectProgress[subject!],
            completedTopics: newCompleted
          }
        }
      };
    });
  };

  const nextQuizQuestion = () => {
    if (currentQuizIndex < quizQuestions.length - 1) {
      setCurrentQuizIndex(prev => prev + 1);
      setQuizSelectedOption(null);
      setQuizShowResult(false);
    } else {
      const finalScore = Math.round((quizScore / quizQuestions.length) * 100);
      setQuizFinished(true);
      if (selectedSubtopic) {
        addPerformanceRecord(finalScore, selectedSubtopic);
        recordQuizCompletion(finalScore);
      }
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
    setAssistantInput('');
    setChatMessages([
      { role: 'model', text: 'Hello! I am Nagaraj AI, your personal 10th-grade tutor. How can I help you with your studies today?' }
    ]);
    setView('dashboard');
  };

  const sendMessage = async (text: string, image?: string) => {
    if (!text.trim() && !image) return;

    setAssistantInput('');
    setSelectedImage(null);
    setChatMessages(prev => [...prev, { role: 'user', text, image }]);
    setIsAssistantChatLoading(true);

    try {
      const parts: any[] = [{ text }];
      if (image) {
        parts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: image.split(',')[1]
          }
        });
      }

      // Add placeholder for streaming
      setChatMessages(prev => [...prev, { role: 'model', text: '' }]);

      const responseStream = await ai.models.generateContentStream({
        model: "gemini-3-flash-preview",
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          tools: [{ googleSearch: {} }],
          systemInstruction: NAGARAJ_SYSTEM_PROMPT + `
          CRITICAL CHAT INSTRUCTIONS:
          1. You are in a CHAT session, NOT a structured lesson.
          2. IGNORE the "STANDARD RESPONSE STRUCTURE" from the system prompt. Answer naturally.
          3. STRICT TOPIC FOCUS: Answer ONLY what the user asks. If they provide an IMAGE or FILE, your entire response MUST be based on that media.
          4. NO HALLUCINATIONS: Do not mention Ohm's Law, Physics, or any other topic unless it is directly present in the user's query or provided image.
          5. If an image is provided, describe what you see and solve the specific problem shown in the image.
          6. Current Subject Context: ${selectedSubject || 'General Studies'}
          7. Style: Energetic, Socratic, Concise (max 100 words).
          `,
        }
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const chunkText = chunk.text || '';
        fullText += chunkText;
        setChatMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = fullText;
          return newMessages;
        });
      }
      
      // Detect if a topic from our database was mentioned
      const detected = searchData.find(d => 
        fullText.toLowerCase().includes(d.topic.toLowerCase())
      );
      if (detected) {
        setChatMessages(prev => [...prev, { 
          role: 'model', 
          text: `I noticed we're talking about **${detected.topic}**. Would you like to dive deeper with a structured lesson and interactive quiz?`,
          detectedTopic: detected
        }]);
      }
    } catch (error) {
      logError("Assistant Chat Error", error);
      setChatMessages(prev => [...prev, { role: 'model', text: getErrorMessage(error) }]);
    } finally {
      setIsAssistantChatLoading(false);
    }
  };

  const handleAssistantChat = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(assistantInput, selectedImage || undefined);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const getChapters = (): any => {
    if (!selectedSubject) return {};
    const subjectData = ACADEMIC_MEMORY[selectedSubject];
    if (!subjectData) return {};
    
    if (selectedCategory) {
      return subjectData[selectedCategory] || {};
    }
    
    return subjectData;
  };

  const chapters = getChapters();

  return (
    <div className="flex h-screen bg-[#F8F9FA] overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && !isStudyMode && (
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

            <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
              <div>
                <p className="px-3 mb-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">Main</p>
                <div className="space-y-1">
                  <SidebarItem 
                    icon={<GraduationCap size={18} />} 
                    label="Dashboard" 
                    active={view === 'dashboard' && !selectedSubject} 
                    onClick={() => {
                      setView('dashboard');
                      setSelectedSubject(null);
                      setSelectedCategory(null);
                      setSelectedChapter(null);
                    }} 
                  />
                  <SidebarItem 
                    icon={<Brain size={18} />} 
                    label="AI Assistant" 
                    active={view === 'aiAssistant'} 
                    onClick={() => setView('aiAssistant')} 
                  />
                </div>
              </div>

              <div>
                <p className="px-3 mb-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">Subjects</p>
                <div className="space-y-1">
                  {Object.entries(ACADEMIC_MEMORY).map(([subject, subjectData]) => {
                    if (subject.includes('Booster')) return null;
                    
                    const firstKey = Object.keys(subjectData)[0];
                    const firstValue = subjectData[firstKey];
                    const isNested = firstValue && typeof firstValue === 'object' && !('Subtopics' in firstValue);
                    
                    return (
                      <div key={subject} className="space-y-1">
                        <SidebarItem 
                          icon={getSubjectTheme(subject).icon} 
                          label={subject} 
                          active={selectedSubject === subject} 
                          onClick={() => {
                            setSelectedSubject(subject);
                            setSelectedCategory(null);
                            setSelectedChapter(null);
                            setView('dashboard');
                          }} 
                        />
                        {selectedSubject === subject && isNested && (
                          <div className="ml-6 space-y-1 border-l-2 border-gray-100 pl-2">
                            {Object.keys(subjectData).map((cat) => (
                              <motion.button
                                key={cat}
                                whileHover={{ x: 2 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => {
                                  setSelectedCategory(cat as any);
                                  setSelectedChapter(null);
                                  setView('dashboard');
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
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="px-3 mb-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">Tools & Progress</p>
                <div className="space-y-1">
                  <SidebarItem 
                    icon={<Zap size={18} />} 
                    label="Exam Booster" 
                    active={view === 'booster'} 
                    onClick={() => setView('booster')} 
                  />
                  <SidebarItem 
                    icon={<Calculator size={18} />} 
                    label="Math Solver" 
                    active={view === 'mathSolver'} 
                    onClick={() => setView('mathSolver')} 
                  />
                  <SidebarItem 
                    icon={<BarChart3 size={18} />} 
                    label="Performance" 
                    active={view === 'performance'} 
                    onClick={() => setView('performance')} 
                  />
                  <SidebarItem 
                    icon={<Target size={18} />} 
                    label="Progress View" 
                    active={isProgressOpen} 
                    onClick={() => setIsProgressOpen(true)} 
                  />
                  <SidebarItem 
                    icon={<User size={18} />} 
                    label="Profile" 
                    active={view === 'profile'} 
                    onClick={() => setView('profile')} 
                  />
                  <SidebarItem 
                    icon={<BookOpen size={18} />} 
                    label="Quick Reference" 
                    active={view === 'displayOnly'} 
                    onClick={() => {
                      setView('displayOnly');
                      setSelectedSubtopic(null);
                    }} 
                  />
                  <SidebarItem 
                    icon={<Cloud size={18} />} 
                    label="Workspace" 
                    active={view === 'workspace'} 
                    onClick={() => setView('workspace')} 
                  />
                </div>
              </div>
            </nav>

            <div className="p-4 border-t border-gray-100">
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap size={14} className={isHighPerformanceMode ? "text-yellow-500" : "text-gray-400"} />
                    <span className="text-xs font-bold text-gray-700">Lightning Mode</span>
                  </div>
                  <button 
                    onClick={() => setIsHighPerformanceMode(!isHighPerformanceMode)}
                    className={`w-8 h-4 rounded-full transition-colors relative ${isHighPerformanceMode ? 'bg-yellow-400' : 'bg-gray-300'}`}
                  >
                    <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${isHighPerformanceMode ? 'left-4.5' : 'left-0.5'}`} />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-xs">
                    LVL {profile.level}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">{profile.points} Points</p>
                    <div className="w-24 h-1.5 bg-gray-200 rounded-full mt-1 overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 transition-all duration-300" 
                        style={{ width: `${(profile.points % 500) / 5}%` }}
                      />
                    </div>
                  </div>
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
            <div className="h-6 w-[1px] bg-gray-200 mx-2" />
            <button 
              onClick={() => setIsStudyMode(!isStudyMode)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${
                isStudyMode ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {isStudyMode ? 'Exit Study Mode' : 'Study Mode'}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsAutoSpeechEnabled(!isAutoSpeechEnabled)}
              className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${
                isAutoSpeechEnabled ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-100 text-gray-400'
              }`}
              title={isAutoSpeechEnabled ? 'Disable Auto-Speech' : 'Enable Auto-Speech'}
            >
              <Zap size={14} className={isAutoSpeechEnabled ? 'animate-pulse' : ''} />
              <span className="hidden sm:inline">{isAutoSpeechEnabled ? 'Speech ON' : 'Speech OFF'}</span>
            </button>
            {isSpeaking && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-full animate-pulse">
                <div className="flex gap-0.5">
                  <div className="w-1 h-3 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1 h-4 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider">Speaking</span>
              </div>
            )}
            {currentAudio && (
              <button 
                onClick={stopSpeech}
                className="p-2 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition-all flex items-center gap-1"
              >
                <X size={12} />
                Stop
              </button>
            )}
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
                  const val = e.target.value;
                  startSearchTransition(() => {
                    setSearchQuery(val);
                    if (val.length > 0) setIsSearchOpen(true);
                    else setIsSearchOpen(false);
                  });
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
                          onMouseEnter={() => handleLearn(res.topic, res.chapter, res.type, true)}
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

            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-full text-xs font-bold border border-orange-100">
                <Flame size={14} className="animate-bounce" />
                <span>{profile.streak} Day Streak</span>
              </div>
              <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full text-xs font-semibold border border-blue-100">
                <Sparkles size={14} />
                <span>AI Powered Intelligence</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <AnimatePresence mode="wait">
            {view === 'workspace' && (
              <WorkspaceView onBack={() => setView('dashboard')} />
            )}
            {view === 'mathSolver' && (
              <MathSolver onBack={() => setView('dashboard')} />
            )}
            {view === 'profile' && (
              <motion.div 
                key="profile"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-5xl mx-auto space-y-12 pb-20"
              >
                <div className="relative bg-white p-12 md:p-20 rounded-[48px] border border-gray-100 shadow-2xl overflow-hidden">
                  <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-indigo-50/50 to-purple-50/50 -z-10" />
                  <div className="absolute top-0 right-0 p-12 opacity-5">
                    <GraduationCap size={240} />
                  </div>
                  
                  <div className="relative z-10 flex flex-col md:flex-row items-center gap-12">
                    <div className="relative group">
                      <div className="w-40 h-40 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white text-5xl font-serif italic shadow-2xl shadow-indigo-200 group-hover:scale-105 transition-transform">
                        {profile.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="absolute -bottom-2 -right-2 w-12 h-12 bg-white rounded-full shadow-lg flex items-center justify-center text-indigo-600 border-4 border-indigo-50">
                        <Award size={24} />
                      </div>
                    </div>
                    
                    <div className="text-center md:text-left space-y-6">
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-[0.3em]">Distinguished Scholar</p>
                        <h2 className="text-5xl md:text-6xl font-serif italic text-gray-900 tracking-tight">{profile.name}</h2>
                      </div>
                      <div className="flex flex-wrap justify-center md:justify-start gap-4">
                        <div className="px-5 py-2 bg-white border border-indigo-100 text-indigo-700 rounded-full text-xs font-bold shadow-sm flex items-center gap-2">
                          <Star size={14} className="fill-indigo-600" />
                          <span>Level {profile.level}</span>
                        </div>
                        <div className="px-5 py-2 bg-white border border-orange-100 text-orange-700 rounded-full text-xs font-bold shadow-sm flex items-center gap-2">
                          <Flame size={14} className="fill-orange-600" />
                          <span>{profile.streak} Day Streak</span>
                        </div>
                        <div className="px-5 py-2 bg-white border border-green-100 text-green-700 rounded-full text-xs font-bold shadow-sm flex items-center gap-2">
                          <Target size={14} className="text-green-600" />
                          <span>{profile.points} Academic Points</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-xl text-center group hover:border-indigo-200 transition-all">
                    <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
                      <BookOpen size={32} />
                    </div>
                    <h4 className="text-4xl font-serif italic mb-2">{profile.totalLessons}</h4>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Lessons Mastered</p>
                  </div>
                  <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-xl text-center group hover:border-purple-200 transition-all">
                    <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
                      <Brain size={32} />
                    </div>
                    <h4 className="text-4xl font-serif italic mb-2">{profile.totalQuizzes}</h4>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Assessments Taken</p>
                  </div>
                  <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-xl text-center group hover:border-yellow-200 transition-all">
                    <div className="w-16 h-16 bg-yellow-50 text-yellow-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
                      <Trophy size={32} />
                    </div>
                    <h4 className="text-4xl font-serif italic mb-2">{predictedRank}</h4>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Predicted Rank</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-xl">
                    <div className="flex items-center justify-between mb-10">
                      <h3 className="text-xl font-bold flex items-center gap-3">
                        <Award size={24} className="text-indigo-600" />
                        Academic Honors
                      </h3>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{profile.badges.length} Unlocked</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                      {profile.badges.map((badge) => (
                        <div key={badge.id} className="group relative">
                          <div className="aspect-square rounded-3xl bg-gray-50 border border-transparent flex flex-col items-center justify-center p-6 transition-all hover:bg-white hover:border-indigo-100 hover:shadow-2xl hover:-translate-y-1">
                            <div className="w-14 h-14 rounded-full bg-white shadow-md flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-110 transition-transform">
                              <BadgeIcon name={badge.iconName} size={28} />
                            </div>
                            <p className="text-[10px] font-bold text-center uppercase tracking-widest text-gray-600">{badge.name}</p>
                          </div>
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 w-56 p-4 bg-gray-900 text-white text-xs rounded-2xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all z-20 text-center shadow-2xl">
                            <p className="font-bold mb-1">{badge.name}</p>
                            <p className="text-gray-400 leading-relaxed">{badge.description}</p>
                            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rotate-45 w-2 h-2 bg-gray-900" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-10 rounded-[40px] border border-gray-100 shadow-xl">
                    <div className="flex items-center justify-between mb-10">
                      <h3 className="text-xl font-bold flex items-center gap-3">
                        <Activity size={24} className="text-indigo-600" />
                        Learning Trajectory
                      </h3>
                      <span className="text-[10px] font-bold text-green-600 uppercase tracking-widest">+12% This Week</span>
                    </div>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={performanceStats.slice(-7)}>
                          <defs>
                            <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="date" hide />
                          <YAxis hide domain={[0, 100]} />
                          <Tooltip 
                            contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                            labelStyle={{ fontWeight: 'bold' }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="score" 
                            stroke="#4f46e5" 
                            strokeWidth={4}
                            fillOpacity={1} 
                            fill="url(#colorScore)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-8 grid grid-cols-2 gap-4">
                      <div className="p-4 bg-gray-50 rounded-2xl">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Avg Score</p>
                        <p className="text-xl font-serif italic text-gray-900">
                          {performanceStats.length > 0 
                            ? Math.round(performanceStats.reduce((acc, s) => acc + s.score, 0) / performanceStats.length) 
                            : 0}%
                        </p>
                      </div>
                      <div className="p-4 bg-gray-50 rounded-2xl">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Consistency</p>
                        <p className="text-xl font-serif italic text-gray-900">
                          {performanceStats.length > 5 ? 'High' : performanceStats.length > 2 ? 'Medium' : 'Low'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {view === 'videoLesson' && (
              <motion.div 
                key="videoLesson"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="max-w-5xl mx-auto"
              >
                <button 
                  onClick={() => setView('topicDetail')}
                  className="mb-6 flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors"
                >
                  <ArrowLeft size={18} /> Back to Lesson
                </button>

                <div className="bg-black rounded-[40px] aspect-video relative overflow-hidden shadow-2xl group">
                  {isVideoLoading ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white space-y-4">
                      <Loader2 size={48} className="animate-spin text-indigo-400" />
                      <p className="text-lg font-bold animate-pulse">Generating Cinematic Lesson...</p>
                    </div>
                  ) : videoScript ? (
                    <div className="absolute inset-0 flex flex-col">
                      <div className="flex-1 p-12 flex items-center justify-center text-center">
                        <AnimatePresence mode="wait">
                          <motion.div 
                            key={videoScript.scenes[0]?.visual}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="space-y-6"
                          >
                            <h3 className="text-4xl md:text-6xl font-bold text-white tracking-tight leading-tight">
                              {videoScript.scenes[0]?.visual}
                            </h3>
                            <p className="text-indigo-400 text-xl font-medium italic">
                              "{videoScript.scenes[0]?.audio}"
                            </p>
                          </motion.div>
                        </AnimatePresence>
                      </div>
                      <div className="h-24 bg-gradient-to-t from-black/80 to-transparent p-6 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <button className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-black">
                            <Play size={24} fill="currentColor" />
                          </button>
                          <div className="space-y-1">
                            <p className="text-white text-sm font-bold">{videoScript.title}</p>
                            <div className="w-64 h-1 bg-white/20 rounded-full">
                              <div className="w-1/3 h-full bg-indigo-500 rounded-full" />
                            </div>
                          </div>
                        </div>
                        <div className="text-white/60 text-xs font-mono">0:45 / 2:30</div>
                      </div>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-white">
                      <p>Failed to load video lesson.</p>
                    </div>
                  )}
                </div>

                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-2 space-y-6">
                    <h2 className="text-2xl font-bold">Lesson Script</h2>
                    <div className="space-y-4">
                      {videoScript?.scenes.map((scene, i) => (
                        <div key={i} className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm flex gap-4">
                          <div className="text-indigo-600 font-mono text-sm font-bold pt-1">{scene.time}</div>
                          <div className="space-y-2">
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Visual</p>
                            <p className="text-gray-900 font-medium">{scene.visual}</p>
                            <p className="text-sm font-bold text-gray-400 uppercase tracking-widest pt-2">Audio</p>
                            <p className="text-gray-600 italic">"{scene.audio}"</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-6">
                    <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-lg">
                      <Sparkles className="mb-4" />
                      <h4 className="font-bold mb-2">AI Teacher Insight</h4>
                      <p className="text-sm text-indigo-100 leading-relaxed">
                        This video lesson was dynamically generated to focus on the core visual representations of this topic.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {view === 'performance' && (
              <motion.div 
                key="performance"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-6xl mx-auto space-y-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-3xl font-bold tracking-tight">Performance Engine</h2>
                    <p className="text-gray-500">Real-time analytics and weak-topic detection.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl border border-blue-100 flex items-center gap-2">
                      <Trophy size={16} />
                      <span className="text-sm font-bold">Predicted Rank: {predictedRank}</span>
                    </div>
                    <div className="px-4 py-2 bg-green-50 text-green-700 rounded-xl border border-green-100 flex items-center gap-2">
                      <Activity size={16} />
                      <span className="text-sm font-bold">System Optimized</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Main Chart */}
                  <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold flex items-center gap-2">
                        <TrendingUp size={18} className="text-blue-600" />
                        Score Progression
                      </h3>
                      <select className="text-xs font-bold border-none bg-gray-50 rounded-lg p-2 focus:ring-0">
                        <option>Last 20 Attempts</option>
                        <option>Last 7 Days</option>
                      </select>
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={performanceStats}>
                          <defs>
                            <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fontSize: 10, fill: '#94a3b8'}}
                            dy={10}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fontSize: 10, fill: '#94a3b8'}}
                            domain={[0, 100]}
                          />
                          <Tooltip 
                            contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                            labelStyle={{fontWeight: 'bold', marginBottom: '4px'}}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="score" 
                            stroke="#3b82f6" 
                            strokeWidth={3}
                            fillOpacity={1} 
                            fill="url(#colorScore)" 
                            animationDuration={1000}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Stats Cards */}
                  <div className="space-y-6">
                    <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-lg shadow-indigo-100 relative overflow-hidden">
                      <Zap className="absolute -right-4 -bottom-4 w-24 h-24 opacity-10 rotate-12" />
                      <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest mb-1">Average Accuracy</p>
                      <h4 className="text-4xl font-bold mb-4">
                        {performanceStats.length > 0 ? Math.round(performanceStats.reduce((acc, s) => acc + s.score, 0) / performanceStats.length) : 0}%
                      </h4>
                      <div className="flex items-center gap-2 text-xs font-medium bg-white/10 w-fit px-2 py-1 rounded-lg">
                        <TrendingUp size={12} />
                        <span>+5% from last week</span>
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                      <h3 className="font-bold mb-4 flex items-center gap-2">
                        <History size={18} className="text-orange-500" />
                        Recent Activity
                      </h3>
                      <div className="space-y-4">
                        {performanceStats.slice(-3).reverse().map((stat, i) => (
                          <div key={i} className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-bold text-gray-900">{stat.topic}</p>
                              <p className="text-[10px] text-gray-500">{stat.date}</p>
                            </div>
                            <div className={`text-sm font-bold ${stat.score >= 80 ? 'text-green-600' : stat.score >= 60 ? 'text-blue-600' : 'text-orange-600'}`}>
                              {stat.score}%
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Weak Topics */}
                  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold mb-6 flex items-center gap-2">
                      <Brain size={18} className="text-purple-600" />
                      Weak Topics (Action Required)
                    </h3>
                    <div className="space-y-4">
                      {performanceStats.filter(s => s.score < 70).slice(-3).map((stat, i) => (
                        <div key={i} className="p-4 bg-purple-50 rounded-2xl border border-purple-100 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-purple-600 shadow-sm">
                              <BookOpen size={20} />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-gray-900">{stat.topic}</p>
                              <p className="text-xs text-purple-600 font-medium">Score: {stat.score}%</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => handleLearn(stat.topic)}
                            className="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold hover:bg-purple-700 transition-all"
                          >
                            Revise Now
                          </button>
                        </div>
                      ))}
                      {performanceStats.filter(s => s.score < 70).length === 0 && (
                        <div className="py-10 text-center space-y-2">
                          <CheckCircle2 size={48} className="mx-auto text-green-500 opacity-20" />
                          <p className="text-gray-500 font-medium">No critical weak topics detected!</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Subject Mastery */}
                  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold mb-6 flex items-center gap-2">
                      <GraduationCap size={18} className="text-blue-600" />
                      Subject Mastery
                    </h3>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={Object.keys(ACADEMIC_MEMORY).filter(s => !s.includes('Booster')).map(subject => ({
                          name: subject,
                          score: getSubjectProgress(subject)
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8'}} />
                          <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8'}} domain={[0, 100]} />
                          <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                          <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                            {Object.keys(ACADEMIC_MEMORY).filter(s => !s.includes('Booster')).map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#3b82f6' : '#6366f1'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {view === 'onboarding' && (
              <motion.div 
                key="onboarding"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="max-w-md mx-auto mt-20 p-10 bg-white rounded-[40px] shadow-2xl border border-gray-100 text-center space-y-8"
              >
                <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white mx-auto shadow-xl shadow-indigo-200">
                  <GraduationCap size={40} />
                </div>
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold text-gray-900">Welcome to Nagaraj AI</h2>
                  <p className="text-gray-500">Your personal 10th-grade academic tutor. Let's get started!</p>
                </div>
                <div className="space-y-4">
                  <div className="text-left">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">What is your name?</label>
                    <input 
                      type="text" 
                      id="onboarding-name"
                      placeholder="Enter your name"
                      className="w-full mt-2 p-4 bg-gray-50 border-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded-2xl outline-none transition-all font-bold text-lg"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const name = (e.target as HTMLInputElement).value;
                          if (name.trim()) {
                            setProfile(prev => ({ ...prev, name: name.trim() }));
                            setView('dashboard');
                          }
                        }
                      }}
                    />
                  </div>
                  <button 
                    onClick={() => {
                      const input = document.getElementById('onboarding-name') as HTMLInputElement;
                      const name = input?.value;
                      if (name?.trim()) {
                        setProfile(prev => ({ ...prev, name: name.trim() }));
                        setView('dashboard');
                      }
                    }}
                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all"
                  >
                    Start Learning
                  </button>
                </div>
              </motion.div>
            )}

            {view === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-6xl mx-auto space-y-10 pb-20"
              >
                {!selectedSubject ? (
                  <>
                    {/* Welcome Hero */}
                    <section className="relative overflow-hidden bg-indigo-600 rounded-[40px] p-8 md:p-12 text-white shadow-2xl shadow-indigo-200">
                      <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -mr-48 -mt-48 blur-3xl" />
                      <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-400/20 rounded-full -ml-32 -mb-32 blur-2xl" />
                      
                      <div className="relative z-10 grid md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-6">
                          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-xs font-bold backdrop-blur-md">
                            <Sparkles size={14} />
                            <span>WELCOME BACK, {profile.name.toUpperCase()}!</span>
                          </div>
                          <h2 className="text-4xl md:text-5xl font-serif italic leading-tight">
                            Master your 10th grade <br /> with AI-powered precision.
                          </h2>
                          <p className="text-indigo-100 text-lg max-w-md">
                            Your personalized learning path is ready. Pick a subject or ask Nagaraj AI a question to get started.
                          </p>
                          <div className="flex flex-wrap gap-4">
                            <button 
                              onClick={() => setView('aiAssistant')}
                              className="px-6 py-3 bg-white text-indigo-600 rounded-2xl font-bold shadow-lg hover:bg-indigo-50 transition-all flex items-center gap-2"
                            >
                              <Brain size={18} /> Ask AI Anything
                            </button>
                            <button 
                              onClick={() => {
                                const firstSubject = Object.keys(ACADEMIC_MEMORY).find(s => !s.includes('Booster'));
                                if (firstSubject) setSelectedSubject(firstSubject);
                                setView('dashboard');
                              }}
                              className="px-6 py-3 bg-indigo-500 text-white border border-white/30 rounded-2xl font-bold hover:bg-indigo-400 transition-all"
                            >
                              Start Learning
                            </button>
                          </div>
                        </div>
                        
                        <div className="hidden md:grid grid-cols-2 gap-4">
                          <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/10 space-y-2">
                            <p className="text-indigo-200 text-xs font-bold uppercase tracking-widest">Current Streak</p>
                            <div className="flex items-center gap-3">
                              <Flame size={24} className="text-orange-400" />
                              <span className="text-3xl font-bold">{profile.streak} Days</span>
                            </div>
                          </div>
                          <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/10 space-y-2">
                            <p className="text-indigo-200 text-xs font-bold uppercase tracking-widest">Global Rank</p>
                            <div className="flex items-center gap-3">
                              <Trophy size={24} className="text-yellow-400" />
                              <span className="text-3xl font-bold">{predictedRank}</span>
                            </div>
                          </div>
                          <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/10 space-y-2 col-span-2">
                            <p className="text-indigo-200 text-xs font-bold uppercase tracking-widest">Learning Progress</p>
                            <div className="flex items-center justify-between text-sm font-bold mb-1">
                              <span>Level {profile.level}</span>
                              <span>{profile.points % 500} / 500 XP</span>
                            </div>
                            <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${(profile.points % 500) / 5}%` }}
                                className="h-full bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Daily Habits Tracker */}
                    <section className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-xl">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[12px]">
                          <CheckCircle2 size={16} />
                          <span>Daily Learning Habits</span>
                        </div>
                        <span className="text-xs font-bold text-slate-400 bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
                          Earn +10 XP each
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {[
                          { id: 'reading', label: 'Read 1 Chapter', icon: <BookOpen size={20} />, activeClasses: 'border-emerald-500 bg-emerald-50 text-emerald-900', iconActive: 'bg-emerald-500 text-white', textActive: 'text-emerald-600/80' },
                          { id: 'problemSolving', label: 'Solve 5 Problems', icon: <Target size={20} />, activeClasses: 'border-blue-500 bg-blue-50 text-blue-900', iconActive: 'bg-blue-500 text-white', textActive: 'text-blue-600/80' },
                          { id: 'notes', label: 'Review Notes', icon: <PenTool size={20} />, activeClasses: 'border-amber-500 bg-amber-50 text-amber-900', iconActive: 'bg-amber-500 text-white', textActive: 'text-amber-600/80' }
                        ].map(habit => {
                          const today = new Date().toISOString().split('T')[0];
                          const isCompleted = profile.dailyHabits?.date === today && profile.dailyHabits[habit.id as keyof typeof profile.dailyHabits];
                          
                          return (
                            <button
                              key={habit.id}
                              onClick={() => toggleHabit(habit.id as 'reading' | 'problemSolving' | 'notes')}
                              className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${isCompleted ? habit.activeClasses : 'border-slate-100 bg-white hover:border-slate-200 text-slate-700'}`}
                            >
                              <div className={`p-3 rounded-full ${isCompleted ? habit.iconActive : 'bg-slate-100 text-slate-400'}`}>
                                {isCompleted ? <CheckCircle2 size={20} /> : habit.icon}
                              </div>
                              <div>
                                <p className={`font-bold text-sm ${isCompleted ? '' : ''}`}>
                                  {habit.label}
                                </p>
                                <p className={`text-xs ${isCompleted ? habit.textActive : 'text-slate-400'}`}>
                                  {isCompleted ? 'Completed!' : 'Pending...'}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Subject Progress Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {Object.keys(ACADEMIC_MEMORY).filter(s => !s.includes('Booster')).slice(0, 2).map((subject) => {
                        const progress = getSubjectProgress(subject);
                        const completedCount = profile.subjectProgress[subject]?.completedTopics?.length || 0;
                        
                        // Calculate total topics for this subject
                        let total = 0;
                        const subjectData = ACADEMIC_MEMORY[subject];
                        if (subjectData) {
                          const firstKey = Object.keys(subjectData)[0];
                          const firstValue = subjectData[firstKey];
                          const isNested = firstValue && typeof firstValue === 'object' && !('Subtopics' in firstValue);
                          
                          if (isNested) {
                            Object.values(subjectData).forEach((cat: any) => {
                              Object.values(cat).forEach((chapter: any) => {
                                total += chapter.Subtopics?.length || 0;
                              });
                            });
                          } else {
                            Object.values(subjectData).forEach((chapter: any) => {
                              total += chapter.Subtopics?.length || 0;
                            });
                          }
                        }

                        return (
                          <div key={subject} className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-xl space-y-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-2xl ${getSubjectTheme(subject).bg} ${getSubjectTheme(subject).text}`}>
                                  {getSubjectTheme(subject).iconLarge}
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">{subject}</h3>
                              </div>
                              <span className={`text-2xl font-black ${getSubjectTheme(subject).text}`}>{progress}%</span>
                            </div>
                            <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                className={`h-full ${getSubjectTheme(subject).bar}`}
                              />
                            </div>
                            <p className="text-xs text-gray-400 font-medium uppercase tracking-widest">
                              {completedCount} of {total} topics mastered
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Personalized Recommendations */}
                    <section className="space-y-6">
                      <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[10px]">
                        <Sparkles size={14} />
                        <span>Recommended for You</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {getRecommendations().map((rec, i) => (
                          <button
                            key={i}
                            onClick={() => handleLearn(rec.topic, rec.chapter, rec.type)}
                            className="p-6 bg-white rounded-3xl border border-gray-100 shadow-md hover:shadow-xl transition-all text-left group"
                          >
                            <div className="flex items-center justify-between mb-4">
                              <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest ${
                                rec.type === 'Maths' || rec.type === 'Mathematics' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                              }`}>
                                {rec.type}
                              </span>
                              <ChevronRight size={16} className="text-gray-300 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all" />
                            </div>
                            <h4 className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{rec.topic}</h4>
                            <p className="text-xs text-gray-400 mt-1">{rec.chapter}</p>
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* Subject Selection */}
                    <section className="space-y-6">
                      <div className="flex items-center justify-between">
                        <h3 className="text-2xl font-bold text-gray-900">Choose a Subject</h3>
                        <p className="text-sm text-gray-500 font-medium">Select a subject to explore chapters</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {Object.keys(ACADEMIC_MEMORY).filter(s => !s.includes('Booster')).map((subject, i) => (
                          <SubjectCard 
                            key={subject}
                            title={subject} 
                            description={`Master ${subject} with step-by-step AI guidance.`}
                            icon={getSubjectTheme(subject).iconXLarge}
                            color={getSubjectTheme(subject).color as any}
                            onClick={() => setSelectedSubject(subject)}
                          />
                        ))}
                      </div>
                    </section>

                    {/* Quick Tools */}
                    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <button 
                        onClick={() => setView('booster')}
                        className="p-6 bg-orange-50 border border-orange-100 rounded-3xl text-left hover:shadow-lg transition-all group"
                      >
                        <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <Zap size={20} />
                        </div>
                        <h4 className="font-bold text-orange-900">Exam Booster</h4>
                        <p className="text-xs text-orange-700/70 mt-1">High-priority revision</p>
                      </button>
                      <button 
                        onClick={() => setView('performance')}
                        className="p-6 bg-blue-50 border border-blue-100 rounded-3xl text-left hover:shadow-lg transition-all group"
                      >
                        <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <BarChart3 size={20} />
                        </div>
                        <h4 className="font-bold text-blue-900">Performance</h4>
                        <p className="text-xs text-blue-700/70 mt-1">Track your progress</p>
                      </button>
                      <button 
                        onClick={() => setView('displayOnly')}
                        className="p-6 bg-emerald-50 border border-emerald-100 rounded-3xl text-left hover:shadow-lg transition-all group"
                      >
                        <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <BookOpen size={20} />
                        </div>
                        <h4 className="font-bold text-emerald-900">Quick Ref</h4>
                        <p className="text-xs text-emerald-700/70 mt-1">Fast definitions</p>
                      </button>
                      <button 
                        onClick={() => setView('profile')}
                        className="p-6 bg-purple-50 border border-purple-100 rounded-3xl text-left hover:shadow-lg transition-all group"
                      >
                        <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                          <User size={20} />
                        </div>
                        <h4 className="font-bold text-purple-900">Profile</h4>
                        <p className="text-xs text-purple-700/70 mt-1">Your achievements</p>
                      </button>
                    </section>
                  </>
                ) : (
                  <div className="space-y-8">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                      <div className="space-y-2">
                        <button 
                          onClick={() => setSelectedSubject(null)}
                          className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 uppercase tracking-widest"
                        >
                          <ArrowLeft size={12} /> Back to Dashboard
                        </button>
                        <h2 className="text-4xl font-bold tracking-tight flex items-center gap-4">
                          {getSubjectTheme(selectedSubject || '').iconXLarge}
                          {selectedSubject}
                        </h2>
                        <p className="text-gray-500">Select a chapter to begin your learning journey.</p>
                      </div>
                      
                      {selectedSubject && ACADEMIC_MEMORY[selectedSubject] && !('Subtopics' in (Object.values(ACADEMIC_MEMORY[selectedSubject])[0] as any)) && (
                        <div className="flex bg-gray-100 p-1 rounded-2xl">
                          {Object.keys(ACADEMIC_MEMORY[selectedSubject]).map((cat) => (
                            <button
                              key={cat}
                              onClick={() => setSelectedCategory(cat as any)}
                              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${
                                selectedCategory === cat 
                                  ? 'bg-white text-blue-600 shadow-sm' 
                                  : 'text-gray-500 hover:text-gray-700'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {Object.keys(chapters).map((chapterName) => (
                        <ChapterCard 
                          key={chapterName}
                          title={chapterName}
                          subtopicsCount={(chapters as any)[chapterName]?.Subtopics?.length || 0}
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
                        className="bg-white rounded-[32px] border border-gray-200 p-8 shadow-xl"
                      >
                        <div className="flex items-center justify-between mb-8">
                          <div>
                            <h3 className="text-2xl font-bold text-gray-900">{selectedChapter}</h3>
                            <p className="text-sm text-gray-500">Choose a subtopic to start learning</p>
                          </div>
                          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                            <BookOpen size={24} />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {(chapters as any)[selectedChapter].Subtopics.map((sub: string) => (
                            <button
                              key={sub}
                              onClick={() => handleLearn(sub, selectedChapter!, selectedCategory || selectedSubject!)}
                              onMouseEnter={() => handleLearn(sub, selectedChapter!, selectedCategory || selectedSubject!, true)}
                              className="group flex items-center justify-between p-5 bg-gray-50 rounded-2xl border border-transparent hover:border-blue-200 hover:bg-white hover:shadow-lg transition-all text-left"
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm group-hover:bg-blue-600 group-hover:text-white transition-all">
                                  <Play size={16} />
                                </div>
                                <span className="font-bold text-gray-700 group-hover:text-gray-900">{sub}</span>
                              </div>
                              <ChevronRight size={18} className="text-gray-300 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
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
                    className="flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold transition-colors uppercase text-[10px] tracking-widest"
                  >
                    <ArrowLeft size={16} />
                    Back to {previousView === 'dashboard' ? 'Chapters' : 'Search'}
                  </button>
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Academic Intelligence</div>
                </div>

                <div className="bg-white rounded-[40px] border border-gray-200 shadow-2xl overflow-hidden">
                  <div className="bg-indigo-600 p-10 md:p-16 text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -mr-48 -mt-48 blur-3xl" />
                    <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-400/20 rounded-full -ml-32 -mb-32 blur-2xl" />
                    
                    <div className="relative z-10 space-y-4">
                      {selectedChapter && (
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full text-[10px] font-bold uppercase tracking-widest backdrop-blur-md">
                          <BookOpen size={12} />
                          <span>{selectedChapter}</span>
                        </div>
                      )}
                      <h2 className="text-4xl md:text-5xl font-serif italic leading-tight">{selectedSubtopic}</h2>
                      <div className="flex items-center gap-6 pt-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-indigo-100">
                          <Clock size={14} />
                          <span>15 min read</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-indigo-100">
                          <Sparkles size={14} />
                          <span>AI Verified Content</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-8 md:p-16 space-y-16">
                    {isLoading ? (
                      <div className="flex flex-col items-center justify-center h-full space-y-6 py-24">
                        <div className="relative">
                          <div className="w-20 h-20 border-4 border-indigo-100 rounded-full animate-pulse" />
                          <Loader2 className="absolute inset-0 m-auto animate-spin text-indigo-600" size={40} />
                        </div>
                        <div className="text-center space-y-2">
                          <p className="text-xl font-serif italic text-gray-900">Nagaraj is thinking...</p>
                          <p className="text-sm text-gray-400 font-medium">Synthesizing academic resources and examples</p>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Explanation Section */}
                        <section className="space-y-8">
                          <div className="flex items-center gap-4">
                            <div className="h-[1px] flex-1 bg-gray-100" />
                            <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[10px]">
                              <BookOpen size={14} />
                              <span>Lesson Content</span>
                            </div>
                            <div className="h-[1px] flex-1 bg-gray-100" />
                          </div>

                          {/* Audio Controls */}
                          <div className="flex items-center justify-center gap-4 bg-slate-50 p-4 rounded-3xl border border-slate-100">
                            <div className="flex items-center gap-2 mr-4">
                              <Volume2 size={18} className="text-indigo-600" />
                              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Audio Guide</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isSpeaking || isPaused ? (
                                <>
                                  {isPaused ? (
                                    <button 
                                      onClick={resumeSpeech}
                                      className="p-3 bg-white text-indigo-600 rounded-2xl shadow-sm hover:shadow-md transition-all border border-indigo-50"
                                      title="Resume"
                                    >
                                      <Play size={20} fill="currentColor" />
                                    </button>
                                  ) : (
                                    <button 
                                      onClick={pauseSpeech}
                                      className="p-3 bg-white text-indigo-600 rounded-2xl shadow-sm hover:shadow-md transition-all border border-indigo-50"
                                      title="Pause"
                                    >
                                      <Pause size={20} fill="currentColor" />
                                    </button>
                                  )}
                                  <button 
                                    onClick={stopSpeech}
                                    className="p-3 bg-white text-red-500 rounded-2xl shadow-sm hover:shadow-md transition-all border border-red-50"
                                    title="Stop"
                                  >
                                    <Square size={20} fill="currentColor" />
                                  </button>
                                </>
                              ) : (
                                <button 
                                  onClick={() => speakText(explanation || '')}
                                  className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2"
                                >
                                  <Play size={18} fill="currentColor" />
                                  <span>Play Lesson Audio</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="prose prose-indigo max-w-none text-gray-700 leading-relaxed font-sans text-lg">
                            <MemoizedMarkdown content={explanation || ''} />
                          </div>
                        </section>

                        {/* Example Section */}
                        {topicExample && (
                          <section className="relative p-8 md:p-12 bg-indigo-50 rounded-[32px] border border-indigo-100 overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10">
                              <Zap size={120} />
                            </div>
                            <div className="relative z-10 space-y-6">
                              <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[10px]">
                                <Zap size={14} />
                                <span>Real-World Application</span>
                              </div>
                              <div className="text-gray-800 leading-relaxed italic text-xl font-serif">
                                "{topicExample}"
                              </div>
                            </div>
                          </section>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8">
                          <button 
                            onClick={() => startLBAQuiz(selectedSubtopic || '')}
                            className="flex-1 px-8 py-5 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 group"
                          >
                            <Brain size={20} className="group-hover:scale-110 transition-transform" /> 
                            <span>Test Your Knowledge</span>
                          </button>
                          <button 
                            onClick={() => generateVideoLesson(selectedSubtopic || '')}
                            className="flex-1 px-8 py-5 bg-white text-indigo-600 border-2 border-indigo-600 rounded-2xl font-bold hover:bg-indigo-50 transition-all flex items-center justify-center gap-3 group"
                          >
                            <Video size={20} className="group-hover:scale-110 transition-transform" /> 
                            <span>Watch Video Lesson</span>
                          </button>
                          <button 
                            onClick={() => speakText(explanation || '')}
                            className="px-8 py-5 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all flex items-center justify-center gap-3"
                            title="Listen to Lesson"
                          >
                            <Volume2 size={20} />
                          </button>
                          
                          {selectedSubtopic && (
                            <button 
                              onClick={() => markTopicCompleted(selectedSubtopic)}
                              disabled={(() => {
                                let subject = selectedSubject;
                                if (!subject) {
                                  const item = searchData.find(d => d.topic === selectedSubtopic);
                                  subject = item?.subject || item?.type || '';
                                }
                                return profile.subjectProgress[subject!]?.completedTopics.includes(selectedSubtopic);
                              })()}
                              className={`px-8 py-5 rounded-2xl font-bold transition-all flex items-center justify-center gap-3 ${
                                (() => {
                                  let subject = selectedSubject;
                                  if (!subject) {
                                    const item = searchData.find(d => d.topic === selectedSubtopic);
                                    subject = item?.subject || item?.type || '';
                                  }
                                  return profile.subjectProgress[subject!]?.completedTopics.includes(selectedSubtopic);
                                })()
                                  ? 'bg-green-100 text-green-600 cursor-default'
                                  : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                              }`}
                            >
                              <CheckCircle2 size={20} />
                              <span>{(() => {
                                let subject = selectedSubject;
                                if (!subject) {
                                  const item = searchData.find(d => d.topic === selectedSubtopic);
                                  subject = item?.subject || item?.type || '';
                                }
                                return profile.subjectProgress[subject!]?.completedTopics.includes(selectedSubtopic) ? 'Completed' : 'Mark Completed';
                              })()}</span>
                            </button>
                          )}
                        </div>

                        {/* LBA Questions Section */}
                        {topicLBA && topicLBA.length > 0 && (
                          <section className="space-y-8 pt-8">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-[0.2em] text-[10px]">
                                <CheckCircle2 size={14} />
                                <span>Practice Questions</span>
                              </div>
                              <button
                                onClick={() => startLBAQuiz(selectedSubtopic!)}
                                className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                              >
                                View full quiz <ChevronRight size={12} />
                              </button>
                            </div>
                            <div className="grid gap-4">
                              {topicLBA.map((q, i) => (
                                <div key={i} className="p-6 bg-gray-50 rounded-2xl border border-gray-100 flex gap-4 transition-all hover:bg-white hover:shadow-md">
                                  <span className="font-serif italic text-indigo-600 font-bold text-lg">{i + 1}.</span>
                                  <p className="text-gray-700 font-medium leading-relaxed">{q}</p>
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
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Question {currentQuizIndex + 1} of {quizQuestions.length}</span>
                            {quizQuestions[currentQuizIndex].difficulty && (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                quizQuestions[currentQuizIndex].difficulty === 'Easy' ? 'bg-green-100 text-green-600' :
                                quizQuestions[currentQuizIndex].difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-600' :
                                'bg-red-100 text-red-600'
                              }`}>
                                {quizQuestions[currentQuizIndex].difficulty}
                              </span>
                            )}
                          </div>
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

                {/* Interactive Flashcards */}
                <div className="mt-12">
                   <FlashcardDeck concepts={[
                     {term: "Ohm's Law", definition: "At constant temperature, the current through an ideal resistor is directly proportional to the voltage across it. (V = IR)"},
                     {term: "Mirror Formula", definition: "The equation relating object distance (u), image distance (v), and focal length (f) of a spherical mirror: 1/f = 1/v + 1/u"},
                     {term: "Oxidation", definition: "The process of losing electrons or gaining oxygen during a chemical reaction."},
                     {term: "Respiration", definition: "A biochemical process in which the cells of an organism obtain energy by combining oxygen and glucose, resulting in the release of carbon dioxide, water, and ATP."},
                     {term: "Myopia", definition: "A vision condition where near objects are seen clearly, but distant objects appear blurred (Nearsightedness). Corrected using a concave lens."}
                   ]} />
                </div>
              </motion.div>
            )}

            {view === 'aiAssistant' && (
              <motion.div 
                key="aiAssistant"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-4xl mx-auto h-[calc(100vh-12rem)] flex flex-col"
              >
                <div className="bg-white rounded-3xl shadow-xl border border-gray-100 flex-1 flex flex-col overflow-hidden">
                  {/* Chat Header */}
                  <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-indigo-50/50">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-indigo-600 rounded-2xl text-white shadow-lg shadow-indigo-200">
                        <Brain size={24} />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-gray-900">Nagaraj AI Tutor</h2>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                          <span className="text-xs text-gray-500 font-medium">Online & Ready to help</span>
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={() => setChatMessages([{ role: 'model', text: 'Hello! I am Nagaraj AI, your personal 10th-grade tutor. How can I help you with your studies today?' }])}
                      className="text-xs font-bold text-indigo-600 hover:underline uppercase tracking-widest"
                    >
                      Clear Chat
                    </button>
                  </div>

                  {/* Chat Messages */}
                  <div 
                    ref={chatScrollRef}
                    className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
                  >
                    {chatMessages.map((msg, i) => (
                      <motion.div 
                        key={i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`max-w-[85%] p-4 rounded-2xl ${
                          msg.role === 'user' 
                            ? 'bg-indigo-600 text-white rounded-tr-none' 
                            : 'bg-gray-100 text-gray-800 rounded-tl-none border border-gray-200'
                        }`}>
                          <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:mb-2 prose-headings:mt-4 first:prose-headings:mt-0">
                            <MemoizedMarkdown content={msg.text} />
                          </div>
                          {msg.image && (
                            <div className="mt-3 rounded-xl overflow-hidden border border-white/20 shadow-sm max-w-xs">
                              <img src={msg.image} alt="User upload" className="w-full h-auto" />
                            </div>
                          )}
                          {msg.role === 'model' && msg.text !== '' && (
                            <button
                              onClick={() => {
                                speakText(msg.text);
                              }}
                              className="mt-2 text-[10px] text-indigo-600 font-bold flex items-center gap-1 hover:underline"
                            >
                              <Zap size={10} />
                              Read Aloud
                            </button>
                          )}
                          {msg.detectedTopic && (
                            <button
                              onClick={() => handleLearn(msg.detectedTopic!.topic, msg.detectedTopic!.chapter, msg.detectedTopic!.type)}
                              className="mt-4 w-full py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                            >
                              <Sparkles size={14} />
                              Go to {msg.detectedTopic.topic} Lesson
                            </button>
                          )}
                          {msg.role === 'model' && msg.text === '' && (
                            <div className="flex gap-1 py-2">
                              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                              <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Suggested Questions */}
                  {!isAssistantChatLoading && chatMessages.length < 3 && (
                    <div className="px-6 py-2 flex flex-wrap gap-2">
                      {[
                        "Explain Ohm's Law simply",
                        "How to solve Quadratic Equations?",
                        "What is Photosynthesis?",
                        "Give me a Physics example"
                      ].map((q, i) => (
                        <button
                          key={i}
                          onClick={() => sendMessage(q)}
                          className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-full border border-indigo-100 hover:bg-indigo-100 transition-colors font-medium"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Chat Input */}
                  <div className="p-6 border-t border-gray-100">
                    {selectedImage && (
                      <div className="mb-4 relative inline-block">
                        <img src={selectedImage} alt="Preview" className="w-20 h-20 object-cover rounded-xl border-2 border-indigo-600 shadow-lg" />
                        <button 
                          onClick={() => setSelectedImage(null)}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition-colors"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                    <form onSubmit={handleAssistantChat} className="relative flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={assistantInput}
                          onChange={(e) => setAssistantInput(e.target.value)}
                          placeholder={selectedImage ? "Describe this image or ask a question..." : "Ask Nagaraj AI anything..."}
                          disabled={isAssistantChatLoading}
                          className="w-full pl-6 pr-12 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all font-medium disabled:bg-gray-100"
                        />
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                          <label className="cursor-pointer text-gray-400 hover:text-indigo-600 transition-colors">
                            <Camera size={20} />
                            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                          </label>
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={isAssistantChatLoading || (!assistantInput.trim() && !selectedImage)}
                        className="p-4 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                      >
                        {isAssistantChatLoading ? (
                          <Loader2 size={20} className="animate-spin" />
                        ) : (
                          <Send size={20} />
                        )}
                      </button>
                    </form>
                    <p className="text-[10px] text-center text-gray-400 mt-3 uppercase tracking-widest font-bold">
                      Powered by Gemini 3.1 Pro Intelligence
                    </p>
                  </div>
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

      {/* Floating Buttons */}
      <div className="fixed bottom-8 right-8 flex flex-col gap-4 z-50">
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            const contentArea = document.querySelector('.flex-1.overflow-y-auto');
            if (contentArea) contentArea.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="w-12 h-12 bg-white text-gray-600 rounded-full shadow-xl border border-gray-100 flex items-center justify-center hover:bg-gray-50 transition-all"
        >
          <ChevronUp size={24} />
        </motion.button>

        {view !== 'aiAssistant' && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={{ scale: 1.1, rotate: 5 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setView('aiAssistant')}
            className="w-16 h-16 bg-indigo-600 text-white rounded-full shadow-2xl shadow-indigo-300 flex items-center justify-center group relative"
          >
            <Brain size={28} />
            <div className="absolute right-full mr-4 bg-gray-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none uppercase tracking-widest">
              Ask Nagaraj AI
            </div>
          </motion.button>
        )}
      </div>

      <AnimatePresence>
        {isProgressOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setIsProgressOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl overflow-hidden w-full max-w-4xl max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                    <Target size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Subject Mastery</h2>
                    <p className="text-sm text-gray-500">Domain competency breakdown</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsProgressOpen(false)}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 transition-colors"
                >
                  <MultiplyIcon size={20} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col items-center justify-center bg-gray-50 rounded-2xl p-6 min-h-[400px]">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-6 w-full text-center">Competency Radar</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <RadarChart cx="50%" cy="50%" outerRadius="80%" data={[
                      { subject: 'Maths', A: 85, fullMark: 100 },
                      { subject: 'Physics', A: 65, fullMark: 100 },
                      { subject: 'Chemistry', A: 90, fullMark: 100 },
                      { subject: 'Biology', A: 75, fullMark: 100 },
                    ]}>
                      <PolarGrid stroke="#e5e7eb" />
                      <PolarAngleAxis dataKey="subject" tick={{ fill: '#6b7280', fontSize: 12, fontWeight: 600 }} />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} />
                      <Radar name="Mastery" dataKey="A" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.4} />
                      <Tooltip 
                         contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                         itemStyle={{ color: '#4f46e5', fontWeight: 600 }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="flex flex-col gap-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Targeted Revision</h3>
                    <p className="text-sm text-gray-500">Based on your recent performance, here are the areas that need the most attention.</p>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex gap-4 items-start">
                      <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0 text-red-600">
                        <Zap size={16} />
                      </div>
                      <div>
                        <h4 className="font-bold text-red-900 mb-1">Physics: Electricity</h4>
                        <p className="text-sm text-red-700/80 mb-3">Your score in circuit problems has been consistently below 70%.</p>
                        <button 
                          onClick={() => {
                            setIsProgressOpen(false);
                            setView('dashboard');
                            setSelectedSubject('Science');
                          }}
                          className="text-xs font-bold text-red-600 bg-red-100/50 px-3 py-1.5 rounded-lg hover:bg-red-100 transition-colors"
                        >
                          Review Topic →
                        </button>
                      </div>
                    </div>
                    
                    <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex gap-4 items-start">
                      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0 text-orange-600">
                        <TrendingUp size={16} />
                      </div>
                      <div>
                        <h4 className="font-bold text-orange-900 mb-1">Biology: Life Processes</h4>
                        <p className="text-sm text-orange-700/80 mb-3">Almost mastered, but needs review on specific terminology.</p>
                        <button 
                          onClick={() => {
                            setIsProgressOpen(false);
                            setView('dashboard');
                            setSelectedSubject('Science');
                          }}
                          className="text-xs font-bold text-orange-600 bg-orange-100/50 px-3 py-1.5 rounded-lg hover:bg-orange-100 transition-colors"
                        >
                          Practice Flashcards →
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-auto bg-slate-900 rounded-2xl p-6 text-white relative overflow-hidden group">
                    <div className="absolute right-0 top-0 w-32 h-32 bg-blue-500 rounded-full blur-3xl opacity-20 group-hover:opacity-40 transition-opacity" />
                    <h4 className="font-bold mb-2 flex items-center gap-2 text-lg">
                      <Brain size={20} className="text-blue-400" />
                      Nagaraj Insight
                    </h4>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      "Your Chemistry fundamentals are rock solid. Let's redirect some of that study time towards Physics problem-solving to balance out your overall academic profile."
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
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

function FlashcardDeck({ concepts }: { concepts: {term: string, definition: string}[] }) {
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [isFlipped, setIsFlipped] = React.useState(false);
  const [understanding, setUnderstanding] = React.useState<Record<number, 'got_it' | 'review' | null>>({});

  if (!concepts || concepts.length === 0) return null;

  const currentConcept = concepts[currentIndex];

  const nextCard = () => {
    setIsFlipped(false);
    if (currentIndex < concepts.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const prevCard = () => {
    setIsFlipped(false);
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const markUnderstanding = (status: 'got_it' | 'review') => {
    setUnderstanding(prev => ({ ...prev, [currentIndex]: status }));
    setTimeout(nextCard, 300); // Auto-advance after marking
  };

  const progress = Math.round((Object.keys(understanding).length / concepts.length) * 100);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm flex flex-col items-center mx-auto w-full">
      <div className="w-full flex justify-between items-center mb-6">
         <div className="text-sm font-bold text-indigo-500 uppercase tracking-wider flex items-center gap-2">
           <Brain size={18} />
           Concept Flashcards
         </div>
         <div className="text-sm font-medium text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
           {currentIndex + 1} / {concepts.length}
         </div>
      </div>
      
      {/* Progress bar */}
      <div className="w-full bg-slate-100 h-2 rounded-full mb-8 overflow-hidden">
         <div className="bg-indigo-500 h-full transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      <div 
        className="w-full min-h-[300px] cursor-pointer group relative"
         onClick={() => setIsFlipped(!isFlipped)}
         style={{ perspective: 1000 }}
      >
        <motion.div 
          className="w-full h-full relative"
          style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateX: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.6, type: "spring", stiffness: 260, damping: 20 }}
        >
           {/* Front */}
           <div 
             className="absolute inset-0 bg-slate-50 border-2 border-slate-100 rounded-3xl flex flex-col items-center justify-center p-8 shadow-inner group-hover:border-indigo-100 transition-colors"
             style={{ backfaceVisibility: 'hidden' }}
           >
              <h3 className="text-3xl md:text-4xl font-serif font-bold text-slate-800 text-center">{currentConcept.term}</h3>
              <p className="absolute bottom-8 text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 animate-pulse">
                Click to reveal
              </p>
           </div>
           
           {/* Back */}
           <div 
             className="absolute inset-0 bg-indigo-600 border-2 border-indigo-500 rounded-3xl flex items-center justify-center p-8 shadow-xl" 
             style={{ transform: "rotateX(180deg)", backfaceVisibility: 'hidden' }}
           >
              <p className="text-xl md:text-2xl text-white text-center font-medium leading-relaxed">{currentConcept.definition}</p>
           </div>
        </motion.div>
      </div>

      {isFlipped ? (
        <motion.div 
           initial={{ opacity: 0, y: 10 }}
           animate={{ opacity: 1, y: 0 }}
           className="mt-8 flex gap-4 w-full justify-center"
        >
          <button 
             onClick={(e) => { e.stopPropagation(); markUnderstanding('review'); }}
             className={`px-6 py-4 rounded-2xl font-bold flex items-center gap-2 transition-all flex-1 justify-center ${understanding[currentIndex] === 'review' ? 'bg-orange-100 text-orange-700 ring-2 ring-orange-400 shadow-inner' : 'bg-white text-slate-600 hover:bg-orange-50 hover:text-orange-600 border border-slate-200 hover:border-orange-200 hover:shadow-md'}`}
          >
             <RefreshCw size={20} />
             Needs Review
          </button>
          <button 
             onClick={(e) => { e.stopPropagation(); markUnderstanding('got_it'); }}
             className={`px-6 py-4 rounded-2xl font-bold flex items-center gap-2 transition-all flex-1 justify-center ${understanding[currentIndex] === 'got_it' ? 'bg-emerald-100 text-emerald-700 ring-2 ring-emerald-400 shadow-inner' : 'bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 border border-slate-200 hover:border-emerald-200 hover:shadow-md'}`}
          >
             <CheckCircle2 size={20} />
             Got It
          </button>
        </motion.div>
      ) : (
        <div className="mt-8 h-[60px]" /> /* Placeholder space to prevent jump */
      )}

      <div className="flex items-center gap-6 mt-6 w-full justify-between">
         <button 
           onClick={prevCard}
           disabled={currentIndex === 0}
           className="p-4 disabled:opacity-30 hover:bg-slate-100 rounded-2xl transition-colors text-slate-500 hover:text-slate-900 border border-transparent hover:border-slate-200"
         >
           <ChevronLeft size={24} />
         </button>
         <div className="flex gap-2 bg-slate-50 p-3 rounded-full border border-slate-100 overflow-x-auto max-w-[200px] no-scrollbar">
            {concepts.map((_, idx) => (
              <div 
                key={idx} 
                className={`w-3 h-3 flex-shrink-0 rounded-full transition-colors ${idx === currentIndex ? 'bg-indigo-500 scale-125' : understanding[idx] === 'got_it' ? 'bg-emerald-400' : understanding[idx] === 'review' ? 'bg-orange-400' : 'bg-slate-200'}`} 
              />
            ))}
         </div>
         <button 
           onClick={nextCard}
           disabled={currentIndex === concepts.length - 1}
           className="p-4 disabled:opacity-30 hover:bg-slate-100 rounded-2xl transition-colors text-slate-500 hover:text-slate-900 border border-transparent hover:border-slate-200"
         >
           <ChevronRight size={24} />
         </button>
      </div>
    </div>
  )
}
