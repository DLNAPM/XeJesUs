import { useState, useEffect, useRef } from 'react';
import { getAuthService, getDbService, collection, query, where, getDocs, handleFirestoreError, OperationType } from '../lib/firebase';
import { ChatSession, UserProfile, LiteraryWorkExport, Inquiry } from '../types';
import { chatWithSanctuary, generateLiteraryWorkExport, getThematicImagesForTopic } from '../services/geminiService';
import {
  CHAT_SESSIONS_UPDATED_EVENT,
  fetchAllUserChatSessions,
  renameChatSession,
  saveChatSession,
  deleteChatSession,
  ChatMessageItem,
} from '../services/chatSessionService';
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
import { 
  History, 
  FileText, 
  Download, 
  Printer, 
  Trash2, 
  Volume2, 
  VolumeX, 
  MessageSquare, 
  Sparkles, 
  Search, 
  Loader2, 
  Calendar, 
  BookOpen, 
  ExternalLink, 
  Youtube, 
  GitBranch, 
  Image as ImageIcon, 
  X,
  Play,
  Pause,
  Square,
  Crown,
  RotateCcw,
  RotateCw,
  Star,
  Settings as SettingsIcon,
  Edit3,
  Check,
  Send,
  Save,
  Bot,
  User,
  Mic,
  MicOff,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import PremiumOverlay from './PremiumOverlay';
import { exportElementToPdf } from '../utils/pdfExporter';
import ScholarVoiceDropdown from './ScholarVoiceDropdown';
import { GUEST_SAVED_SESSIONS } from '../data/guestData';

interface SavedChatSessionsProps {
  userProfile: UserProfile | null;
  onSelectSession?: (session: ChatSession) => void;
  onUpdateProfile?: (updatedProfile: UserProfile) => void;
  onOpenSettings?: () => void;
  isGuest?: boolean;
}

export default function SavedChatSessions({ userProfile, onSelectSession, onUpdateProfile, onOpenSettings, isGuest: propIsGuest }: SavedChatSessionsProps) {
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(userProfile);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const isGuest = propIsGuest ?? Boolean(getAuthService()?.currentUser?.isAnonymous || userProfile?.email === 'guest@xejesus.app');

  useEffect(() => {
    setCurrentProfile(userProfile);
  }, [userProfile]);
  
  // Audio Speech States
  const [speakingSessionId, setSpeakingSessionId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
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

  // Literary Work Export States
  const [selectedSessionForExport, setSelectedSessionForExport] = useState<ChatSession | null>(null);
  const [literaryWork, setLiteraryWork] = useState<LiteraryWorkExport | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Inline Rename & Delete Confirmation States
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Extend Chat Workspace Modal States
  const [extendingSession, setExtendingSession] = useState<ChatSession | null>(null);
  const [extendTitle, setExtendTitle] = useState('');
  const [isEditingModalTitle, setIsEditingModalTitle] = useState(false);
  const [extendMessages, setExtendMessages] = useState<ChatMessageItem[]>([]);
  const [extendInput, setExtendInput] = useState('');
  const [isSendingExtend, setIsSendingExtend] = useState(false);
  const [isSavingExtend, setIsSavingExtend] = useState(false);
  const [hasUnsavedExtendChanges, setHasUnsavedExtendChanges] = useState(false);
  const [showUnsavedCloseGuard, setShowUnsavedCloseGuard] = useState(false);
  const [extendFeedback, setExtendFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isListeningExtend, setIsListeningExtend] = useState(false);
  const [speakingModalMessageText, setSpeakingModalMessageText] = useState<string | null>(null);
  const [recentInquiries, setRecentInquiries] = useState<Inquiry[]>([]);
  const extendScrollRef = useRef<HTMLDivElement>(null);

  // Premium Modal
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  const pdfRef = useRef<HTMLDivElement>(null);

  const isPremium = userProfile?.tier === 'premium' || userProfile?.role === 'admin';

  const showToast = (type: 'success' | 'error', message: string) => {
    setStatusBanner({ type, message });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    fetchSessions();
    fetchRecentInquiries();
  }, []);

  useEffect(() => {
    const handleSessionsUpdated = () => {
      fetchSessions();
    };
    window.addEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionsUpdated);
    return () => {
      window.removeEventListener(CHAT_SESSIONS_UPDATED_EVENT, handleSessionsUpdated);
    };
  }, [isGuest]);

  useEffect(() => {
    if (extendScrollRef.current && extendingSession) {
      extendScrollRef.current.scrollTop = extendScrollRef.current.scrollHeight;
    }
  }, [extendMessages, isSendingExtend, extendingSession]);

  useEffect(() => {
    const unsubscribe = subscribeScholarSpeechProgress((state) => {
      setSpeechState(state);
      setIsPaused(state.isPaused);
      if (!state.isPlaying && !state.isPaused) {
        // Only clear speakingSessionId if all chunks finished or explicitly stopped
        if (state.totalChunks > 0 && state.currentChunkIndex >= state.totalChunks) {
          setSpeakingSessionId(null);
          setSpeakingModalMessageText(null);
        } else if (state.currentTime === 0 && state.duration === 0) {
          setSpeakingSessionId(null);
          setSpeakingModalMessageText(null);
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

  const fetchRecentInquiries = async () => {
    const auth = getAuthService();
    const db = getDbService();
    if (!auth || !auth.currentUser || !db || isGuest) return;
    try {
      const q = query(collection(db, 'inquiries'), where('userId', '==', auth.currentUser.uid));
      const snap = await getDocs(q);
      const inqs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Inquiry));
      inqs.sort((a, b) => {
        const getMs = (val: any) => {
          if (!val) return 0;
          if (typeof val.toMillis === 'function') return val.toMillis();
          if (val.seconds) return val.seconds * 1000;
          return new Date(val).getTime() || 0;
        };
        return getMs(b.createdAt) - getMs(a.createdAt);
      });
      setRecentInquiries(inqs.slice(0, 5));
    } catch (err) {
      console.warn('Could not fetch recent inquiries for session context:', err);
    }
  };

  const fetchSessions = async () => {
    try {
      const fetched = await fetchAllUserChatSessions(isGuest);
      setSessions(fetched);
    } catch (err) {
      if (isGuest) {
        setSessions(GUEST_SAVED_SESSIONS);
      } else {
        handleFirestoreError(err, OperationType.GET, 'chat_sessions');
      }
    } finally {
      setLoading(false);
    }
  };

  const startRenameCard = (session: ChatSession) => {
    if (!session.id) return;
    setRenamingSessionId(session.id);
    setRenameDraft(session.name);
    setConfirmDeleteId(null);
  };

  const cancelRenameCard = () => {
    setRenamingSessionId(null);
    setRenameDraft('');
  };

  const commitRenameCard = async (sessionId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      showToast('error', 'Session title cannot be empty.');
      return;
    }
    setIsRenaming(true);
    try {
      const res = await renameChatSession(sessionId, trimmed, isGuest);
      if (res.ok) {
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, name: res.name, updatedAt: new Date().toISOString() } : s))
        );
        if (extendingSession?.id === sessionId) {
          setExtendingSession((prev) => (prev ? { ...prev, name: res.name } : prev));
          setExtendTitle(res.name);
        }
        setRenamingSessionId(null);
        setRenameDraft('');
        showToast('success', `Renamed session to "${res.name}".`);
      } else {
        showToast('error', res.error || 'Could not rename this session.');
      }
    } finally {
      setIsRenaming(false);
    }
  };

  const deleteSession = async (sessionId: string) => {
    const ok = await deleteChatSession(sessionId, isGuest);
    if (ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setConfirmDeleteId(null);
      if (extendingSession?.id === sessionId) {
        setExtendingSession(null);
      }
      showToast('success', 'Session removed from your sanctuary.');
    }
  };

  // Extend Chat Workspace Functions
  const openExtendChat = (session: ChatSession) => {
    stopSpeech();
    setExtendingSession(session);
    setExtendTitle(session.name);
    setIsEditingModalTitle(false);
    setExtendMessages(session.messages.map((m) => ({ role: m.role, text: m.text })));
    setExtendInput('');
    setHasUnsavedExtendChanges(false);
    setShowUnsavedCloseGuard(false);
    setExtendFeedback(null);
  };

  const handleCloseExtendModal = (force = false) => {
    if (!force && hasUnsavedExtendChanges) {
      setShowUnsavedCloseGuard(true);
      return;
    }
    stopScholarSpeech();
    setSpeakingModalMessageText(null);
    setExtendingSession(null);
    setShowUnsavedCloseGuard(false);
    setExtendFeedback(null);
  };

  const handleSendExtendMessage = async () => {
    if (!extendInput.trim() || isSendingExtend || !extendingSession) return;
    const userMessage = extendInput.trim();
    const updatedList: ChatMessageItem[] = [...extendMessages, { role: 'user', text: userMessage }];

    setExtendInput('');
    setExtendMessages(updatedList);
    setIsSendingExtend(true);
    setHasUnsavedExtendChanges(true);
    setExtendFeedback(null);

    try {
      let historyForApi = extendMessages.map((m) => ({ role: m.role, text: m.text }));
      if (historyForApi.length > 0 && historyForApi[0].role === 'model') {
        historyForApi = historyForApi.slice(1);
      }
      const reply = await chatWithSanctuary(userMessage, historyForApi, recentInquiries);
      setExtendMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setExtendMessages((prev) => [
        ...prev,
        { role: 'model', text: 'I encountered a disturbance while consulting the Sanctuary archives. Please try again shortly.' },
      ]);
    } finally {
      setIsSendingExtend(false);
    }
  };

  const handleSaveExtendedSession = async (closeAfter = false) => {
    if (!extendingSession || isSavingExtend) return;
    const cleanTitle = extendTitle.trim() || extendingSession.name;
    setIsSavingExtend(true);
    setExtendFeedback(null);

    try {
      const res = await saveChatSession({
        sessionId: extendingSession.id,
        name: cleanTitle,
        messages: extendMessages,
        isGuest,
      });

      if (res.ok) {
        const updatedSession: ChatSession = {
          ...extendingSession,
          id: res.sessionId,
          name: res.name,
          messages: res.messages,
          updatedAt: new Date().toISOString(),
        };
        setExtendingSession(updatedSession);
        setExtendTitle(res.name);
        setExtendMessages(res.messages);
        setHasUnsavedExtendChanges(false);
        setIsEditingModalTitle(false);
        setShowUnsavedCloseGuard(false);
        setSessions((prev) =>
          prev.map((s) => (s.id === res.sessionId ? updatedSession : s))
        );

        const savedNote = res.trimmed
          ? 'Saved to session (kept the 100 most recent exchanges).'
          : 'Extended chat and title saved to this session.';

        if (closeAfter) {
          handleCloseExtendModal(true);
          showToast('success', savedNote);
        } else {
          setExtendFeedback({ type: 'success', message: savedNote });
        }
      } else {
        setExtendFeedback({ type: 'error', message: res.error || 'Could not save session updates.' });
      }
    } finally {
      setIsSavingExtend(false);
    }
  };

  const toggleExtendVoiceDictation = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setExtendFeedback({ type: 'error', message: 'Voice dictation is not supported in this browser.' });
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      recognition.onstart = () => setIsListeningExtend(true);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setExtendInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
        setIsListeningExtend(false);
      };
      recognition.onerror = () => setIsListeningExtend(false);
      recognition.onend = () => setIsListeningExtend(false);
      recognition.start();
    } catch {
      setIsListeningExtend(false);
    }
  };

  const speakModalMessage = (text: string) => {
    if (speakingModalMessageText === text) {
      stopScholarSpeech();
      setSpeakingModalMessageText(null);
      return;
    }
    stopSpeech();
    setSpeakingModalMessageText(text);
    speakWithScholarVoice(text, {
      profile: currentProfile,
      onEnd: () => setSpeakingModalMessageText(null),
      onError: () => setSpeakingModalMessageText(null),
    });
  };

  // Text-To-Speech Functions
  const stopSpeech = () => {
    stopScholarSpeech();
    setSpeakingSessionId(null);
    setIsPaused(false);
  };

  const handleVoiceChange = (
    updatedProfile: UserProfile,
    newVoiceName: string,
    gender: 'male' | 'female'
  ) => {
    setCurrentProfile(updatedProfile);
    onUpdateProfile?.(updatedProfile);

    // If currently playing a session, restart it immediately with the new voice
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
    setSelectedSessionId(session.id || null);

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

    const sanitizeSessionText = (str: string) => {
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

    const sessionTitle = sanitizeSessionText(session.name) || 'Sanctuary Dialogue';
    const messageParts = (session.messages || [])
      .map(m => {
        const cleaned = sanitizeSessionText(m.text);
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
      onError: () => {
        setSpeakingSessionId(null);
        setIsPaused(false);
      }
    });
  };

  // Trigger Literary Work PDF Export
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

  const filteredSessions = sessions.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.messages.some(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="max-w-6xl mx-auto pb-16">
      {/* Header */}
      <header className="mb-8 md:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-accent mb-2">
            <History className="w-5 h-5" />
            <span className="font-sans font-bold text-xs uppercase tracking-[0.3em]">Sanctuary Archives</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-serif text-text-primary italic font-bold">Saved Chat Sessions</h1>
          <p className="text-text-secondary italic text-sm mt-1 font-medium">
            Revisit your dialogue with the Sanctuary Scholar or export any session into a published Professional Literary Work PDF.
          </p>
        </div>

        {/* Controls: Scholar Voice Dropdown & Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto relative z-30">
          <ScholarVoiceDropdown
            userProfile={currentProfile}
            onVoiceChange={handleVoiceChange}
            variant="banner"
          />

          <div className="relative w-full sm:w-64 md:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved sessions..."
              className="w-full bg-ui-card border border-ui-border rounded-xl py-2.5 pl-10 pr-4 text-xs focus:outline-none focus:border-accent transition-all"
            />
          </div>
        </div>
      </header>

      {/* Guest Mode Showcase & Scholar Voice Guidance Banner */}
      {isGuest && (
        <div className="mb-8 p-6 rounded-3xl bg-gradient-to-r from-accent/15 via-ui-card to-ui-card border-2 border-accent/40 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-accent text-bg-primary flex items-center justify-center shrink-0 shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-accent text-bg-primary text-[10px] font-sans font-black uppercase tracking-wider">
                  Guest Mode Showcase
                </span>
                <span className="text-[11px] font-mono text-accent font-bold">
                  3 Saved Chat Sessions Pre-Loaded
                </span>
              </div>
              <h3 className="font-serif font-bold text-base text-text-primary mb-1">
                Audition & Play Saved Sessions with Scholar Voices
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed font-medium max-w-2xl">
                Tap <strong>Listen (Play)</strong> on any session below to hear sacred theological dialogues read aloud. Select different scholar voices using the <strong>Scholar Voice</strong> dropdown above or customize voices in <strong>Sanctuary Settings</strong>!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-4 py-2.5 bg-ui-sidebar hover:bg-accent hover:text-bg-primary border border-ui-border text-text-primary rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer active:scale-95"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                <span>Sanctuary Settings (Voices)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Audio Player Toolbar (if active) - Brought to front with z-30 and no overflow clipping */}
      {speakingSessionId && (
        <motion.div 
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 sm:p-5 bg-ui-card border-2 border-accent/40 rounded-3xl shadow-xl mb-8 backdrop-blur-md relative z-30"
        >
          {/* Accent top gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent via-accent/80 to-accent rounded-t-3xl" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Left: Info & Voice Dropdown */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center flex-shrink-0 border border-accent/30 shadow-inner">
                <Volume2 className="w-5 h-5 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-accent flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Sanctuary Audio Playback
                  </span>
                  <ScholarVoiceDropdown
                    userProfile={currentProfile}
                    onVoiceChange={handleVoiceChange}
                    variant="toolbar"
                    labelPrefix="Scholar Voice"
                  />
                </div>
                <h4 className="font-serif font-bold text-text-primary text-base truncate">
                  {sessions.find(s => s.id === speakingSessionId)?.name || 'Saved Session'}
                </h4>
              </div>
            </div>

            {/* Center/Right: Controls (Rewind 10s, Play/Pause, Fast-Forward 10s, Stop) */}
            <div className="flex items-center justify-between md:justify-end gap-2 flex-wrap sm:flex-nowrap">
              {/* 10s Rewind Button */}
              <button 
                type="button"
                onClick={() => rewindScholarSpeech(10)}
                className="px-3 py-2 bg-ui-sidebar hover:bg-accent/20 active:scale-95 text-text-primary hover:text-accent border border-ui-border rounded-xl font-bold text-xs uppercase flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                title="Rewind 10 seconds"
              >
                <RotateCcw className="w-4 h-4 text-accent" />
                <span className="font-sans font-bold text-[11px] tracking-tight">10s</span>
              </button>

              {/* Play / Pause Button */}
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
                className="px-4 py-2 bg-accent text-bg-primary rounded-xl font-bold text-xs uppercase flex items-center gap-2 hover:opacity-95 active:scale-95 transition-all shadow-md cursor-pointer"
                title={isPaused ? "Resume Playback" : "Pause Playback"}
              >
                {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>

              {/* 10s Fast-Forward Button */}
              <button 
                type="button"
                onClick={() => fastForwardScholarSpeech(10)}
                className="px-3 py-2 bg-ui-sidebar hover:bg-accent/20 active:scale-95 text-text-primary hover:text-accent border border-ui-border rounded-xl font-bold text-xs uppercase flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                title="Fast-forward 10 seconds"
              >
                <span className="font-sans font-bold text-[11px] tracking-tight">10s</span>
                <RotateCw className="w-4 h-4 text-accent" />
              </button>

              {/* Stop Button */}
              <button 
                type="button"
                onClick={stopSpeech}
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition-all active:scale-95 border border-red-500/20 cursor-pointer"
                title="Stop Audio Playback"
              >
                <Square className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Timeline Scrubber & Time */}
          <div className="mt-4 pt-3 border-t border-ui-border/60 flex items-center gap-3">
            <span className="text-[11px] font-mono font-medium text-text-secondary w-10 text-right shrink-0">
              {formatAudioTime(speechState.currentTime)}
            </span>

            {/* Clickable Progress Slider / Scrubber */}
            <div 
              className="flex-1 h-2.5 bg-ui-sidebar hover:h-3 rounded-full overflow-hidden cursor-pointer relative transition-all border border-ui-border"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const ratio = Math.max(0, Math.min(1, clickX / rect.width));
                const targetTime = ratio * (speechState.duration || 1);
                seekScholarSpeech(targetTime);
              }}
              title="Click or drag to jump to any part of the session"
            >
              <div 
                className="h-full bg-accent transition-[width] duration-150 rounded-full relative"
                style={{ width: `${Math.min(100, Math.max(0, speechState.percent))}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-bg-primary rounded-full shadow-sm" />
              </div>
            </div>

            <span className="text-[11px] font-mono font-medium text-text-secondary w-10 shrink-0">
              {formatAudioTime(speechState.duration)}
            </span>
          </div>
        </motion.div>
      )}

      {/* Status Banner */}
      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`mb-6 px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-sans font-semibold shadow-sm ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sessions Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-44 bg-ui-card animate-pulse rounded-3xl border border-ui-border" />
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-ui-card border border-ui-border rounded-[2.5rem] p-12 text-center text-text-secondary">
          <History className="w-12 h-12 mx-auto mb-4 opacity-20 text-accent" />
          <h3 className="text-xl font-serif italic text-text-primary mb-1">No Saved Sessions Found</h3>
          <p className="text-xs font-serif italic max-w-sm mx-auto">
            {searchQuery ? "No chat sessions matched your search terms." : "You haven't saved any chat sessions yet. Interact with the Sanctuary Scholar and click 'Save Session' to archive your dialogues here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredSessions.map((session) => (
            <div 
              key={session.id}
              onClick={() => setSelectedSessionId(session.id || null)}
              className={`bg-ui-card border rounded-[2rem] p-6 shadow-sm flex flex-col justify-between transition-all group relative ${
                speakingSessionId === session.id 
                  ? 'border-accent ring-2 ring-accent/30 bg-accent/5 shadow-md' 
                  : selectedSessionId === session.id
                  ? 'border-accent/80 ring-2 ring-accent/20 bg-accent/5'
                  : 'border-ui-border hover:border-accent/50'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-accent/10 text-accent flex items-center justify-center font-bold shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      {renamingSessionId === session.id ? (
                        <div
                          className="flex items-center gap-1.5"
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
                                commitRenameCard(session.id!);
                              } else if (e.key === 'Escape') {
                                cancelRenameCard();
                              }
                            }}
                            placeholder="Enter session title..."
                            className="flex-1 min-w-0 bg-bg-primary border border-accent rounded-lg px-2.5 py-1 text-sm font-serif font-bold text-text-primary focus:outline-none focus:ring-2 focus:ring-accent/30"
                          />
                          <button
                            type="button"
                            disabled={isRenaming || !renameDraft.trim()}
                            onClick={() => commitRenameCard(session.id!)}
                            className="p-1.5 rounded-lg bg-accent text-bg-primary hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
                            title="Save Title"
                          >
                            {isRenaming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={cancelRenameCard}
                            className="p-1.5 rounded-lg bg-ui-sidebar text-text-secondary hover:text-text-primary cursor-pointer shrink-0"
                            title="Cancel Rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <h3 className="font-serif font-bold text-text-primary text-base leading-snug line-clamp-1">{session.name}</h3>
                      )}
                      <div className="flex items-center gap-2 text-[10px] text-text-secondary mt-0.5">
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-accent" />
                          {session.messages.length} exchanges
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-accent" />
                          {(() => {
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
                        </span>
                      </div>
                    </div>
                  </div>

                  {renamingSessionId !== session.id && (
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => startRenameCard(session)}
                        className="p-1.5 rounded-lg text-text-secondary/60 hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer"
                        title="Rename Session Title"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button 
                        type="button"
                        onClick={() => setConfirmDeleteId(confirmDeleteId === session.id ? null : (session.id || null))}
                        className="p-1.5 rounded-lg text-text-secondary/50 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Delete Session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Delete Confirmation */}
                {confirmDeleteId === session.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mb-3 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-red-600 dark:text-red-300 font-medium">Remove this session from the sanctuary?</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (speakingSessionId === session.id) stopSpeech();
                          deleteSession(session.id!);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-500 text-white font-bold text-[11px] hover:bg-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-ui-card border border-ui-border text-text-secondary font-bold text-[11px] hover:text-text-primary cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Excerpt */}
                <p className="text-xs text-text-secondary italic line-clamp-2 font-serif bg-ui-sidebar/50 p-3 rounded-xl border border-ui-border/50 mb-4">
                  "{session.messages[session.messages.length - 1]?.text || 'No messages'}"
                </p>
              </div>

              {/* Action Ribbon */}
              <div 
                className="flex flex-wrap items-center gap-2 pt-3 border-t border-ui-border relative z-10"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Extend Chat Button */}
                <button 
                  type="button"
                  onClick={() => openExtendChat(session)}
                  className="flex-1 min-w-[115px] py-2 px-3 bg-accent text-bg-primary hover:opacity-90 rounded-xl text-xs font-bold font-sans uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                  title="Continue this conversation and save updates back to this session"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Extend Chat
                </button>

                {/* Read Audibly Button */}
                <button 
                  type="button"
                  onClick={() => speakSession(session)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold font-sans uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                    speakingSessionId === session.id 
                      ? 'bg-accent text-bg-primary shadow-sm' 
                      : 'bg-accent/10 text-accent hover:bg-accent/20'
                  }`}
                  title={speakingSessionId === session.id ? (isPaused ? "Resume Reading" : "Pause / Stop Reading") : "Read Session Audibly"}
                >
                  {speakingSessionId === session.id ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 animate-pulse" />
                      <span>{isPaused ? 'Paused' : 'Stop'}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Listen</span>
                    </>
                  )}
                </button>

                {/* Scholar Voice Dropdown - Brought to Front */}
                <ScholarVoiceDropdown
                  userProfile={currentProfile}
                  onVoiceChange={(updatedProfile, newVoiceName, gender) => {
                    setSelectedSessionId(session.id || null);
                    handleVoiceChange(updatedProfile, newVoiceName, gender);
                  }}
                  variant="card"
                />

                {/* Export as Literary Work PDF Button */}
                <button 
                  type="button"
                  onClick={() => handleExportLiteraryWork(session)}
                  className="py-2 px-3 bg-text-primary text-bg-primary hover:opacity-90 rounded-xl text-xs font-bold font-sans uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Export Session as Professional Literary Work (PDF) - Requires Premium Access"
                >
                  <FileText className="w-3.5 h-3.5 text-accent" />
                  <span>Export PDF</span>
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400 drop-shadow-[0_0_3px_rgba(251,191,36,0.8)] shrink-0" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Extend Saved Chat Session Workspace Modal */}
      <AnimatePresence>
        {extendingSession && (
          <div className="fixed inset-0 z-[140] bg-text-primary/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="bg-bg-primary w-full max-w-3xl h-[88vh] max-h-[820px] rounded-[2rem] border border-ui-border shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header with Editable Title & Save to Session */}
              <div className="px-5 py-4 bg-ui-card border-b border-ui-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    {isEditingModalTitle ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={extendTitle}
                          onChange={(e) => {
                            setExtendTitle(e.target.value);
                            setHasUnsavedExtendChanges(true);
                          }}
                          maxLength={200}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setIsEditingModalTitle(false);
                            } else if (e.key === 'Escape') {
                              setExtendTitle(extendingSession.name);
                              setIsEditingModalTitle(false);
                            }
                          }}
                          placeholder="Session Title..."
                          className="flex-1 min-w-0 bg-bg-primary border border-accent rounded-lg px-2.5 py-1 text-base font-serif font-bold text-text-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setIsEditingModalTitle(false)}
                          className="p-1.5 rounded-lg bg-accent text-bg-primary hover:opacity-90 cursor-pointer"
                          title="Confirm Title"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className="font-serif font-bold text-text-primary text-base sm:text-lg truncate">
                          {extendTitle || extendingSession.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setIsEditingModalTitle(true)}
                          className="p-1 rounded-lg text-text-secondary hover:text-accent hover:bg-accent/10 transition-colors cursor-pointer shrink-0"
                          title="Rename Session Title"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-text-secondary mt-0.5 flex-wrap">
                      <span>{extendMessages.length} / 100 exchanges</span>
                      {hasUnsavedExtendChanges && (
                        <>
                          <span>•</span>
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">Unsaved changes</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onSelectSession && (
                    <button
                      type="button"
                      onClick={() => {
                        const snapshot: ChatSession = {
                          ...extendingSession,
                          name: extendTitle.trim() || extendingSession.name,
                          messages: extendMessages,
                        };
                        handleCloseExtendModal(true);
                        onSelectSession(snapshot);
                      }}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-ui-sidebar border border-ui-border text-text-secondary hover:text-text-primary text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                      title="Open in floating Scholar widget"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Widget
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveExtendedSession(false)}
                    disabled={isSavingExtend || isSendingExtend}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50 ${
                      hasUnsavedExtendChanges
                        ? 'bg-accent text-bg-primary hover:opacity-90'
                        : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                    }`}
                  >
                    {isSavingExtend ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>{isSavingExtend ? 'Saving...' : 'Save to Session'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseExtendModal(false)}
                    className="p-2 text-text-secondary hover:text-text-primary rounded-xl hover:bg-ui-sidebar transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Unsaved Close Confirmation Bar */}
              {showUnsavedCloseGuard && (
                <div className="px-5 py-3 bg-amber-500/10 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-text-primary">
                    You have unsaved extensions or title edits for this session.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSavingExtend}
                      onClick={() => handleSaveExtendedSession(true)}
                      className="px-3 py-1.5 rounded-lg bg-accent text-bg-primary font-bold hover:opacity-90 cursor-pointer"
                    >
                      Save & Close
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCloseExtendModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-600 dark:text-red-300 font-bold hover:bg-red-500/25 cursor-pointer"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowUnsavedCloseGuard(false)}
                      className="px-3 py-1.5 rounded-lg bg-ui-card border border-ui-border text-text-secondary font-bold cursor-pointer"
                    >
                      Keep Editing
                    </button>
                  </div>
                </div>
              )}

              {/* Feedback Banner inside Modal */}
              {extendFeedback && (
                <div
                  className={`px-5 py-2.5 border-b text-xs font-medium flex items-center justify-between gap-2 ${
                    extendFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {extendFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{extendFeedback.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExtendFeedback(null)}
                    className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Conversation Transcript */}
              <div
                ref={extendScrollRef}
                className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-ui-sidebar/20"
              >
                {extendMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 max-w-[88%] ${
                      msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center ${
                        msg.role === 'user'
                          ? 'bg-accent/15 text-accent'
                          : 'bg-ui-card border border-ui-border text-text-secondary'
                      }`}
                    >
                      {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                    </div>
                    <div
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed relative pr-9 whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-accent text-bg-primary rounded-tr-none'
                          : 'bg-ui-card border border-ui-border text-text-primary rounded-tl-none font-serif'
                      }`}
                    >
                      {msg.text}
                      <button
                        type="button"
                        onClick={() => speakModalMessage(msg.text)}
                        className={`absolute top-2.5 right-2.5 p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer ${
                          msg.role === 'user'
                            ? 'text-bg-primary hover:bg-black/10'
                            : 'text-text-secondary hover:bg-ui-sidebar'
                        }`}
                        title={speakingModalMessageText === msg.text ? 'Stop Reading' : 'Read Aloud'}
                      >
                        {speakingModalMessageText === msg.text ? (
                          <VolumeX className="w-3.5 h-3.5 animate-pulse text-red-400" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}

                {isSendingExtend && (
                  <div className="flex gap-3 max-w-[85%] mr-auto">
                    <div className="w-8 h-8 rounded-full bg-ui-card border border-ui-border text-text-secondary flex items-center justify-center">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="bg-ui-card border border-ui-border px-4 py-3 rounded-2xl rounded-tl-none flex items-center gap-2 text-xs text-text-secondary font-serif italic">
                      <Loader2 className="w-4 h-4 animate-spin text-accent" />
                      <span>Sanctuary Scholar is reflecting on this dialogue...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Follow-up Composer */}
              <div className="p-4 sm:p-5 bg-ui-card border-t border-ui-border">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendExtendMessage();
                  }}
                  className="relative flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={extendInput}
                      onChange={(e) => setExtendInput(e.target.value)}
                      placeholder={
                        isListeningExtend
                          ? 'Listening to your voice...'
                          : 'Continue this saved dialogue with the Sanctuary Scholar...'
                      }
                      disabled={isSendingExtend}
                      className={`w-full bg-bg-primary border rounded-2xl py-3 pl-4 pr-24 text-sm focus:outline-none focus:border-accent transition-all font-serif ${
                        isListeningExtend
                          ? 'border-accent ring-2 ring-accent/30 animate-pulse placeholder:text-accent font-sans'
                          : 'border-ui-border'
                      }`}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleExtendVoiceDictation}
                        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                          isListeningExtend
                            ? 'bg-red-500 text-white animate-bounce'
                            : 'bg-ui-sidebar border border-ui-border text-text-secondary hover:text-accent'
                        }`}
                        title={isListeningExtend ? 'Stop Listening' : 'Dictate with Voice'}
                      >
                        {isListeningExtend ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                      <button
                        type="submit"
                        disabled={!extendInput.trim() || isSendingExtend}
                        className="w-8 h-8 rounded-xl bg-accent text-bg-primary flex items-center justify-center hover:opacity-90 disabled:opacity-30 transition-all cursor-pointer"
                        title="Send follow-up question"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </form>
                <p className="text-[11px] text-text-secondary mt-2 flex items-center justify-between gap-2 flex-wrap">
                  <span>Ask follow-up questions to extend this session, then click <strong>Save to Session</strong> to preserve them.</span>
                  {isGuest && (
                    <span className="text-amber-600 dark:text-amber-400">Guest mode: updates stay for this visit.</span>
                  )}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Literary Work PDF Preview Modal */}
      <AnimatePresence>
        {selectedSessionForExport && (
          <div className="fixed inset-0 z-[150] bg-text-primary/60 backdrop-blur-md flex items-center justify-center p-4 md:p-8 overflow-y-auto">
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
    </div>
  );
}
