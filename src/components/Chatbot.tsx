import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Loader2, 
  Sparkles, 
  User, 
  Bot, 
  History, 
  Save, 
  Trash2, 
  PlusCircle, 
  ArrowLeft, 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  Square, 
  Mic, 
  MicOff,
  FileText,
  Download,
  Printer,
  BookOpen,
  ExternalLink,
  Youtube,
  GitBranch,
  Image as ImageIcon,
  RotateCcw,
  RotateCw,
  Star,
  Edit3,
  Check,
  CheckCircle2
} from 'lucide-react';
import { getAuthService, getDbService, collection, query, where, getDocs } from '../lib/firebase';
import { chatWithSanctuary, generateLiteraryWorkExport, getThematicImagesForTopic } from '../services/geminiService';
import {
  CHAT_SESSIONS_UPDATED_EVENT,
  fetchAllUserChatSessions,
  saveChatSession,
  renameChatSession,
  deleteChatSession,
} from '../services/chatSessionService';
import { Inquiry, UserProfile, ChatSession, LiteraryWorkExport } from '../types';
import { cn } from '../lib/utils';
import PremiumOverlay from './PremiumOverlay';
import { exportElementToPdf } from '../utils/pdfExporter';
import ScholarVoiceDropdown from './ScholarVoiceDropdown';
import { 
  speakWithScholarVoice, 
  stopScholarSpeech, 
  pauseScholarSpeech, 
  resumeScholarSpeech, 
  rewindScholarSpeech, 
  fastForwardScholarSpeech, 
  seekScholarSpeech, 
  subscribeScholarSpeechProgress, 
  ScholarSpeechState 
} from '../lib/ttsHelper';
import { GUEST_SAVED_SESSIONS } from '../data/guestData';

interface Message {
  role: 'user' | 'model';
  text: string;
}

interface ChatbotProps {
  userProfile: UserProfile | null;
  openSignal?: { open: boolean; view: 'chat' | 'sessions'; id: number; session?: ChatSession };
  onUpdateProfile?: (updatedProfile: UserProfile) => void;
}

