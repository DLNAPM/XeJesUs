import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Layers,
  BookOpen,
  Check,
  CheckCircle2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Volume2,
  Square,
  Heart,
  Sparkles,
  Trash2,
  Plus,
  Edit3,
  Eye,
  EyeOff,
  Lightbulb,
  Crown,
  Loader2,
  AlertCircle,
  X,
  ArrowLeft,
  ListChecks,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CueCardDeck,
  CueCardItem,
  CueCardMastery,
  CueCardSearchResponse,
  CueCardTestament,
  CueCardVerse,
  UserProfile,
} from '../types';
import { searchCueCardVerses } from '../services/geminiService';
import { speakWithScholarVoice, stopScholarSpeech } from '../lib/ttsHelper';
import {
  getAuthService,
  getDbService,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query as fsQuery,
  orderBy,
  limit,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

interface CueCardsProps {
  isPremium: boolean;
  onUpgradeRequest: () => void;
  userProfile?: UserProfile | null;
}

const SUGGESTED_SUBJECTS = [
  {
    title: 'Where Jesus says He is God or "I AM He"',
    query: 'Verses where Jesus says He is God or says "I AM He" in both Old and New Testaments',
    meta: 'Old & New Testaments · Christology',
  },
  {
    title: 'Messianic Prophecies & Their Fulfillment',
    query: 'Old Testament prophecies of the Messiah and their New Testament fulfillment in Jesus Christ',
    meta: 'Old & New Testaments · Prophecy',
  },
  {
    title: 'God\'s Peace in Anxiety & Fear',
    query: 'Scripture promises of God\'s peace, courage, and refuge in times of anxiety and fear',
    meta: 'Old & New Testaments · Comfort',
  },
  {
    title: 'Salvation by Grace Through Faith',
    query: 'Verses teaching salvation by God\'s grace through faith and righteousness in Christ',
    meta: 'Old & New Testaments · Soteriology',
  },
  {
    title: 'Spiritual Warfare & The Armor of God',
    query: 'Standing firm in spiritual warfare, the Armor of God, and victory over darkness',
    meta: 'Old & New Testaments · Discipleship',
  },
  {
    title: 'Forgiveness, Mercy & Reconciliation',
    query: 'Biblical verses on God\'s forgiveness, mercy, and forgiving one another',
    meta: 'Old & New Testaments · Covenant Living',
  },
];

const TRANSLATIONS = ['KJV', 'NKJV', 'ESV', 'NIV', 'NASB'] as const;

const LOCAL_STORAGE_KEY = 'xejesus_cue_card_decks_v1';

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeFirstLetterCloze(verseText: string): string {
  return verseText.replace(/\b([A-Za-z])([A-Za-z'’-]*)/g, (_match, first: string, rest: string) => {
    if (!rest) return first;
    const maskedLen = Math.min(rest.length, 5);
    return `${first}${'_'.repeat(maskedLen)}`;
  });
}

function makeKeyWordCloze(verseText: string): string {
  const words = verseText.split(/(\s+)/);
  let wordCounter = 0;
  return words
    .map((token) => {
      if (!/[A-Za-z]{4,}/.test(token)) return token;
      wordCounter++;
      if (wordCounter % 3 === 0) {
        return token.replace(/[A-Za-z]+/g, (w) => `${w[0]}${'_'.repeat(Math.min(w.length - 1, 6))}`);
      }
      return token;
    })
    .join('');
}

function sanitizeCard(card: CueCardItem): CueCardItem {
  const validTestament: CueCardTestament =
    card.testament === 'Old Testament' || card.testament === 'Ethiopian Canon'
      ? card.testament
      : 'New Testament';
  const validMastery: CueCardMastery =
    card.mastery === 'mastered' || card.mastery === 'reviewing' ? card.mastery : 'learning';

  return {
    id: String(card.id || generateSafeId('card')).slice(0, 80),
    reference: String(card.reference || '').trim().slice(0, 80),
    testament: validTestament,
    book: String(card.book || '').trim().slice(0, 60),
    verseText: String(card.verseText || '').trim().slice(0, 1200),
    connection: String(card.connection || '').trim().slice(0, 600),
    memoryCue: String(card.memoryCue || '').trim().slice(0, 260),
    keyPhrase: String(card.keyPhrase || '').trim().slice(0, 120),
    mastery: validMastery,
    reviewCount: Number.isFinite(card.reviewCount) ? Math.max(0, Math.floor(card.reviewCount)) : 0,
    lastReviewedAt: typeof card.lastReviewedAt === 'number' ? card.lastReviewedAt : null,
  };
}

export default function CueCards({ isPremium, onUpgradeRequest, userProfile }: CueCardsProps) {
  // Primary workspace views
  const [activeView, setActiveView] = useState<'search' | 'decks' | 'study'>('search');

  // Search state
  const [subjectQuery, setSubjectQuery] = useState('');
  const [translation, setTranslation] = useState<(typeof TRANSLATIONS)[number]>('KJV');
  const [testamentScope, setTestamentScope] = useState<'both' | 'old' | 'new'>('both');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<CueCardSearchResponse | null>(null);
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());
  const [resultFilter, setResultFilter] = useState<'all' | 'old' | 'new'>('all');
  const [deckSubjectDraft, setDeckSubjectDraft] = useState('');
  const [creatingDeck, setCreatingDeck] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Custom verse addition inside search results or active deck
  const [showAddCustomVerse, setShowAddCustomVerse] = useState(false);
  const [customRef, setCustomRef] = useState('');
  const [customTestament, setCustomTestament] = useState<CueCardTestament>('New Testament');
  const [customText, setCustomText] = useState('');
  const [customCue, setCustomCue] = useState('');

  // Saved decks state
  const [decks, setDecks] = useState<CueCardDeck[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [renamingDeckId, setRenamingDeckId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Study studio state
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [studyMode, setStudyMode] = useState<'flip' | 'heart-check' | 'list'>('flip');
  const [frontMode, setFrontMode] = useState<'reference' | 'cue' | 'verse'>('reference');
  const [unmasteredOnly, setUnmasteredOnly] = useState(false);
  const [cardOrder, setCardOrder] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [clozeLevel, setClozeLevel] = useState<'initials' | 'keywords' | 'revealed'>('keywords');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || null,
    [decks, activeDeckId]
  );

  // Stop speech on unmount
  useEffect(() => {
    return () => {
      stopScholarSpeech();
    };
  }, []);

  // Auto-dismiss transient banners
  useEffect(() => {
    if (!statusBanner) return;
    const t = setTimeout(() => setStatusBanner(null), 5000);
    return () => clearTimeout(t);
  }, [statusBanner]);

  // Persist local cache helper
  const saveDecksToLocal = useCallback((nextDecks: CueCardDeck[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextDecks));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Load saved decks from Firestore (with localStorage fallback)
  const loadSavedDecks = useCallback(async () => {
    setLoadingDecks(true);
    let localDecks: CueCardDeck[] = [];
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) localDecks = JSON.parse(raw);
    } catch {
      localDecks = [];
    }

    const auth = getAuthService();
    const db = getDbService();
    const uid = auth?.currentUser?.uid;

    if (!db || !uid || auth?.currentUser?.isAnonymous) {
      setDecks(localDecks);
      setLoadingDecks(false);
      return;
    }

    const colPath = `users/${uid}/cue_card_decks`;
    try {
      const q = fsQuery(collection(db, colPath), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);
      const remoteDecks: CueCardDeck[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          userId: data.userId || uid,
          subject: data.subject || 'Untitled Study Deck',
          translation: data.translation || 'KJV',
          summary: data.summary || '',
          cards: Array.isArray(data.cards) ? data.cards.map(sanitizeCard) : [],
          masteredCount: typeof data.masteredCount === 'number' ? data.masteredCount : 0,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      setDecks(remoteDecks);
      saveDecksToLocal(remoteDecks);
    } catch (err) {
      console.warn('Could not load Cue Card decks from Firestore, using local cache:', err);
      setDecks(localDecks);
      try {
        handleFirestoreError(err, OperationType.LIST, colPath);
      } catch {
        // Already logged and reported
      }
    } finally {
      setLoadingDecks(false);
    }
  }, [saveDecksToLocal]);

  useEffect(() => {
    if (isPremium) {
      loadSavedDecks();
    } else {
      setLoadingDecks(false);
    }
  }, [isPremium, loadSavedDecks]);

  // Filtered study cards
  const studyCards = useMemo(() => {
    if (!activeDeck) return [];
    const baseCards = unmasteredOnly
      ? activeDeck.cards.filter((c) => c.mastery !== 'mastered')
      : activeDeck.cards;

    if (cardOrder.length === 0) return baseCards;
    const byId = new Map<string, CueCardItem>(baseCards.map((c) => [c.id, c]));
    const ordered: CueCardItem[] = [];
    for (const id of cardOrder) {
      const found = byId.get(id);
      if (found) {
        ordered.push(found);
        byId.delete(id);
      }
    }
    byId.forEach((remaining) => ordered.push(remaining));
    return ordered;
  }, [activeDeck, unmasteredOnly, cardOrder]);

  const currentCard = studyCards[currentIndex] || studyCards[0] || null;

  // Keep currentIndex in bounds
  useEffect(() => {
    if (currentIndex >= studyCards.length && studyCards.length > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, studyCards.length]);

  const goToNextCard = useCallback(() => {
    if (studyCards.length === 0) return;
    stopScholarSpeech();
    setSpeakingKey(null);
    setIsFlipped(false);
    setShowHint(false);
    setClozeLevel('keywords');
    setCurrentIndex((prev) => (prev + 1) % studyCards.length);
  }, [studyCards.length]);

  const goToPrevCard = useCallback(() => {
    if (studyCards.length === 0) return;
    stopScholarSpeech();
    setSpeakingKey(null);
    setIsFlipped(false);
    setShowHint(false);
    setClozeLevel('keywords');
    setCurrentIndex((prev) => (prev - 1 + studyCards.length) % studyCards.length);
  }, [studyCards.length]);

  // Keyboard navigation in Study mode
  useEffect(() => {
    if (activeView !== 'study' || studyMode === 'list') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space' && studyMode === 'flip') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        goToNextCard();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        goToPrevCard();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, studyMode, goToNextCard, goToPrevCard]);

  // Voice playback for a verse
  const handleSpeakVerse = (key: string, reference: string, verseText: string) => {
    if (speakingKey === key) {
      stopScholarSpeech();
      setSpeakingKey(null);
      return;
    }
    stopScholarSpeech();
    const narration = `${reference}. ${verseText}`;
    speakWithScholarVoice(narration, {
      profile: userProfile,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    });
  };

  // Search verses for a subject
  const handleSearch = async (overrideQuery?: string) => {
    if (!isPremium) {
      onUpgradeRequest();
      return;
    }

    const q = (overrideQuery ?? subjectQuery).trim();
    if (!q) {
      setSearchError('Please enter a biblical topic or subject to search.');
      return;
    }

    if (overrideQuery !== undefined) {
      setSubjectQuery(overrideQuery);
    }

    setSearching(true);
    setSearchError(null);
    setSearchResult(null);
    setResultFilter('all');
    stopScholarSpeech();
    setSpeakingKey(null);

    try {
      const res = await searchCueCardVerses({
        subject: q,
        translation,
        testamentScope,
        maxVerses: 14,
      });

      if (!res.verses || res.verses.length === 0) {
        setSearchError('No matching verses were returned for that query. Try broadening your phrasing.');
        return;
      }

      setSearchResult(res);
      setDeckSubjectDraft(res.subject || q);
      setSelectedRefs(new Set(res.verses.map((v) => v.reference)));
    } catch (err: any) {
      setSearchError(err?.message || 'Unable to retrieve verses right now. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  // Toggle selection of an individual verse in search results
  const toggleVerseSelection = (reference: string) => {
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (next.has(reference)) {
        next.delete(reference);
      } else {
        next.add(reference);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = (versesToToggle: CueCardVerse[]) => {
    const allSelected = versesToToggle.every((v) => selectedRefs.has(v.reference));
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        versesToToggle.forEach((v) => next.delete(v.reference));
      } else {
        versesToToggle.forEach((v) => next.add(v.reference));
      }
      return next;
    });
  };

  // Add custom verse into current search results
  const handleAddCustomVerseToResults = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customRef.trim() || !customText.trim()) return;

    const newVerse: CueCardVerse = {
      reference: customRef.trim().slice(0, 80),
      testament: customTestament,
      book: customRef.trim().split(/\s+/)[0]?.slice(0, 60) || 'Scripture',
      verseText: customText.trim().slice(0, 1200),
      connection: `Added personally under "${deckSubjectDraft || subjectQuery || 'Scripture Memorization'}".`,
      memoryCue: customCue.trim().slice(0, 260) || `Recite ${customRef.trim()} from memory.`,
      keyPhrase: customText.trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 120),
    };

    if (searchResult) {
      const updatedVerses = [...searchResult.verses, newVerse];
      setSearchResult({ ...searchResult, verses: updatedVerses });
      setSelectedRefs((prev) => new Set(prev).add(newVerse.reference));
    }

    setCustomRef('');
    setCustomText('');
    setCustomCue('');
    setShowAddCustomVerse(false);
  };

  // Create Digital Cue Cards Deck from selected verses
  const handleCreateCueCardDeck = async () => {
    if (!isPremium) {
      onUpgradeRequest();
      return;
    }
    if (!searchResult) return;

    const chosenVerses = searchResult.verses.filter((v) => selectedRefs.has(v.reference));
    if (chosenVerses.length === 0) {
      setSearchError('Select at least one verse to create your Cue Card deck.');
      return;
    }

    const cleanSubject = (deckSubjectDraft.trim() || searchResult.subject || subjectQuery).slice(0, 240);
    const cards: CueCardItem[] = chosenVerses.slice(0, 40).map((v, idx) =>
      sanitizeCard({
        ...v,
        id: generateSafeId(`card${idx}`),
        mastery: 'learning',
        reviewCount: 0,
        lastReviewedAt: null,
      })
    );

    const auth = getAuthService();
    const db = getDbService();
    const uid = auth?.currentUser?.uid || userProfile?.uid || 'local-pilgrim';
    const deckId = generateSafeId('deck');

    const newDeck: CueCardDeck = {
      id: deckId,
      userId: uid,
      subject: cleanSubject,
      translation: (searchResult.translation || translation).slice(0, 40),
      summary: (searchResult.summary || '').slice(0, 2000),
      cards,
      masteredCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setCreatingDeck(true);
    try {
      if (db && auth?.currentUser && !auth.currentUser.isAnonymous) {
        const docPath = `users/${auth.currentUser.uid}/cue_card_decks/${deckId}`;
        try {
          await setDoc(doc(db, `users/${auth.currentUser.uid}/cue_card_decks`, deckId), {
            userId: auth.currentUser.uid,
            subject: newDeck.subject,
            translation: newDeck.translation,
            summary: newDeck.summary,
            cards: newDeck.cards,
            masteredCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          console.warn('Firestore save cue card deck error, keeping local copy:', fsErr);
          try {
            handleFirestoreError(fsErr, OperationType.CREATE, docPath);
          } catch {
            // Logged
          }
        }
      }

      const nextDecks = [newDeck, ...decks];
      setDecks(nextDecks);
      saveDecksToLocal(nextDecks);

      // Immediately launch the new deck in Study mode!
      setActiveDeckId(deckId);
      setCardOrder(cards.map((c) => c.id));
      setCurrentIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      setUnmasteredOnly(false);
      setStudyMode('flip');
      setActiveView('study');
      setStatusBanner(`Created "${cleanSubject}" with ${cards.length} digital Cue Cards.`);
    } finally {
      setCreatingDeck(false);
    }
  };

  // Persist deck updates (mastery, rename, remove card, add card)
  const persistDeckUpdate = async (
    deck: CueCardDeck,
    updates: Partial<Pick<CueCardDeck, 'subject' | 'cards' | 'translation' | 'summary'>>
  ) => {
    if (!deck.id) return;
    const updatedCards = (updates.cards ?? deck.cards).slice(0, 40).map(sanitizeCard);
    const masteredCount = updatedCards.filter((c) => c.mastery === 'mastered').length;
    const updatedSubject = (updates.subject ?? deck.subject).trim().slice(0, 240) || 'Scripture Study Deck';

    const updatedDeck: CueCardDeck = {
      ...deck,
      subject: updatedSubject,
      translation: (updates.translation ?? deck.translation ?? 'KJV').slice(0, 40),
      summary: (updates.summary ?? deck.summary ?? '').slice(0, 2000),
      cards: updatedCards,
      masteredCount,
      updatedAt: Date.now(),
    };

    const nextDecks = decks.map((d) => (d.id === deck.id ? updatedDeck : d));
    setDecks(nextDecks);
    saveDecksToLocal(nextDecks);

    const auth = getAuthService();
    const db = getDbService();
    if (db && auth?.currentUser && !auth.currentUser.isAnonymous && updatedCards.length > 0) {
      const docPath = `users/${auth.currentUser.uid}/cue_card_decks/${deck.id}`;
      try {
        await updateDoc(doc(db, `users/${auth.currentUser.uid}/cue_card_decks`, deck.id), {
          subject: updatedDeck.subject,
          translation: updatedDeck.translation,
          summary: updatedDeck.summary,
          cards: updatedDeck.cards,
          masteredCount,
          updatedAt: serverTimestamp(),
        });
      } catch (fsErr) {
        console.warn('Firestore update cue card deck notice:', fsErr);
        try {
          handleFirestoreError(fsErr, OperationType.UPDATE, docPath);
        } catch {
          // Logged
        }
      }
    }
  };

  // Update mastery status of a card
  const handleRateCardMastery = async (cardId: string, mastery: CueCardMastery, autoAdvance = true) => {
    if (!activeDeck) return;
    const updatedCards = activeDeck.cards.map((c) =>
      c.id === cardId
        ? {
            ...c,
            mastery,
            reviewCount: (c.reviewCount || 0) + 1,
            lastReviewedAt: Date.now(),
          }
        : c
    );
    await persistDeckUpdate(activeDeck, { cards: updatedCards });

    if (autoAdvance && studyCards.length > 1) {
      setTimeout(() => {
        goToNextCard();
      }, 220);
    }
  };

  // Remove a single card from an active deck (if more than 1 card remains)
  const handleRemoveCardFromDeck = async (cardId: string) => {
    if (!activeDeck) return;
    if (activeDeck.cards.length <= 1) {
      setStatusBanner('A Cue Card deck must contain at least one verse. Delete the deck instead to remove all cards.');
      return;
    }
    const updatedCards = activeDeck.cards.filter((c) => c.id !== cardId);
    await persistDeckUpdate(activeDeck, { cards: updatedCards });
    setCardOrder((prev) => prev.filter((id) => id !== cardId));
  };

  // Add custom card directly into active deck
  const handleAddCustomCardToDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck || !customRef.trim() || !customText.trim()) return;
    if (activeDeck.cards.length >= 40) {
      setStatusBanner('Each Cue Card deck holds up to 40 verses.');
      return;
    }

    const newCard = sanitizeCard({
      id: generateSafeId('card'),
      reference: customRef.trim(),
      testament: customTestament,
      book: customRef.trim().split(/\s+/)[0] || 'Scripture',
      verseText: customText.trim(),
      connection: `Personal memorization card added under "${activeDeck.subject}".`,
      memoryCue: customCue.trim() || `Recite ${customRef.trim()} from memory.`,
      keyPhrase: customText.trim().split(/\s+/).slice(0, 6).join(' '),
      mastery: 'learning',
      reviewCount: 0,
      lastReviewedAt: null,
    });

    await persistDeckUpdate(activeDeck, { cards: [...activeDeck.cards, newCard] });
    setCardOrder((prev) => [...prev, newCard.id]);
    setCustomRef('');
    setCustomText('');
    setCustomCue('');
    setShowAddCustomVerse(false);
    setStatusBanner(`Added ${newCard.reference} to "${activeDeck.subject}".`);
  };

  // Delete an entire deck
  const handleDeleteDeck = async (deckId: string) => {
    const nextDecks = decks.filter((d) => d.id !== deckId);
    setDecks(nextDecks);
    saveDecksToLocal(nextDecks);
    setDeleteConfirmId(null);

    if (activeDeckId === deckId) {
      setActiveDeckId(null);
      setActiveView('decks');
    }

    const auth = getAuthService();
    const db = getDbService();
    if (db && auth?.currentUser && !auth.currentUser.isAnonymous) {
      const docPath = `users/${auth.currentUser.uid}/cue_card_decks/${deckId}`;
      try {
        await deleteDoc(doc(db, `users/${auth.currentUser.uid}/cue_card_decks`, deckId));
      } catch (fsErr) {
        console.warn('Firestore delete cue card deck notice:', fsErr);
        try {
          handleFirestoreError(fsErr, OperationType.DELETE, docPath);
        } catch {
          // Logged
        }
      }
    }
    setStatusBanner('Cue Card deck removed.');
  };

  // Rename a deck
  const handleSaveRename = async (deck: CueCardDeck) => {
    if (!renameDraft.trim()) {
      setRenamingDeckId(null);
      return;
    }
    await persistDeckUpdate(deck, { subject: renameDraft.trim() });
    setRenamingDeckId(null);
    setRenameDraft('');
  };

  // Open a deck to study
  const openDeckForStudy = (deck: CueCardDeck, mode: 'flip' | 'heart-check' | 'list' = 'flip') => {
    stopScholarSpeech();
    setSpeakingKey(null);
    setActiveDeckId(deck.id || null);
    setCardOrder(deck.cards.map((c) => c.id));
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setUnmasteredOnly(false);
    setClozeLevel('keywords');
    setStudyMode(mode);
    setActiveView('study');
  };

  // Shuffle active deck order
  const handleShuffleDeck = () => {
    if (!activeDeck) return;
    const ids = studyCards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setCardOrder(ids);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setStatusBanner('Cue Cards shuffled for fresh recall.');
  };

  // Derived counts for search results
  const searchVerseStats = useMemo(() => {
    const verses = searchResult?.verses || [];
    const oldCount = verses.filter((v) => v.testament === 'Old Testament').length;
    const newCount = verses.filter((v) => v.testament === 'New Testament').length;
    const ethCount = verses.filter((v) => v.testament === 'Ethiopian Canon').length;
    const filtered = verses.filter((v) => {
      if (resultFilter === 'old') return v.testament === 'Old Testament' || v.testament === 'Ethiopian Canon';
      if (resultFilter === 'new') return v.testament === 'New Testament';
      return true;
    });
    return { total: verses.length, oldCount, newCount, ethCount, filtered };
  }, [searchResult, resultFilter]);

  const totalMasteredAcrossAll = useMemo(
    () => decks.reduce((acc, d) => acc + d.cards.filter((c) => c.mastery === 'mastered').length, 0),
    [decks]
  );

  // Premium Guard View (defense in depth if reached without Premium)
  if (!isPremium) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-ui-card border border-ui-border rounded-3xl p-8 md:p-12 text-center shadow-lg">
          <div className="w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center mx-auto mb-6 text-accent">
            <Crown className="w-8 h-8" />
          </div>
          <p className="text-xs font-sans font-bold uppercase tracking-[0.2em] text-accent mb-2">
            Premium Sanctuary Feature
          </p>
          <h1 className="text-3xl md:text-4xl font-serif font-bold italic text-text-primary mb-4">
            Scripture Cue Cards
          </h1>
          <p className="text-sm md:text-base text-text-secondary max-w-xl mx-auto leading-relaxed mb-8">
            Search any biblical subject across both Old and New Testaments, review every connected scripture, and transform them into interactive digital Cue Cards to hide God&apos;s Word in your heart.
          </p>
          <button
            type="button"
            onClick={onUpgradeRequest}
            className="px-8 py-3.5 bg-accent text-bg-primary rounded-xl font-sans font-bold text-xs uppercase tracking-[0.2em] hover:opacity-90 transition-all shadow-md cursor-pointer inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Unlock Cue Cards with Premium
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Header & Workspace Switcher */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-ui-border pb-6">
        <div>
          <p className="text-xs font-sans font-bold uppercase tracking-[0.18em] text-accent mb-1.5">
            Psalm 119:11 · Scripture Memorization Studio
          </p>
          <h1 className="text-3xl md:text-5xl font-serif font-bold italic text-text-primary tracking-tight">
            Cue Cards
          </h1>
          <p className="text-sm text-text-secondary mt-2 max-w-2xl leading-relaxed">
            Search any biblical topic across Old and New Testaments, curate the verses you love, and build interactive digital Cue Cards to commit God&apos;s Word to heart.
          </p>
        </div>

        {/* Clean Segmented Navigation */}
        <div className="flex items-center gap-1 p-1 bg-ui-sidebar border border-ui-border rounded-xl self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              stopScholarSpeech();
              setSpeakingKey(null);
              setActiveView('search');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeView === 'search'
                ? 'bg-accent text-bg-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Find Verses
          </button>
          <button
            type="button"
            onClick={() => {
              stopScholarSpeech();
              setSpeakingKey(null);
              setActiveView('decks');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeView === 'decks'
                ? 'bg-accent text-bg-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            My Decks ({decks.length})
          </button>
          {activeDeck && (
            <button
              type="button"
              onClick={() => setActiveView('study')}
              className={`px-4 py-2 rounded-lg text-xs font-sans font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeView === 'study'
                  ? 'bg-accent text-bg-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Study Deck
            </button>
          )}
        </div>
      </header>

      {/* Transient Status Banner */}
      <AnimatePresence>
        {statusBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-accent/10 border border-accent/25 text-text-primary text-xs font-sans font-semibold"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-text-secondary hover:text-text-primary p-1 cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================
          VIEW 1: SUBJECT VERSE SEARCH & DECK BUILDER
      ============================================================ */}
      {activeView === 'search' && (
        <div className="space-y-8">
          {/* Search Form */}
          <section className="bg-ui-card border border-ui-border rounded-2xl p-6 md:p-8 shadow-sm space-y-5">
            <div>
              <label
                htmlFor="cue-card-subject-input"
                className="block text-xs font-sans font-bold uppercase tracking-[0.15em] text-text-secondary mb-2"
              >
                What Subject or Scriptural Theme Do You Want to Study?
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearch();
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-text-secondary opacity-60 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cue-card-subject-input"
                    type="text"
                    value={subjectQuery}
                    onChange={(e) => setSubjectQuery(e.target.value)}
                    placeholder='e.g., Verses where Jesus says He is God or "I AM He" in Old & New Testaments'
                    maxLength={300}
                    className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary placeholder:text-text-secondary/55 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-accent/40 focus:border-accent transition-all"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !subjectQuery.trim()}
                  className="px-6 py-3.5 rounded-xl bg-accent text-bg-primary font-sans font-bold text-xs uppercase tracking-[0.15em] hover:opacity-90 disabled:opacity-50 transition-all shadow-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {searching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Searching Scripture...
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      Find Verses
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Search Options Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-ui-border/60">
              {/* Testament Scope */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-sans font-semibold text-text-secondary mr-1">
                  Testament Scope:
                </span>
                <div className="inline-flex items-center p-1 rounded-lg bg-ui-sidebar border border-ui-border">
                  {(
                    [
                      { id: 'both', label: 'Old & New Testaments' },
                      { id: 'old', label: 'Old Testament' },
                      { id: 'new', label: 'New Testament' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTestamentScope(opt.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-sans font-semibold transition-colors cursor-pointer ${
                        testamentScope === opt.id
                          ? 'bg-ui-card text-text-primary shadow-sm'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Translation Selector */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="cue-card-translation"
                  className="text-xs font-sans font-semibold text-text-secondary"
                >
                  Translation:
                </label>
                <select
                  id="cue-card-translation"
                  value={translation}
                  onChange={(e) => setTranslation(e.target.value as (typeof TRANSLATIONS)[number])}
                  className="px-3 py-1.5 rounded-lg bg-bg-primary border border-ui-border text-text-primary text-xs font-sans font-bold focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-pointer"
                >
                  {TRANSLATIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {searchError && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-sans">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}
          </section>

          {/* Suggested Topics when no results yet */}
          {!searchResult && !searching && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-serif font-bold italic text-text-primary">
                  Suggested Study Subjects
                </h2>
                <span className="text-xs font-sans text-text-secondary">
                  Select a topic to gather verses immediately
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SUGGESTED_SUBJECTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSearch(item.query)}
                    className="text-left p-5 rounded-2xl bg-ui-card border border-ui-border hover:border-accent/60 hover:shadow-sm transition-all group cursor-pointer"
                  >
                    <p className="text-xs font-sans text-text-secondary mb-1">{item.meta}</p>
                    <p className="text-base font-serif font-bold text-text-primary group-hover:text-accent transition-colors leading-snug">
                      {item.title}
                    </p>
                    <p className="text-xs font-sans text-text-secondary opacity-80 mt-1.5 line-clamp-2">
                      {item.query}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Loading State */}
          {searching && (
            <div className="bg-ui-card border border-ui-border rounded-2xl p-12 text-center space-y-4">
              <Loader2 className="w-8 h-8 text-accent animate-spin mx-auto" />
              <h3 className="text-2xl font-serif font-bold italic text-text-primary">
                Searching the Old &amp; New Testaments...
              </h3>
              <p className="text-xs font-sans text-text-secondary max-w-md mx-auto">
                Gathering accurate {translation} verses, original-language connections, and recall cues for your Cue Cards.
              </p>
            </div>
          )}

          {/* Search Results Review & Create Digital Cue Cards */}
          {searchResult && !searching && (
            <section className="space-y-6">
              {/* Summary + Create Deck Bar */}
              <div className="bg-ui-card border-2 border-accent/30 rounded-2xl p-6 md:p-7 shadow-sm space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-text-secondary">
                      <span>{searchVerseStats.total} Verses Found</span>
                      <span aria-hidden="true">·</span>
                      <span>{searchVerseStats.oldCount} Old Testament</span>
                      <span aria-hidden="true">·</span>
                      <span>{searchVerseStats.newCount} New Testament</span>
                      {searchVerseStats.ethCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{searchVerseStats.ethCount} Ethiopian Canon</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{searchResult.translation}</span>
                    </div>
                    <h2 className="text-2xl md:text-3xl font-serif font-bold italic text-text-primary">
                      {searchResult.subject}
                    </h2>
                    {searchResult.summary && (
                      <p className="text-sm text-text-secondary leading-relaxed">
                        {searchResult.summary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Deck Title & Primary Create Button */}
                <div className="pt-4 border-t border-ui-border flex flex-col md:flex-row items-stretch md:items-end gap-4">
                  <div className="flex-1">
                    <label
                      htmlFor="cue-card-deck-title"
                      className="block text-xs font-sans font-bold uppercase tracking-wider text-text-secondary mb-1.5"
                    >
                      Cue Card Subject Matter Title
                    </label>
                    <input
                      id="cue-card-deck-title"
                      type="text"
                      value={deckSubjectDraft}
                      onChange={(e) => setDeckSubjectDraft(e.target.value)}
                      maxLength={240}
                      className="w-full px-4 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-sm font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateCueCardDeck}
                    disabled={creatingDeck || selectedRefs.size === 0}
                    className="px-6 py-3 rounded-xl bg-accent text-bg-primary font-sans font-bold text-xs uppercase tracking-[0.15em] hover:opacity-90 disabled:opacity-50 transition-all shadow-md flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    {creatingDeck ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Creating Deck...
                      </>
                    ) : (
                      <>
                        <Layers className="w-4 h-4" />
                        Create Digital Cue Cards ({selectedRefs.size}{' '}
                        {selectedRefs.size === 1 ? 'Verse' : 'Verses'})
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Filter & Selection Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center p-1 rounded-lg bg-ui-sidebar border border-ui-border">
                  {(
                    [
                      { id: 'all', label: `All (${searchVerseStats.total})` },
                      {
                        id: 'old',
                        label: `Old Testament (${searchVerseStats.oldCount + searchVerseStats.ethCount})`,
                      },
                      { id: 'new', label: `New Testament (${searchVerseStats.newCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setResultFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-sans font-semibold transition-colors cursor-pointer ${
                        resultFilter === tab.id
                          ? 'bg-ui-card text-text-primary shadow-sm'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleSelectAllFiltered(searchVerseStats.filtered)}
                    className="text-xs font-sans font-bold text-accent hover:underline cursor-pointer"
                  >
                    {searchVerseStats.filtered.every((v) => selectedRefs.has(v.reference))
                      ? 'Deselect Shown'
                      : 'Select All Shown'}
                  </button>
                  <span className="text-text-secondary opacity-40" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomVerse((v) => !v)}
                    className="text-xs font-sans font-bold text-text-primary hover:text-accent inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Custom Verse
                  </button>
                </div>
              </div>

              {/* Optional Add Custom Verse Inline Form */}
              <AnimatePresence>
                {showAddCustomVerse && (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={handleAddCustomVerseToResults}
                    className="bg-ui-card border border-ui-border rounded-2xl p-5 space-y-4 overflow-hidden"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-serif font-bold italic text-text-primary">
                        Add Another Verse to This Subject
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddCustomVerse(false)}
                        className="text-text-secondary hover:text-text-primary p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={customRef}
                        onChange={(e) => setCustomRef(e.target.value)}
                        placeholder="Scripture Reference (e.g., John 20:28)"
                        className="px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans focus:outline-none focus:ring-2 focus:ring-accent/40"
                      />
                      <select
                        value={customTestament}
                        onChange={(e) => setCustomTestament(e.target.value as CueCardTestament)}
                        className="px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans font-semibold focus:outline-none focus:ring-2 focus:ring-accent/40"
                      >
                        <option value="Old Testament">Old Testament</option>
                        <option value="New Testament">New Testament</option>
                        <option value="Ethiopian Canon">Ethiopian Canon</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder="Paste or type the full verse text..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                    <input
                      type="text"
                      value={customCue}
                      onChange={(e) => setCustomCue(e.target.value)}
                      placeholder="Optional memory cue question for the front of the card"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans focus:outline-none focus:ring-2 focus:ring-accent/40"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddCustomVerse(false)}
                        className="px-4 py-2 rounded-lg text-xs font-sans font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-accent text-bg-primary text-xs font-sans font-bold hover:opacity-90 cursor-pointer"
                      >
                        Include Verse
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Returned Verses List */}
              <div className="space-y-3">
                {searchVerseStats.filtered.map((verse, idx) => {
                  const isSelected = selectedRefs.has(verse.reference);
                  const audioKey = `search-${verse.reference}`;
                  return (
                    <div
                      key={`${verse.reference}-${idx}`}
                      className={`rounded-2xl border p-5 transition-all ${
                        isSelected
                          ? 'bg-ui-card border-accent/45 shadow-sm'
                          : 'bg-ui-card/60 border-ui-border opacity-70'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Selection Checkbox */}
                        <button
                          type="button"
                          onClick={() => toggleVerseSelection(verse.reference)}
                          aria-label={isSelected ? `Deselect ${verse.reference}` : `Select ${verse.reference}`}
                          className={`mt-1 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent border-accent text-bg-primary'
                              : 'bg-bg-primary border-ui-border text-transparent hover:border-accent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-xl font-serif font-bold italic text-text-primary leading-tight">
                                {verse.reference}
                              </h3>
                              <div className="flex items-center gap-2 text-xs font-sans text-text-secondary mt-0.5">
                                <span>{verse.testament}</span>
                                {verse.book && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{verse.book}</span>
                                  </>
                                )}
                                {verse.keyPhrase && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-accent font-semibold">&ldquo;{verse.keyPhrase}&rdquo;</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSpeakVerse(audioKey, verse.reference, verse.verseText)}
                              className="p-2 rounded-lg bg-ui-sidebar hover:bg-accent/15 text-text-secondary hover:text-accent transition-colors cursor-pointer shrink-0"
                              title={speakingKey === audioKey ? 'Stop narration' : 'Listen with Scholar Voice'}
                            >
                              {speakingKey === audioKey ? (
                                <Square className="w-4 h-4 fill-current text-accent" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          <blockquote className="text-base md:text-lg font-serif text-text-primary leading-relaxed border-l-2 border-accent/40 pl-4 py-0.5">
                            &ldquo;{verse.verseText}&rdquo;
                          </blockquote>

                          {verse.connection && (
                            <p className="text-xs font-sans text-text-secondary leading-relaxed">
                              {verse.connection}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom CTA for convenience after scrolling */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-ui-border">
                <p className="text-xs font-sans text-text-secondary">
                  {selectedRefs.size} of {searchVerseStats.total} verses selected for your Cue Card deck under{' '}
                  <strong className="text-text-primary">{deckSubjectDraft || searchResult.subject}</strong>
                </p>
                <button
                  type="button"
                  onClick={handleCreateCueCardDeck}
                  disabled={creatingDeck || selectedRefs.size === 0}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-accent text-bg-primary font-sans font-bold text-xs uppercase tracking-[0.15em] hover:opacity-90 disabled:opacity-50 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  Create Digital Cue Cards ({selectedRefs.size})
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ============================================================
          VIEW 2: MY SAVED CUE CARD DECKS
      ============================================================ */}
      {activeView === 'decks' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs font-sans text-text-secondary">
              <span>{decks.length} Saved {decks.length === 1 ? 'Deck' : 'Decks'}</span>
              <span aria-hidden="true">·</span>
              <span>{totalMasteredAcrossAll} Verses Hidden in Heart</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('search')}
              className="px-4 py-2.5 rounded-xl bg-accent text-bg-primary text-xs font-sans font-bold uppercase tracking-wider hover:opacity-90 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Subject Deck
            </button>
          </div>

          {loadingDecks ? (
            <div className="bg-ui-card border border-ui-border rounded-2xl p-12 text-center">
              <Loader2 className="w-7 h-7 text-accent animate-spin mx-auto mb-3" />
              <p className="text-xs font-sans text-text-secondary">Loading your Cue Card library...</p>
            </div>
          ) : decks.length === 0 ? (
            <div className="bg-ui-card border border-ui-border rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center mx-auto text-accent">
                <Layers className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-serif font-bold italic text-text-primary">
                No Cue Card Decks Yet
              </h2>
              <p className="text-sm text-text-secondary max-w-md mx-auto">
                Search any biblical subject—such as where Jesus declares &ldquo;I AM He&rdquo;—and turn the returned verses into interactive Cue Cards to study anytime.
              </p>
              <button
                type="button"
                onClick={() => setActiveView('search')}
                className="px-6 py-3 rounded-xl bg-accent text-bg-primary text-xs font-sans font-bold uppercase tracking-[0.15em] hover:opacity-90 transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <Search className="w-4 h-4" />
                Search Your First Subject
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {decks.map((deck) => {
                const total = deck.cards.length;
                const mastered = deck.cards.filter((c) => c.mastery === 'mastered').length;
                const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
                const isRenaming = renamingDeckId === deck.id;
                const isConfirmingDelete = deleteConfirmId === deck.id;

                return (
                  <div
                    key={deck.id}
                    className="bg-ui-card border border-ui-border rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-sm hover:border-accent/45 transition-all"
                  >
                    <div className="space-y-3">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSaveRename(deck);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            maxLength={240}
                            autoFocus
                            className="flex-1 px-3 py-1.5 rounded-lg bg-bg-primary border border-accent text-text-primary text-sm font-sans font-semibold focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-accent text-bg-primary text-xs font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingDeckId(null)}
                            className="p-1.5 text-text-secondary hover:text-text-primary cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xl font-serif font-bold italic text-text-primary leading-snug">
                            {deck.subject}
                          </h3>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingDeckId(deck.id || null);
                                setRenameDraft(deck.subject);
                              }}
                              className="p-1.5 rounded-lg text-text-secondary hover:text-accent hover:bg-ui-sidebar transition-colors cursor-pointer"
                              title="Rename deck"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(deck.id || null)}
                              className="p-1.5 rounded-lg text-text-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Delete deck"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-text-secondary">
                        <span>{total} {total === 1 ? 'Cue Card' : 'Cue Cards'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{mastered} Hidden in Heart</span>
                        {deck.translation && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{deck.translation}</span>
                          </>
                        )}
                      </div>

                      {/* Clean Mastery Progress Bar */}
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-ui-sidebar overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] font-sans text-text-secondary">
                          {pct}% committed to heart
                        </p>
                      </div>

                      {/* Preview of first 3 references */}
                      <p className="text-xs font-sans text-text-secondary opacity-85 line-clamp-2">
                        {deck.cards
                          .slice(0, 5)
                          .map((c) => c.reference)
                          .join(' · ')}
                        {deck.cards.length > 5 ? ` · +${deck.cards.length - 5} more` : ''}
                      </p>
                    </div>

                    {isConfirmingDelete ? (
                      <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-between gap-3">
                        <span className="text-xs font-sans font-semibold text-red-600 dark:text-red-400">
                          Delete this deck permanently?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-3 py-1.5 rounded-lg bg-ui-card text-text-primary text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => deck.id && handleDeleteDeck(deck.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-2 border-t border-ui-border/60">
                        <button
                          type="button"
                          onClick={() => openDeckForStudy(deck, 'flip')}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-accent text-bg-primary text-xs font-sans font-bold uppercase tracking-wider hover:opacity-90 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Study Cue Cards
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeckForStudy(deck, 'heart-check')}
                          className="py-2.5 px-3.5 rounded-xl bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent/50 text-xs font-sans font-bold transition-all cursor-pointer"
                          title="Memorization Fill-in-the-Blank Practice"
                        >
                          Heart Check
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          VIEW 3: INTERACTIVE DIGITAL CUE CARDS STUDY STUDIO
      ============================================================ */}
      {activeView === 'study' && activeDeck && (
        <div className="space-y-6">
          {/* Study Deck Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-ui-card border border-ui-border rounded-2xl p-5">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  stopScholarSpeech();
                  setSpeakingKey(null);
                  setActiveView('decks');
                }}
                className="text-xs font-sans font-bold text-accent hover:underline inline-flex items-center gap-1 mb-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All Cue Card Decks
              </button>
              <h2 className="text-2xl font-serif font-bold italic text-text-primary leading-tight">
                {activeDeck.subject}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-text-secondary">
                <span>{activeDeck.cards.length} Total Verses</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeDeck.cards.filter((c) => c.mastery === 'mastered').length} Hidden in Heart
                </span>
                {activeDeck.translation && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeDeck.translation}</span>
                  </>
                )}
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-ui-sidebar border border-ui-border self-start md:self-auto">
              {(
                [
                  { id: 'flip', label: 'Flip Cards', icon: RotateCw },
                  { id: 'heart-check', label: 'Heart Check', icon: Heart },
                  { id: 'list', label: 'All Cards', icon: ListChecks },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    stopScholarSpeech();
                    setSpeakingKey(null);
                    setStudyMode(m.id);
                    setIsFlipped(false);
                    setShowHint(false);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-sans font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    studyMode === m.id
                      ? 'bg-accent text-bg-primary shadow-sm'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Study Controls Bar (for Flip & Heart Check) */}
          {studyMode !== 'list' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {studyMode === 'flip' && (
                  <div className="inline-flex items-center p-1 rounded-lg bg-ui-sidebar border border-ui-border">
                    {(
                      [
                        { id: 'reference', label: 'Front: Reference' },
                        { id: 'cue', label: 'Front: Memory Cue' },
                        { id: 'verse', label: 'Front: Verse' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setFrontMode(opt.id);
                          setIsFlipped(false);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-sans font-semibold transition-colors cursor-pointer ${
                          frontMode === opt.id
                            ? 'bg-ui-card text-text-primary shadow-sm'
                            : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {studyMode === 'heart-check' && (
                  <div className="inline-flex items-center p-1 rounded-lg bg-ui-sidebar border border-ui-border">
                    {(
                      [
                        { id: 'keywords', label: 'Fill Key Words' },
                        { id: 'initials', label: 'First Letters Only' },
                        { id: 'revealed', label: 'Show Full Verse' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setClozeLevel(opt.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-sans font-semibold transition-colors cursor-pointer ${
                          clozeLevel === opt.id
                            ? 'bg-ui-card text-text-primary shadow-sm'
                            : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUnmasteredOnly((prev) => !prev);
                    setCurrentIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-sans font-semibold transition-colors cursor-pointer ${
                    unmasteredOnly
                      ? 'bg-accent/15 border-accent text-accent'
                      : 'bg-ui-card border-ui-border text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {unmasteredOnly ? 'Showing Still Learning Only' : 'Filter: Still Learning'}
                </button>
                <button
                  type="button"
                  onClick={handleShuffleDeck}
                  className="px-3 py-1.5 rounded-lg bg-ui-card border border-ui-border text-text-secondary hover:text-accent text-xs font-sans font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Shuffle
                </button>
              </div>
            </div>
          )}

          {/* Empty state when "Still Learning Only" has 0 cards (all mastered!) */}
          {studyMode !== 'list' && studyCards.length === 0 && (
            <div className="bg-ui-card border border-ui-border rounded-2xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-serif font-bold italic text-text-primary">
                Every Verse Hidden in Your Heart
              </h3>
              <p className="text-sm text-text-secondary max-w-md mx-auto">
                You have marked all {activeDeck.cards.length} verses in this subject as mastered. Review the full deck anytime to keep them fresh.
              </p>
              <button
                type="button"
                onClick={() => setUnmasteredOnly(false)}
                className="px-5 py-2.5 rounded-xl bg-accent text-bg-primary text-xs font-sans font-bold uppercase tracking-wider cursor-pointer"
              >
                Show All {activeDeck.cards.length} Cards
              </button>
            </div>
          )}

          {/* ---- MODE A: FLIP CARDS ---- */}
          {studyMode === 'flip' && currentCard && (
            <div className="space-y-5">
              <div className="max-w-3xl mx-auto">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${currentCard.id}-${isFlipped ? 'back' : 'front'}`}
                    initial={{ opacity: 0, rotateX: isFlipped ? -12 : 12, y: 8 }}
                    animate={{ opacity: 1, rotateX: 0, y: 0 }}
                    exit={{ opacity: 0, rotateX: isFlipped ? 12 : -12, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className={`min-h-[360px] md:min-h-[400px] rounded-3xl border-2 p-7 md:p-10 flex flex-col justify-between shadow-lg transition-colors ${
                      isFlipped
                        ? 'bg-ui-card border-accent/50'
                        : 'bg-ui-card border-ui-border hover:border-accent/40'
                    }`}
                  >
                    {/* Card Top Metadata Line (Clean unboxed typography) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-ui-border/60">
                      <div className="flex items-center gap-2 text-xs font-sans text-text-secondary">
                        <span>
                          Card {currentIndex + 1} of {studyCards.length}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{currentCard.testament}</span>
                        <span aria-hidden="true">·</span>
                        <span>{isFlipped ? 'Answer Side' : 'Prompt Side'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-sans font-bold ${
                            currentCard.mastery === 'mastered'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : currentCard.mastery === 'reviewing'
                              ? 'text-accent'
                              : 'text-text-secondary'
                          }`}
                        >
                          {currentCard.mastery === 'mastered'
                            ? 'Hidden in Heart'
                            : currentCard.mastery === 'reviewing'
                            ? 'Almost There'
                            : 'Still Learning'}
                        </span>
                      </div>
                    </div>

                    {/* Card Center Content */}
                    {!isFlipped ? (
                      <div
                        onClick={() => setIsFlipped(true)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setIsFlipped(true);
                        }}
                        className="flex-1 flex flex-col items-center justify-center text-center py-8 px-2 cursor-pointer select-none space-y-5"
                      >
                        <p className="text-xs font-sans font-bold uppercase tracking-[0.18em] text-accent">
                          {activeDeck.subject}
                        </p>

                        {frontMode === 'reference' && (
                          <h3 className="text-4xl md:text-6xl font-serif font-bold italic text-text-primary tracking-tight">
                            {currentCard.reference}
                          </h3>
                        )}

                        {frontMode === 'cue' && (
                          <div className="space-y-3 max-w-xl">
                            <h3 className="text-2xl md:text-3xl font-serif font-bold italic text-text-primary leading-snug">
                              {currentCard.memoryCue}
                            </h3>
                            <p className="text-xs font-sans text-text-secondary">
                              Recall both the scripture reference and the verse from memory
                            </p>
                          </div>
                        )}

                        {frontMode === 'verse' && (
                          <blockquote className="text-xl md:text-2xl font-serif text-text-primary leading-relaxed max-w-2xl">
                            &ldquo;{currentCard.verseText}&rdquo;
                          </blockquote>
                        )}

                        {/* Optional Hint Reveal */}
                        {showHint && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 p-4 rounded-xl bg-ui-sidebar border border-ui-border max-w-lg text-left space-y-1.5"
                          >
                            {frontMode !== 'cue' && currentCard.memoryCue && (
                              <p className="text-xs font-sans text-text-primary">
                                <strong className="text-accent">Memory Cue:</strong> {currentCard.memoryCue}
                              </p>
                            )}
                            {currentCard.keyPhrase && (
                              <p className="text-xs font-sans text-text-secondary">
                                <strong className="text-text-primary">Key Phrase:</strong> &ldquo;{currentCard.keyPhrase}&rdquo;
                              </p>
                            )}
                            {frontMode === 'verse' && (
                              <p className="text-xs font-sans text-text-secondary">
                                <strong className="text-text-primary">Book:</strong> {currentCard.book} ({currentCard.testament})
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col justify-center py-6 space-y-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <h3 className="text-2xl md:text-3xl font-serif font-bold italic text-accent">
                              {currentCard.reference}
                            </h3>
                            <p className="text-xs font-sans text-text-secondary mt-0.5">
                              {currentCard.book} · {activeDeck.translation || 'KJV'}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleSpeakVerse(
                                `study-${currentCard.id}`,
                                currentCard.reference,
                                currentCard.verseText
                              )
                            }
                            className="px-3.5 py-2 rounded-xl bg-ui-sidebar hover:bg-accent/15 border border-ui-border text-text-primary hover:text-accent text-xs font-sans font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                          >
                            {speakingKey === `study-${currentCard.id}` ? (
                              <>
                                <Square className="w-3.5 h-3.5 fill-current text-accent" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-4 h-4 text-accent" />
                                Listen
                              </>
                            )}
                          </button>
                        </div>

                        <blockquote className="text-xl md:text-2xl font-serif text-text-primary leading-relaxed border-l-4 border-accent pl-5 py-1 select-text">
                          &ldquo;{currentCard.verseText}&rdquo;
                        </blockquote>

                        {currentCard.connection && (
                          <div className="p-4 rounded-xl bg-ui-sidebar/70 border border-ui-border">
                            <p className="text-xs font-sans text-text-primary leading-relaxed">
                              <strong className="text-accent">Connection to Subject:</strong>{' '}
                              {currentCard.connection}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Card Bottom Actions */}
                    <div className="pt-4 border-t border-ui-border/60 flex flex-wrap items-center justify-between gap-3">
                      {!isFlipped ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setShowHint((h) => !h)}
                            className="px-3.5 py-2 rounded-lg text-xs font-sans font-bold text-text-secondary hover:text-accent inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Lightbulb className="w-4 h-4" />
                            {showHint ? 'Hide Hint' : 'Show Memory Hint'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsFlipped(true)}
                            className="px-5 py-2.5 rounded-xl bg-accent text-bg-primary text-xs font-sans font-bold uppercase tracking-wider hover:opacity-90 transition-all inline-flex items-center gap-2 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            Flip Card (Space)
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setIsFlipped(false)}
                            className="px-3.5 py-2 rounded-lg text-xs font-sans font-bold text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            Show Front
                          </button>

                          {/* Mastery Rating Buttons */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-sans text-text-secondary mr-1 hidden sm:inline">
                              How well do you know it?
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRateCardMastery(currentCard.id, 'learning')}
                              className={`px-3 py-2 rounded-xl border text-xs font-sans font-bold transition-all cursor-pointer ${
                                currentCard.mastery === 'learning'
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300'
                                  : 'bg-ui-sidebar border-ui-border text-text-primary hover:border-amber-500/60'
                              }`}
                            >
                              Still Learning
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRateCardMastery(currentCard.id, 'reviewing')}
                              className={`px-3 py-2 rounded-xl border text-xs font-sans font-bold transition-all cursor-pointer ${
                                currentCard.mastery === 'reviewing'
                                  ? 'bg-accent/20 border-accent text-accent'
                                  : 'bg-ui-sidebar border-ui-border text-text-primary hover:border-accent/60'
                              }`}
                            >
                              Almost There
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRateCardMastery(currentCard.id, 'mastered')}
                              className={`px-3.5 py-2 rounded-xl border text-xs font-sans font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                                currentCard.mastery === 'mastered'
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white'
                              }`}
                            >
                              <Heart className="w-3.5 h-3.5 fill-current" />
                              Hidden in Heart
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Prev / Next Navigation Bar */}
                <div className="flex items-center justify-between gap-4 mt-5">
                  <button
                    type="button"
                    onClick={goToPrevCard}
                    disabled={studyCards.length <= 1}
                    className="px-4 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent/50 disabled:opacity-40 text-xs font-sans font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <p className="text-xs font-sans text-text-secondary">
                    {currentIndex + 1} / {studyCards.length} · Use ← / → and Space
                  </p>

                  <button
                    type="button"
                    onClick={goToNextCard}
                    disabled={studyCards.length <= 1}
                    className="px-4 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent/50 disabled:opacity-40 text-xs font-sans font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---- MODE B: HEART CHECK (RECITATION / CLOZE PRACTICE) ---- */}
          {studyMode === 'heart-check' && currentCard && (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="bg-ui-card border-2 border-ui-border rounded-3xl p-7 md:p-10 shadow-lg space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-ui-border/60">
                  <div>
                    <p className="text-xs font-sans text-text-secondary">
                      Card {currentIndex + 1} of {studyCards.length} · {currentCard.testament}
                    </p>
                    <h3 className="text-3xl font-serif font-bold italic text-accent mt-0.5">
                      {currentCard.reference}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleSpeakVerse(
                        `cloze-${currentCard.id}`,
                        currentCard.reference,
                        currentCard.verseText
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-ui-sidebar border border-ui-border hover:text-accent text-xs font-sans font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {speakingKey === `cloze-${currentCard.id}` ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current text-accent" />
                        Stop Audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4 text-accent" />
                        Hear Verse
                      </>
                    )}
                  </button>
                </div>

                {currentCard.memoryCue && (
                  <p className="text-xs font-sans text-text-secondary">
                    <strong className="text-text-primary">Prompt:</strong> {currentCard.memoryCue}
                  </p>
                )}

                <div className="p-6 rounded-2xl bg-bg-primary border border-ui-border">
                  <p className="text-xl md:text-2xl font-serif text-text-primary leading-relaxed tracking-wide">
                    {clozeLevel === 'initials'
                      ? makeFirstLetterCloze(currentCard.verseText)
                      : clozeLevel === 'keywords'
                      ? makeKeyWordCloze(currentCard.verseText)
                      : currentCard.verseText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setClozeLevel((lvl) => (lvl === 'revealed' ? 'initials' : 'revealed'))
                    }
                    className="px-4 py-2.5 rounded-xl bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent text-xs font-sans font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {clozeLevel === 'revealed' ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        Hide Words Again
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4 text-accent" />
                        Check My Recitation
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRateCardMastery(currentCard.id, 'learning')}
                      className="px-3.5 py-2 rounded-xl bg-ui-sidebar border border-ui-border text-text-primary hover:border-amber-500 text-xs font-sans font-bold cursor-pointer"
                    >
                      Needs Practice
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRateCardMastery(currentCard.id, 'mastered')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white hover:opacity-90 text-xs font-sans font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      Recited by Heart
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={goToPrevCard}
                  disabled={studyCards.length <= 1}
                  className="px-4 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent/50 disabled:opacity-40 text-xs font-sans font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <span className="text-xs font-sans text-text-secondary">
                  {currentIndex + 1} / {studyCards.length}
                </span>
                <button
                  type="button"
                  onClick={goToNextCard}
                  disabled={studyCards.length <= 1}
                  className="px-4 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent/50 disabled:opacity-40 text-xs font-sans font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ---- MODE C: ALL CARDS LIST & MANAGEMENT ---- */}
          {studyMode === 'list' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-sans text-text-secondary">
                  All {activeDeck.cards.length} Cue Cards under <strong className="text-text-primary">{activeDeck.subject}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddCustomVerse((v) => !v)}
                  className="px-3.5 py-2 rounded-xl bg-ui-card border border-ui-border hover:border-accent text-xs font-sans font-bold text-text-primary inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-accent" />
                  Add Verse to Deck
                </button>
              </div>

              <AnimatePresence>
                {showAddCustomVerse && (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={handleAddCustomCardToDeck}
                    className="bg-ui-card border border-ui-border rounded-2xl p-5 space-y-3 overflow-hidden"
                  >
                    <h3 className="text-base font-serif font-bold italic text-text-primary">
                      Add a Verse to &ldquo;{activeDeck.subject}&rdquo;
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={customRef}
                        onChange={(e) => setCustomRef(e.target.value)}
                        placeholder="Scripture Reference (e.g., Colossians 2:9)"
                        className="px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans"
                      />
                      <select
                        value={customTestament}
                        onChange={(e) => setCustomTestament(e.target.value as CueCardTestament)}
                        className="px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans font-semibold"
                      >
                        <option value="Old Testament">Old Testament</option>
                        <option value="New Testament">New Testament</option>
                        <option value="Ethiopian Canon">Ethiopian Canon</option>
                      </select>
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                      placeholder="Full verse text..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans"
                    />
                    <input
                      type="text"
                      value={customCue}
                      onChange={(e) => setCustomCue(e.target.value)}
                      placeholder="Optional memory cue question..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-bg-primary border border-ui-border text-text-primary text-xs font-sans"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddCustomVerse(false)}
                        className="px-4 py-2 rounded-lg text-xs font-sans font-semibold text-text-secondary cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-accent text-bg-primary text-xs font-sans font-bold cursor-pointer"
                      >
                        Add Cue Card
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              <div className="space-y-3">
                {activeDeck.cards.map((card, index) => {
                  const audioKey = `list-${card.id}`;
                  return (
                    <div
                      key={card.id}
                      className="bg-ui-card border border-ui-border rounded-2xl p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xl font-serif font-bold italic text-text-primary">
                            {index + 1}. {card.reference}
                          </h4>
                          <div className="flex items-center gap-2 text-xs font-sans text-text-secondary">
                            <span>{card.testament}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                card.mastery === 'mastered'
                                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                  : ''
                              }
                            >
                              {card.mastery === 'mastered'
                                ? 'Hidden in Heart'
                                : card.mastery === 'reviewing'
                                ? 'Almost There'
                                : 'Still Learning'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSpeakVerse(audioKey, card.reference, card.verseText)}
                            className="p-2 rounded-lg bg-ui-sidebar hover:bg-accent/15 text-text-secondary hover:text-accent cursor-pointer"
                            title="Listen aloud"
                          >
                            {speakingKey === audioKey ? (
                              <Square className="w-3.5 h-3.5 fill-current text-accent" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleRateCardMastery(
                                card.id,
                                card.mastery === 'mastered' ? 'learning' : 'mastered',
                                false
                              )
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold cursor-pointer transition-colors ${
                              card.mastery === 'mastered'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-ui-sidebar text-text-primary hover:text-emerald-600'
                            }`}
                          >
                            {card.mastery === 'mastered' ? 'Mastered ✓' : 'Mark Mastered'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCardFromDeck(card.id)}
                            className="p-2 rounded-lg text-text-secondary hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                            title="Remove card from deck"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <blockquote className="text-base font-serif text-text-primary leading-relaxed border-l-2 border-accent/40 pl-4">
                        &ldquo;{card.verseText}&rdquo;
                      </blockquote>

                      {card.connection && (
                        <p className="text-xs font-sans text-text-secondary">{card.connection}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