export default function Chatbot({ userProfile, openSignal, onUpdateProfile }: ChatbotProps) {
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(userProfile);
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setCurrentProfile(userProfile);
  }, [userProfile]);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: "Greetings, pilgrim. I am here to help you reflect on your recent seekings and see how they apply to your life today. How can I assist your study?" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recentInquiries, setRecentInquiries] = useState<Inquiry[]>([]);
  const [view, setView] = useState<'chat' | 'sessions'>('chat');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentSessionName, setCurrentSessionName] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [sessionName, setSessionName] = useState('');
  const [showSaveNaming, setShowSaveNaming] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  
  // Audio Speech (Text-to-Speech & Speech-to-Text) States
  const [speakingSessionId, setSpeakingSessionId] = useState<string | null>(null);
  const [speakingMessageText, setSpeakingMessageText] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechState, setSpeechState] = useState<ScholarSpeechState>({
    isPlaying: false,
    isPaused: false,
    currentTime: 0,
    duration: 0,
    percent: 0,
    text: '',
    currentChunkIndex: 0,
    totalChunks: 0
  });

  useEffect(() => {
    const unsubscribe = subscribeScholarSpeechProgress((state) => {
      setSpeechState(state);
      setIsPaused(state.isPaused);
      if (!state.isPlaying && !state.isPaused) {
        if (state.totalChunks > 0 && state.currentChunkIndex >= state.totalChunks) {
          setSpeakingSessionId(null);
          setSpeakingMessageText(null);
        } else if (state.currentTime === 0 && state.duration === 0) {
          setSpeakingSessionId(null);
          setSpeakingMessageText(null);
        }
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const formatAudioTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Literary Work Export States
  const [selectedSessionForExport, setSelectedSessionForExport] = useState<ChatSession | null>(null);
  const [literaryWork, setLiteraryWork] = useState<LiteraryWorkExport | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  const isPremium = userProfile?.tier === 'premium' || userProfile?.role === 'admin';

  const handleExportLiteraryWork = async (session: ChatSession) => {
    if (!isPremium) {
      setShowPremiumModal(true);
      return;
    }

    setSelectedSessionForExport(session);
    setIsSynthesizing(true);
    setLiteraryWork(null);

    try {
      const data = await generateLiteraryWorkExport(session.name, session.messages);
      setLiteraryWork(data);
    } catch (err) {
      console.error("Error synthesizing literary work:", err);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const downloadPdf = async () => {
    if (!pdfRef.current || !selectedSessionForExport) return;
    setIsGeneratingPdf(true);

    try {
      const cleanFileName = selectedSessionForExport.name.replace(/[^a-zA-Z0-9]/g, '_');
      await exportElementToPdf(pdfRef.current, `XeJesUs-Literary-Work-${cleanFileName}`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };


  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (openSignal && openSignal.id > 0) {
      setIsVisible(true);
      setIsOpen(openSignal.open);
      if (openSignal.view) {
        setView(openSignal.view);
      }
      if (openSignal.session) {
        loadSession(openSignal.session);
      }
      fetchSessions().catch(err => console.error("Error in fetchSessions:", err));
    }
  }, [openSignal]);

  useEffect(() => {
    if (isOpen) {
      if (recentInquiries.length === 0) {
        fetchRecentInquiries().catch(err => console.error("Error in fetchRecentInquiries:", err));
      }
      fetchSessions().catch(err => console.error("Error in fetchSessions:", err));
    }
  }, [isOpen]);

  useEffect(() => {
    const handleSessionsUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      fetchSessions().catch(err => console.error("Error syncing sessions:", err));
      if (detail?.action === 'rename' && detail?.sessionId && detail.sessionId === currentSessionId && detail.name) {
        setCurrentSessionName(detail.name);
      }
      if (detail?.action === 'delete' && detail?.sessionId && detail.sessionId === currentSessionId) {
        setCurrentSessionId(null);
        setCurrentSessionName('');
      }
    };
    window.addEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionsUpdated);
    return () => window.removeEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionsUpdated);
  }, [currentSessionId, userProfile]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, view]);

  // Text-To-Speech Functions
  const stopSpeech = () => {
    stopScholarSpeech();
    setSpeakingSessionId(null);
    setSpeakingMessageText(null);
    setIsPaused(false);
  };

  const handleVoiceChange = (updatedProfile: UserProfile, newVoiceName: string, gender: 'male' | 'female') => {
    setCurrentProfile(updatedProfile);
    onUpdateProfile?.(updatedProfile);

    if (speakingSessionId) {
      const activeSession = sessions.find(s => s.id === speakingSessionId);
      if (activeSession) {
        speakSession(activeSession, updatedProfile, newVoiceName, gender);
      }
    }
  };

  const speakSession = (
    session: ChatSession,
    overrideProfile?: UserProfile | null,
    overrideVoice?: string,
    overrideGender?: 'male' | 'female'
  ) => {
    if (speakingSessionId === session.id && !overrideVoice) {
      if (isPaused) {
        resumeScholarSpeech();
        setIsPaused(false);
      } else {
        pauseScholarSpeech();
        setIsPaused(true);
      }
      return;
    }

    stopSpeech();

    const sanitizeChatText = (str: string) => {
      if (!str) return '';
      return str
        .replace(/\bSpeak clearly and reverently (?:like|as|in the style of)?\s*[^:.\n]*[:.]?\s*/gi, '')
        .replace(/\bSpeak (?:clearly|reverently|solemnly)\b[^:.\n]*[:.]\s*/gi, '')
        .replace(/\[?\s*Speak clearly and reverently[^\]\n]*\]?:?\s*/gi, '')
        .replace(/^Sanctuary Scholar says:\s*/gi, '')
        .replace(/^Pilgrim asked:\s*/gi, '')
        .replace(/\*+/g, '')
        .replace(/#+/g, '')
        .replace(/`+/g, '')
        .replace(/_+/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const sessionTitle = sanitizeChatText(session.name) || 'Sanctuary Dialogue';
    const messageParts = (session.messages || [])
      .map(m => {
        const cleaned = sanitizeChatText(m.text);
        if (!cleaned) return null;
        const speaker = m.role === 'model' ? 'Scholar' : 'Pilgrim';
        return `${speaker}: ${cleaned}`;
      })
      .filter(Boolean);

    const fullScript = [
      `Saved session titled ${sessionTitle}.`,
      ...messageParts
    ].join('. ');

    if (!fullScript.trim()) return;

    const profileToUse = overrideProfile || currentProfile;

    speakWithScholarVoice(fullScript, {
      profile: profileToUse,
      voiceName: overrideVoice,
      gender: overrideGender,
      onStart: () => {
        setSpeakingSessionId(session.id || null);
        setIsPaused(false);
      },
      onEnd: () => {
        setSpeakingSessionId(null);
        setIsPaused(false);
      },
      onError: (e) => {
        console.error("Speech synthesis error:", e);
        setSpeakingSessionId(null);
        setIsPaused(false);
      }
    });
  };

  const speakText = (text: string) => {
    if (speakingMessageText === text) {
      stopSpeech();
      return;
    }

    stopSpeech();

    const clean = text
      .replace(/\bSpeak clearly and reverently (?:like|as|in the style of)?\s*[^:.\n]*[:.]?\s*/gi, '')
      .replace(/\bSpeak (?:clearly|reverently|solemnly)\b[^:.\n]*[:.]\s*/gi, '')
      .replace(/\[?\s*Speak clearly and reverently[^\]\n]*\]?:?\s*/gi, '')
      .trim();

    if (!clean) return;

    speakWithScholarVoice(clean, {
      profile: currentProfile,
      onStart: () => {
        setSpeakingMessageText(text);
      },
      onEnd: () => {
        setSpeakingMessageText(null);
      },
      onError: () => {
        setSpeakingMessageText(null);
      }
    });
  };

  // Speech-to-Text Function (Voice Dictation)
  const toggleListening = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Speech-to-text dictation is not supported in this browser.");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInput(prev => (prev ? `${prev} ${transcript}` : transcript));
        }
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
      setIsListening(false);
    }
  };

  const isGuestMode = () => {
    const auth = getAuthService();
    return Boolean(auth?.currentUser?.isAnonymous || userProfile?.email === 'guest@xejesus.app');
  };

  const triggerSaveToast = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => {
      setSaveToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const fetchSessions = async () => {
    const isGuest = isGuestMode();
    try {
      const fetchedSessions = await fetchAllUserChatSessions(isGuest);
      setSessions(fetchedSessions);
    } catch (error) {
      if (isGuest) {
        setSessions(GUEST_SAVED_SESSIONS);
      } else {
        console.error("Failed to fetch chat sessions", error);
      }
    }
  };

  const openSaveOverlay = () => {
    setSessionName(currentSessionName || '');
    setShowSaveNaming(true);
  };

  const saveCurrentSession = async (saveAsNew = false) => {
    if (messages.length <= 1) return;
    const isGuest = isGuestMode();

    setIsSaving(true);
    try {
      const targetId = saveAsNew ? null : currentSessionId;
      const resolvedTitle =
        sessionName.trim() ||
        (!saveAsNew && currentSessionName ? currentSessionName : '') ||
        `Study ${new Date().toLocaleDateString()}`;

      const res = await saveChatSession({
        sessionId: targetId,
        name: resolvedTitle,
        messages,
        isGuest,
      });

      if (res.ok) {
        setCurrentSessionId(res.sessionId);
        setCurrentSessionName(res.name);
        setShowSaveNaming(false);
        setSessionName(res.name);
        await fetchSessions();
        triggerSaveToast(targetId ? `Updated "${res.name}"` : `Saved "${res.name}"`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const commitRenameSession = async (sessionId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    setIsRenaming(true);
    try {
      const res = await renameChatSession(sessionId, trimmed, isGuestMode());
      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, name: res.name, updatedAt: new Date().toISOString() } : s))
        );
        if (currentSessionId === sessionId) {
          setCurrentSessionName(res.name);
        }
        setRenamingSessionId(null);
        setRenameDraft('');
      }
    } finally {
      setIsRenaming(false);
    }
  };

  const loadSession = (session: ChatSession) => {
    setMessages(session.messages.map(m => ({ role: m.role, text: m.text })));
    setCurrentSessionId(session.id || null);
    setCurrentSessionName(session.name || '');
    setSessionName(session.name || '');
    setShowSaveNaming(false);
    setView('chat');
  };

  const deleteSession = async (sessionId: string) => {
    const ok = await deleteChatSession(sessionId, isGuestMode());
    if (ok) {
      setConfirmDeleteId(null);
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        setCurrentSessionName('');
        setSessionName('');
        setMessages([
          { role: 'model', text: "Greetings, pilgrim. I am here to help you reflect on your recent seekings and see how they apply to your life today. How can I assist your study?" }
        ]);
      }
      fetchSessions();
    }
  };

  const startNewChat = () => {
    setCurrentSessionId(null);
    setCurrentSessionName('');
    setSessionName('');
    setShowSaveNaming(false);
    setMessages([
      { role: 'model', text: "Greetings, pilgrim. I am here to help you reflect on your recent seekings and see how they apply to your life today. How can I assist your study?" }
    ]);
    setView('chat');
  };

  const fetchRecentInquiries = async () => {
    const auth = getAuthService();
    const db = getDbService();
    if (!auth || !auth.currentUser || !db) return;

    try {
      const q = query(
        collection(db, 'inquiries'),
        where('userId', '==', auth.currentUser.uid)
      );
      const snap = await getDocs(q);
      const inqs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Inquiry));
      
      // Client-side sort & limit to avoid requiring composite indexes
      inqs.sort((a, b) => {
        const getMs = (val: any) => {
          if (!val) return 0;
          if (typeof val.toMillis === 'function') return val.toMillis();
          if (val.seconds) return val.seconds * 1000;
          if (val instanceof Date) return val.getTime();
          return new Date(val).getTime() || 0;
        };
        return getMs(b.createdAt) - getMs(a.createdAt);
      });
      
      setRecentInquiries(inqs.slice(0, 5));
    } catch (error) {
      console.error("Failed to fetch recent inquiries for chatbot context", error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      // Exclude leading static assistant greeting before the first user turn
      const firstUserIdx = messages.findIndex(m => m.role === 'user');
      const conversationHistory = firstUserIdx >= 0 ? messages.slice(firstUserIdx) : [];

      const response = await chatWithSanctuary(
        userMessage,
        conversationHistory,
        recentInquiries
      );
      setMessages(prev => [...prev, { role: 'model', text: response || "I'm sorry, I couldn't find an answer. Let's try reflecting on a different verse." }]);
    } catch (error: any) {
      console.error("Chatbot error:", error);
      const errDetail = error?.message ? ` (${String(error.message).slice(0, 140)})` : '';
      setMessages(prev => [...prev, { role: 'model', text: `Forgive me, the connection to the Sanctuary Scholar was interrupted${errDetail}. Please try asking again.` }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-24 md:bottom-6 right-6 z-[100] flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="mb-4 w-[calc(100vw-3rem)] md:w-[400px] h-[500px] max-h-[70vh] bg-ui-card border border-ui-border rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 bg-accent flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-bg-primary/20 flex items-center justify-center text-bg-primary">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-bg-primary font-serif font-bold italic">Sanctuary Scholar</h3>
                  <div className="flex items-center gap-1 min-w-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse shrink-0"></div>
                    <span className="text-[10px] text-bg-primary/80 uppercase font-black tracking-wider truncate max-w-[180px]">
                      {currentSessionName ? `Session: ${currentSessionName}` : 'Premium Service'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {view === 'chat' ? (
                  <button 
                    onClick={() => setView('sessions')}
                    className="p-2 text-bg-primary/60 hover:text-bg-primary hover:bg-bg-primary/10 rounded-xl transition-all"
                    title="Saved Sessions"
                  >
                    <History className="w-5 h-5" />
                  </button>
                ) : (
                  <button 
                    onClick={() => setView('chat')}
                    className="p-2 text-bg-primary/60 hover:text-bg-primary hover:bg-bg-primary/10 rounded-xl transition-all"
                    title="Back to Chat"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )}
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-bg-primary/60 hover:text-bg-primary hover:bg-bg-primary/10 rounded-xl transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden relative">
              {view === 'chat' ? (
                <>
                  {/* Messages */}
                  <div 
                    ref={scrollRef}
                    className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-ui-border"
                  >
                    {messages.map((m, i) => (
                      <div 
                        key={i} 
                        className={cn(
                          "flex gap-3 max-w-[85%]",
                          m.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center",
                          m.role === 'user' ? "bg-accent/10 text-accent" : "bg-ui-sidebar text-text-secondary"
                        )}>
                          {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                        </div>
                        <div className={cn(
                          "p-3 rounded-2xl text-sm leading-relaxed relative group/msg pr-8",
                          m.role === 'user' 
                            ? "bg-accent text-bg-primary rounded-tr-none" 
                            : "bg-ui-sidebar border border-ui-border text-text-primary rounded-tl-none font-serif italic"
                        )}>
                          {m.text}
                          <button
                            type="button"
                            onClick={() => speakText(m.text)}
                            className={cn(
                              "absolute top-2 right-2 p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity",
                              m.role === 'user' ? "text-bg-primary hover:bg-black/10" : "text-text-secondary hover:bg-ui-border"
                            )}
                            title={speakingMessageText === m.text ? "Stop Reading" : "Read Audibly"}
                          >
                            {speakingMessageText === m.text ? (
                              <VolumeX className="w-3.5 h-3.5 animate-pulse text-red-400" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                    {isLoading && (
                      <div className="flex gap-3 max-w-[85%] mr-auto">
                        <div className="w-8 h-8 rounded-full bg-ui-sidebar text-text-secondary flex items-center justify-center">
                          <Bot className="w-4 h-4" />
                        </div>
                        <div className="bg-ui-sidebar border border-ui-border p-3 rounded-2xl rounded-tl-none">
                          <Loader2 className="w-4 h-4 animate-spin text-accent" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Save Naming Overlay */}
                  <AnimatePresence>
                    {showSaveNaming && (
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className="absolute bottom-0 left-0 right-0 p-4 bg-ui-sidebar border-t border-ui-border z-10 shadow-lg"
                      >
                        <div className="flex flex-col gap-3">
                          <p className="text-xs font-bold text-text-secondary uppercase tracking-wider">
                            {currentSessionId ? 'Update & Rename Saved Session' : 'Save Chat Session'}
                          </p>
                          <input 
                            type="text"
                            value={sessionName}
                            onChange={(e) => setSessionName(e.target.value)}
                            maxLength={200}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveCurrentSession(false);
                              } else if (e.key === 'Escape') {
                                setShowSaveNaming(false);
                              }
                            }}
                            placeholder="Study Session Name..."
                            className="bg-ui-card border border-ui-border p-2 rounded-xl text-sm focus:outline-none focus:border-accent"
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <button 
                              type="button"
                              onClick={() => saveCurrentSession(false)}
                              disabled={isSaving}
                              className="flex-1 bg-accent text-bg-primary py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                              {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                              {currentSessionId ? 'Save to Session' : 'Save Session'}
                            </button>
                            {currentSessionId && (
                              <button
                                type="button"
                                onClick={() => saveCurrentSession(true)}
                                disabled={isSaving}
                                className="px-3 bg-ui-card border border-ui-border text-text-primary py-2 rounded-xl text-xs font-bold hover:border-accent disabled:opacity-50 cursor-pointer"
                                title="Save a separate copy as a new session"
                              >
                                As New
                              </button>
                            )}
                            <button 
                              type="button"
                              onClick={() => setShowSaveNaming(false)}
                              className="px-3 bg-ui-card border border-ui-border text-text-secondary py-2 rounded-xl text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Input and Save Action */}
                  <div className="p-4 border-t border-ui-border bg-ui-sidebar/50">
                    {saveToast && (
                      <div className="mb-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{saveToast}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <button 
                        type="button"
                        onClick={openSaveOverlay}
                        disabled={messages.length <= 1 || showSaveNaming}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent/10 text-accent text-[10px] font-bold uppercase tracking-wider hover:bg-accent/20 transition-all disabled:opacity-30 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        {currentSessionId ? 'Save to Session' : 'Save Transcript'}
                      </button>
                      <button 
                        type="button"
                        onClick={startNewChat}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-ui-card border border-ui-border text-text-secondary text-[10px] font-bold uppercase tracking-wider hover:bg-ui-border transition-all cursor-pointer"
                      >
                        <PlusCircle className="w-3 h-3" />
                        New Chat
                      </button>
                    </div>
                    <form 
                      onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                      className="relative flex items-center"
                    >
                      <input 
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={isListening ? "Listening to your voice..." : "Ask the Sanctuary Scholar..."}
                        className={cn(
                          "w-full bg-ui-card border border-ui-border rounded-2xl py-3 pl-4 pr-20 text-sm focus:outline-none focus:border-accent transition-all font-serif",
                          isListening && "border-accent ring-2 ring-accent/30 animate-pulse placeholder:text-accent font-sans"
                        )}
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        <button 
                          type="button"
                          onClick={toggleListening}
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center transition-all",
                            isListening ? "bg-red-500 text-white animate-bounce" : "bg-ui-sidebar border border-ui-border text-text-secondary hover:text-accent"
                          )}
                          title={isListening ? "Stop Listening" : "Dictate with Speech-to-Text"}
                        >
                          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>
                        <button 
                          type="submit"
                          disabled={!input.trim() || isLoading}
                          className="w-8 h-8 rounded-xl bg-accent text-bg-primary flex items-center justify-center hover:opacity-90 disabled:opacity-30 transition-all"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              ) : (
                /* Sessions List */
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-text-secondary uppercase tracking-wider">Your Saved Seekings</h4>
                    <button 
                      onClick={startNewChat}
                      className="text-[10px] font-bold text-accent uppercase flex items-center gap-1"
                    >
                      <PlusCircle className="w-3 h-3" /> New Chat
                    </button>
                  </div>

                  {/* Active Audio Player Control for Saved Sessions */}
                  {speakingSessionId && (
                    <div className="p-3.5 bg-ui-card border-2 border-accent/40 rounded-2xl shadow-md mb-3 text-xs relative z-30">
                      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0 pr-1">
                          <Volume2 className="w-4 h-4 text-accent animate-pulse flex-shrink-0" />
                          <span className="font-serif italic text-text-primary truncate">
                            Reading: <strong className="font-bold">{sessions.find(s => s.id === speakingSessionId)?.name || 'Saved Session'}</strong>
                          </span>
                        </div>

                        {/* Scholar Voice Dropdown */}
                        <ScholarVoiceDropdown
                          userProfile={currentProfile}
                          onVoiceChange={handleVoiceChange}
                          variant="toolbar"
                          labelPrefix="Voice"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-1 mb-2">
                        {/* 10s Rewind */}
                        <button
                          type="button"
                          onClick={() => rewindScholarSpeech(10)}
                          className="p-1.5 bg-ui-sidebar hover:bg-accent/20 text-accent rounded-lg font-bold text-[10px] uppercase flex items-center gap-0.5 transition-all cursor-pointer"
                          title="Rewind 10 seconds"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>10s</span>
                        </button>

                        {/* Play / Pause */}
                        <button 
                          type="button"
                          onClick={() => {
                            if (isPaused) {
                              resumeScholarSpeech();
                              setIsPaused(false);
                            } else {
                              pauseScholarSpeech();
                              setIsPaused(true);
                            }
                          }}
                          className="px-2 py-1 bg-accent text-bg-primary rounded-lg font-bold text-[10px] uppercase flex items-center gap-1 hover:opacity-90 active:scale-95 transition-opacity cursor-pointer"
                        >
                          {isPaused ? <Play className="w-3 h-3 fill-current" /> : <Pause className="w-3 h-3 fill-current" />}
                          <span>{isPaused ? 'Resume' : 'Pause'}</span>
                        </button>

                        {/* 10s Fast-Forward */}
                        <button
                          type="button"
                          onClick={() => fastForwardScholarSpeech(10)}
                          className="p-1.5 bg-ui-sidebar hover:bg-accent/20 text-accent rounded-lg font-bold text-[10px] uppercase flex items-center gap-0.5 transition-all cursor-pointer"
                          title="Fast-forward 10 seconds"
                        >
                          <span>10s</span>
                          <RotateCw className="w-3 h-3" />
                        </button>

                        {/* Stop */}
                        <button 
                          type="button"
                          onClick={stopSpeech}
                          className="p-1.5 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500/20 transition-colors cursor-pointer"
                          title="Stop Reading"
                        >
                          <Square className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Scrubber & Time */}
                      <div className="flex items-center gap-2 pt-2 border-t border-ui-border/50">
                        <span className="text-[10px] font-mono text-text-secondary w-8 text-right">
                          {formatAudioTime(speechState.currentTime)}
                        </span>
                        <div 
                          className="flex-1 h-1.5 bg-ui-sidebar rounded-full overflow-hidden cursor-pointer relative"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const clickX = e.clientX - rect.left;
                            const ratio = Math.max(0, Math.min(1, clickX / rect.width));
                            const targetTime = ratio * (speechState.duration || 1);
                            seekScholarSpeech(targetTime);
                          }}
                          title="Click to seek"
                        >
                          <div 
                            className="h-full bg-accent transition-[width] duration-150 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, speechState.percent))}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-text-secondary w-8">
                          {formatAudioTime(speechState.duration)}
                        </span>
                      </div>
                    </div>
                  )}
                  
                  {sessions.length === 0 ? (
                    <div className="text-center py-12 opacity-50 space-y-2">
                      <History className="w-12 h-12 mx-auto mb-2" />
                      <p className="text-sm font-serif italic text-text-primary">No saved sessions yet, pilgrim.</p>
                      <p className="text-[10px] font-bold uppercase">Begin a study to save it.</p>
                    </div>
                  ) : (
                    sessions.map((session) => (
                      <div 
                        key={session.id}
                        className={cn(
                          "group p-3 rounded-2xl border border-ui-border bg-ui-card hover:border-accent transition-all cursor-pointer flex flex-col gap-2",
                          currentSessionId === session.id && "border-accent ring-1 ring-accent/20",
                          speakingSessionId === session.id && "border-accent bg-accent/5 ring-1 ring-accent/30"
                        )}
                        onClick={() => {
                          if (renamingSessionId !== session.id) {
                            loadSession(session);
                          }
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0 pr-1">
                            {renamingSessionId === session.id ? (
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  maxLength={200}
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitRenameSession(session.id!);
                                    } else if (e.key === 'Escape') {
                                      setRenamingSessionId(null);
                                      setRenameDraft('');
                                    }
                                  }}
                                  className="flex-1 min-w-0 bg-bg-primary border border-accent rounded-lg px-2 py-1 text-xs font-serif font-bold text-text-primary focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={isRenaming || !renameDraft.trim()}
                                  onClick={() => commitRenameSession(session.id!)}
                                  className="p-1 rounded-lg bg-accent text-bg-primary hover:opacity-90 disabled:opacity-40 cursor-pointer"
                                  title="Save Title"
                                >
                                  {isRenaming ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingSessionId(null);
                                    setRenameDraft('');
                                  }}
                                  className="p-1 rounded-lg bg-ui-sidebar text-text-secondary hover:text-text-primary cursor-pointer"
                                  title="Cancel"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <h5 className="text-sm font-serif font-bold text-text-primary truncate">{session.name}</h5>
                            )}
                            <p className="text-[10px] text-text-secondary">
                              {session.messages.length} messages • {(() => {
                                try {
                                  const parseTime = (val: any) => {
                                    if (!val) return null;
                                    if (typeof val.toDate === 'function') return val.toDate();
                                    if (val.seconds !== undefined) return new Date(val.seconds * 1000);
                                    const d = new Date(val);
                                    return isNaN(d.getTime()) ? null : d;
                                  };
                                  const d = parseTime(session.updatedAt) || parseTime(session.createdAt) || new Date();
                                  return d.toLocaleDateString();
                                } catch (err) {
                                  return new Date().toLocaleDateString();
                                }
                              })()}
                            </p>
                          </div>
                          
                          {renamingSessionId !== session.id && (
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {/* Rename Session Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingSessionId(session.id || null);
                                  setRenameDraft(session.name);
                                  setConfirmDeleteId(null);
                                }}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-text-secondary/60 hover:bg-accent/10 hover:text-accent transition-all cursor-pointer"
                                title="Rename Session"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Read Audibly Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speakSession(session);
                                }}
                                className={cn(
                                  "px-2 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer",
                                  speakingSessionId === session.id
                                    ? "bg-accent text-bg-primary shadow-sm"
                                    : "bg-accent/10 text-accent hover:bg-accent/20"
                                )}
                                title={speakingSessionId === session.id ? (isPaused ? "Resume Reading" : "Pause / Stop Reading") : "Read Session Audibly"}
                              >
                                {speakingSessionId === session.id ? (
                                  <>
                                    <VolumeX className="w-3.5 h-3.5 animate-pulse" />
                                    <span className="text-[10px] uppercase tracking-wider">{isPaused ? 'Paused' : 'Stop'}</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5" />
                                    <span className="text-[10px] uppercase tracking-wider">Listen</span>
                                  </>
                                )}
                              </button>

                              {/* Export PDF Button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportLiteraryWork(session);
                                }}
                                className="px-2 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 bg-text-primary text-bg-primary hover:opacity-90 transition-all cursor-pointer"
                                title="Export Session as Professional Literary Work (PDF) - Requires Premium Access"
                              >
                                <FileText className="w-3.5 h-3.5 text-accent" />
                                <span className="text-[10px] uppercase tracking-wider">PDF</span>
                                <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 drop-shadow-[0_0_3px_rgba(251,191,36,0.8)] shrink-0" />
                              </button>

                              {/* Delete Session Button */}
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(confirmDeleteId === session.id ? null : (session.id || null));
                                }}
                                className="w-7 h-7 rounded-lg flex items-center justify-center text-red-500/50 hover:bg-red-500/10 hover:text-red-500 transition-all cursor-pointer"
                                title="Delete Session"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {confirmDeleteId === session.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-1.5 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="text-red-600 dark:text-red-300 font-medium">Remove session?</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  if (speakingSessionId === session.id) stopSpeech();
                                  deleteSession(session.id!);
                                }}
                                className="px-2 py-0.5 rounded-md bg-red-500 text-white font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded-md bg-ui-card border border-ui-border text-text-secondary font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Literary Work PDF Preview Modal */}
      <AnimatePresence>
        {selectedSessionForExport && (
          <div className="fixed inset-0 z-[200] bg-text-primary/60 backdrop-blur-md flex items-center justify-center p-4 md:p-8 overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-bg-primary w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] border border-ui-border shadow-2xl flex flex-col overflow-hidden relative"
            >
              {/* Modal Top Toolbar */}
              <div className="p-6 bg-ui-card border-b border-ui-border flex items-center justify-between sticky top-0 z-20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-accent text-bg-primary flex items-center justify-center font-bold">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-text-primary text-lg">Professional Literary Work</h3>
                    <p className="text-xs text-text-secondary font-sans uppercase tracking-wider">
                      {selectedSessionForExport.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {literaryWork && (
                    <>
                      <button 
                        onClick={downloadPdf}
                        disabled={isGeneratingPdf}
                        className="px-4 py-2.5 bg-accent text-bg-primary rounded-xl text-xs font-bold font-sans uppercase tracking-widest flex items-center gap-2 hover:opacity-90 transition-all shadow-md disabled:opacity-50"
                      >
                        {isGeneratingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        Save PDF
                      </button>
                      <button 
                        onClick={() => window.print()}
                        className="px-4 py-2.5 bg-ui-sidebar border border-ui-border text-text-primary rounded-xl text-xs font-bold font-sans uppercase tracking-widest flex items-center gap-2 hover:bg-ui-border transition-all"
                      >
                        <Printer className="w-4 h-4" />
                        Print
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => {
                      setSelectedSessionForExport(null);
                      setLiteraryWork(null);
                    }}
                    className="p-2 text-text-secondary hover:text-text-primary rounded-xl hover:bg-ui-sidebar transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              {/* Modal Content Body */}
              <div className="flex-1 overflow-y-auto p-6 md:p-12 space-y-8 bg-ui-sidebar/20">
                {isSynthesizing ? (
                  <div className="py-24 text-center space-y-4">
                    <Loader2 className="w-12 h-12 text-accent animate-spin mx-auto" />
                    <h4 className="text-xl font-serif italic text-text-primary font-bold">Synthesizing Literary Work & Historical Archives...</h4>
                    <p className="text-xs font-sans text-text-secondary uppercase tracking-widest max-w-md mx-auto">
                      Compiling biblical family trees, scholarly literature examples, imagery, and curated educational video archives.
                    </p>
                  </div>
                ) : literaryWork ? (
                  <div 
                    ref={pdfRef}
                    className="bg-white p-8 md:p-14 rounded-[2rem] shadow-xl border border-ui-border text-[#0f172a] font-serif space-y-10 relative overflow-hidden"
                  >
                    {/* Header Seal */}
                    <header className="pb-8 border-b-2 border-accent/20 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-3 text-[#3b82f6]">
                          <div className="w-7 h-7 rounded-lg bg-[#3b82f6] text-white font-bold flex items-center justify-center text-xs">XJ</div>
                          <span className="font-sans font-black uppercase tracking-[0.3em] text-[11px]">XeJesUs Sanctuary Publication</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-black italic tracking-tight text-[#0f172a] leading-tight mb-2">
                          {literaryWork.themeTitle}
                        </h1>
                        <p className="text-xs font-sans font-bold text-[#1e293b] uppercase tracking-[0.2em]">
                          {literaryWork.subtitle}
                        </p>
                      </div>

                      <div className="text-left md:text-right text-xs font-sans text-[#1e293b] font-medium">
                        <span className="font-bold text-[#3b82f6] uppercase tracking-wider block">Archive Document</span>
                        <span>{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      </div>
                    </header>

                    {/* Executive Summary */}
                    <section className="bg-[#f8fafc] p-6 rounded-2xl border border-[#e2e8f0]">
                      <h2 className="text-xs font-sans font-bold uppercase tracking-[0.3em] text-[#3b82f6] mb-3 flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        Executive Summary
                      </h2>
                      <p className="text-sm leading-relaxed text-[#0f172a] font-medium italic">
                        {literaryWork.executiveSummary}
                      </p>
                    </section>

                    {/* Thematic Analysis */}
                    <section>
                      <h2 className="text-xs font-sans font-bold uppercase tracking-[0.3em] text-[#3b82f6] mb-4 flex items-center gap-2">
                        <BookOpen className="w-4 h-4" />
                        Thematic Exegesis & Theological Synthesis
                      </h2>
                      <div className="text-sm leading-relaxed text-[#0f172a] font-medium space-y-3 font-serif">
                        {literaryWork.thematicAnalysis}
                      </div>
                    </section>



                    {/* SECTION B: Family Tree */}
                    {literaryWork.familyTree && literaryWork.familyTree.length > 0 && (
                      <section className="space-y-4">
                        <h2 className="text-xs font-sans font-bold uppercase tracking-[0.3em] text-[#3b82f6] flex items-center gap-2">
                          <GitBranch className="w-4 h-4" />
                          b. Biblical Family Tree & Genealogical Lineage
                        </h2>
                        <div className="bg-[#f8fafc] p-6 rounded-2xl border border-[#e2e8f0] space-y-4">
                          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#3b82f6]/30">
                            {literaryWork.familyTree.map((node, idx) => (
                              <div key={idx} className="relative">
                                <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-[#3b82f6] ring-4 ring-[#f8fafc]" />
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-[#0f172a]">{node.person}</span>
                                    <span className="text-[10px] font-sans font-bold uppercase px-2 py-0.5 bg-[#3b82f6]/10 text-[#3b82f6] rounded-md">
                                      {node.biblicalTitle}
                                    </span>
                                  </div>
                                  <span className="text-[10px] font-sans text-[#1e293b] uppercase tracking-wider font-semibold">
                                    {node.generation} {node.keyScripture && `• ${node.keyScripture}`}
                                  </span>
                                </div>
                                <p className="text-xs text-[#1e293b] font-medium italic leading-relaxed">{node.significance}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}

                    {/* SECTION C: Examples of Literary Work Researched by Scholars */}
                    {literaryWork.scholarlyWorks && literaryWork.scholarlyWorks.length > 0 && (
                      <section className="space-y-4">
                        <h2 className="text-xs font-sans font-bold uppercase tracking-[0.3em] text-[#3b82f6] flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          c. Scholarly Researched Literary Works & Treatises
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {literaryWork.scholarlyWorks.map((work, idx) => (
                            <div key={idx} className="bg-[#f8fafc] p-4 rounded-2xl border border-[#e2e8f0] flex flex-col justify-between">
                              <div>
                                <span className="text-[10px] font-sans font-bold uppercase text-[#3b82f6] tracking-wider block mb-1">
                                  {work.era}
                                </span>
                                <h3 className="font-bold text-sm text-[#0f172a] mb-0.5">{work.title}</h3>
                                <p className="text-xs text-[#1e293b] italic font-semibold mb-2">By {work.author}</p>
                                <p className="text-xs text-[#0f172a] font-medium leading-relaxed mb-3">{work.summary}</p>
                              </div>
                              <div className="pt-2 border-t border-[#e2e8f0] text-[11px] text-[#1e293b] font-medium italic">
                                <strong>Relevance:</strong> {work.relevance}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* SECTION D: YouTube Videos Related to Chat Theme */}
                    {literaryWork.youtubeVideos && literaryWork.youtubeVideos.length > 0 && (
                      <section className="space-y-4">
                        <h2 className="text-xs font-sans font-bold uppercase tracking-[0.3em] text-[#3b82f6] flex items-center gap-2">
                          <Youtube className="w-4 h-4 text-red-600" />
                          d. Recommended Educational & Scholarly Media (YouTube)
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {literaryWork.youtubeVideos.map((video, idx) => (
                            <a
                              key={idx}
                              href={video.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(video.searchQuery || video.title)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-[#f8fafc] p-4 rounded-2xl border border-[#e2e8f0] hover:border-[#3b82f6] transition-all group block"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-sans font-bold uppercase text-red-600 flex items-center gap-1">
                                  <Youtube className="w-3.5 h-3.5" />
                                  {video.channel}
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 text-[#94a3b8] group-hover:text-[#3b82f6] transition-colors" />
                              </div>
                              <h3 className="font-bold text-xs text-[#0f172a] mb-1 group-hover:text-[#3b82f6] transition-colors line-clamp-2">
                                {video.title}
                              </h3>
                              <p className="text-xs text-[#1e293b] leading-relaxed italic line-clamp-3">
                                {video.description}
                              </p>
                            </a>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Conversation Transcript Section - BibleGateway Literary Study Style */}
                    <section className="space-y-6 pt-8 border-t-2 border-[#0f172a]/10">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b-2 border-[#0f172a] pb-3 gap-2">
                        <div>
                          <span className="text-[10px] font-sans font-black uppercase tracking-[0.3em] text-[#3b82f6] block mb-1">
                            BIBLICAL EXEGESIS ARCHIVE
                          </span>
                          <h2 className="text-xl md:text-2xl font-serif font-black tracking-tight text-[#0f172a]">
                            Annotated Dialogue & Commentary
                          </h2>
                        </div>
                        <span className="text-[10px] font-sans font-semibold uppercase tracking-widest text-[#1e293b] bg-[#f1f5f9] px-3 py-1 rounded-full w-fit">
                          Transcript • {selectedSessionForExport.messages.length} Exchanges
                        </span>
                      </div>

                      <p className="text-xs font-serif italic text-[#1e293b] font-medium leading-relaxed border-l-2 border-[#3b82f6] pl-3 py-0.5">
                        A formal scholarly transcript documenting the pilgrimage inquiry and exegetical study between the Pilgrim and the Sanctuary Scholar in the tradition of classical commentary archives.
                      </p>

                      <div className="space-y-8 font-serif text-sm leading-relaxed text-[#1e293b]">
                        {selectedSessionForExport.messages.map((m, idx) => {
                          const isUser = m.role === 'user';
                          const paragraphs = m.text.split(/\n+/).filter(p => p.trim().length > 0);

                          return (
                            <article 
                              key={idx} 
                              className={`relative pb-8 border-b border-[#e2e8f0] last:border-b-0 last:pb-0 ${
                                isUser 
                                  ? 'pl-5 border-l-3 border-[#3b82f6] my-6 bg-[#f8fafc] p-5 rounded-r-xl shadow-xs' 
                                  : 'pt-2 pl-2'
                              }`}
                            >
                              {/* Speaker Header Tag with explicit bullet gap */}
                              <div className="flex items-center gap-3 mb-4">
                                <span className={`text-[10px] font-sans font-black uppercase tracking-[0.2em] px-2.5 py-1 rounded shadow-xs ${
                                  isUser 
                                    ? 'bg-[#3b82f6] text-white' 
                                    : 'bg-[#0f172a] text-white'
                                }`}>
                                  {isUser ? 'PILGRIM' : 'SANCTUARY SCHOLAR'}
                                </span>
                                <span className="text-xs font-serif italic text-[#1e293b] font-medium tracking-wide">
                                  {isUser ? '• Pilgrim Inquiry' : '• Exegetical Response'}
                                </span>
                              </div>

                              {/* Editorial Content with BibleGateway Double-Line Spacing (leading-[2.2]) */}
                              <div className={`text-[15px] ${
                                isUser 
                                  ? 'font-serif font-semibold text-[#0f172a] italic leading-[2.1]' 
                                  : 'font-serif text-[#1e293b] leading-[2.25] tracking-wide space-y-5'
                              }`}>
                                {paragraphs.map((para, pIdx) => {
                                  const isFirstParagraph = !isUser && pIdx === 0 && para.length > 30;

                                  if (isFirstParagraph) {
                                    return (
                                      <p key={pIdx} className="leading-[2.25] mb-4 text-justify">
                                        <span className="float-left text-4xl font-black font-serif leading-none pr-2 pt-1 text-[#3b82f6]">
                                          {para.charAt(0)}
                                        </span>
                                        {para.slice(1)}
                                      </p>
                                    );
                                  }

                                  return (
                                    <p key={pIdx} className="leading-[2.25] mb-4 text-justify">
                                      {para}
                                    </p>
                                  );
                                })}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>

                    {/* Footer Seal */}
                    <footer className="pt-8 border-t border-[#e2e8f0] flex justify-between items-center text-[10px] text-[#94a3b8] uppercase font-sans tracking-widest">
                      <span>Official Literary Publication • XeJesUs Sanctuary</span>
                      <span>Verified Exegesis</span>
                    </footer>
                  </div>
                ) : null}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upgrade to Premium Modal */}
      <PremiumOverlay 
        isOpen={showPremiumModal}
        onClose={() => setShowPremiumModal(false)}
        featureName="Professional Literary Work PDF Exporter"
      />


      <div className="flex flex-col md:flex-row items-center gap-4">
        {!isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ 
              y: [-4, 4, -4],
              scale: [1, 1.05, 1],
              opacity: [0, 1, 1, 0]
            }}
            transition={{ 
              opacity: { repeat: Infinity, duration: 6, times: [0, 0.1, 0.9, 1] },
              y: { repeat: Infinity, duration: 3, ease: "easeInOut" },
              scale: { repeat: Infinity, duration: 2.5, ease: "easeInOut" }
            }}
            className="bg-accent text-bg-primary px-4 py-2 rounded-2xl rounded-br-sm font-serif font-bold italic text-sm shadow-xl border border-white/10 order-first md:order-none"
          >
            Chat With Us
          </motion.div>
        )}
        
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all relative overflow-hidden group",
            isOpen ? "bg-ui-card text-text-primary rotate-90" : "bg-text-primary text-bg-primary"
          )}
        >
          {isOpen ? <X className="w-8 h-8" /> : (
            <>
              <MessageSquare className="w-8 h-8" />
              <div className="absolute inset-0 bg-accent/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <div className="absolute top-0 right-0 p-1">
                <Sparkles className="w-4 h-4 text-accent animate-pulse" />
              </div>
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}
