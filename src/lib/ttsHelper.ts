import { UserProfile } from '../types';
import { fetchScholarAudioBlob, isScholarTtsAuthBlocked } from '../services/geminiService';
import { isFemalePreset } from './scholarVoices';

export interface ScholarSpeechState {
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  percent: number;
  text: string;
  currentChunkIndex: number;
  totalChunks: number;
}

let currentAudio: HTMLAudioElement | null = null;
let sharedAudioContext: AudioContext | null = null;
let currentBufferSource: AudioBufferSourceNode | null = null;
let currentBufferStartedAt = 0;
let currentBufferOffset = 0;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let activePlaybackId = 0;

type ProgressSubscriber = (state: ScholarSpeechState) => void;
const progressSubscribers = new Set<ProgressSubscriber>();

interface ChunkAudioData {
  wavBlob: Blob;
  audioUrl: string;
  duration: number;
}

interface ActiveSession {
  playbackId: number;
  rawText: string;
  personaName: string;
  gender: 'male' | 'female';
  isBrowserFallback: boolean;
  usingWebAudio: boolean;
  chunks: string[];
  chunkDurations: number[];
  chunkPromises: Map<number, Promise<ChunkAudioData | null>>;
  currentChunkIndex: number;
  isPaused: boolean;
  isPlaying: boolean;
  unlockedAudio?: HTMLAudioElement | null;
  progressInterval?: any;
  options?: {
    gender?: 'male' | 'female' | 'auto';
    profile?: UserProfile | null;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
    onProgress?: (state: ScholarSpeechState) => void;
  };
}

let activeSession: ActiveSession | null = null;

function createValidSilentWavUrl(): string {
  // 20ms of valid 8kHz mono 16-bit PCM silence (320 bytes of PCM data, NOT 0 bytes)
  const sampleRate = 8000;
  const numSamples = 160;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  view.setUint32(0, 0x52494646, false); // RIFF
  view.setUint32(4, 36 + dataSize, true);
  view.setUint32(8, 0x57415645, false); // WAVE
  view.setUint32(12, 0x666d7420, false); // fmt 
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461, false); // data
  view.setUint32(40, dataSize, true);
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

let cachedSilentWavUrl: string | null = null;
function getSilentWavUrl(): string {
  if (!cachedSilentWavUrl && typeof URL !== 'undefined') {
    cachedSilentWavUrl = createValidSilentWavUrl();
  }
  return cachedSilentWavUrl || '';
}

function getOrUnlockAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === 'suspended') {
      sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function stopCurrentWebAudioSource() {
  if (currentBufferSource) {
    try {
      currentBufferSource.onended = null;
      currentBufferSource.stop();
      currentBufferSource.disconnect();
    } catch (_) {}
    currentBufferSource = null;
  }
}

async function parseWavDurationSeconds(wavBlob: Blob): Promise<number> {
  try {
    const headerSlice = wavBlob.slice(0, 64);
    const ab = await headerSlice.arrayBuffer();
    if (ab.byteLength >= 44) {
      const view = new DataView(ab);
      const riff = view.getUint32(0, false);
      const wave = view.getUint32(8, false);
      if (riff === 0x52494646 && wave === 0x57415645) {
        const byteRate = view.getUint32(28, true);
        const dataTag = view.getUint32(36, false);
        const dataSize = dataTag === 0x64617461 ? view.getUint32(40, true) : Math.max(0, wavBlob.size - 44);
        if (byteRate > 0 && dataSize > 0) {
          return Math.max(0.5, dataSize / byteRate);
        }
      }
    }
  } catch (_) {}
  return Math.max(0.5, (wavBlob.size - 44) / 48000);
}

export function subscribeScholarSpeechProgress(subscriber: ProgressSubscriber): () => void {
  progressSubscribers.add(subscriber);
  if (activeSession) {
    subscriber(getCurrentProgressState());
  } else {
    subscriber({
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      duration: 0,
      percent: 0,
      text: '',
      currentChunkIndex: 0,
      totalChunks: 0
    });
  }
  return () => {
    progressSubscribers.delete(subscriber);
  };
}

function notifySubscribers(state: ScholarSpeechState) {
  for (const sub of progressSubscribers) {
    try {
      sub(state);
    } catch (e) {
      console.warn('Error in progress subscriber:', e);
    }
  }
  activeSession?.options?.onProgress?.(state);
}

function getCurrentProgressState(): ScholarSpeechState {
  if (!activeSession) {
    return {
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      duration: 0,
      percent: 0,
      text: '',
      currentChunkIndex: 0,
      totalChunks: 0
    };
  }

  let elapsed = 0;
  for (let i = 0; i < activeSession.currentChunkIndex; i++) {
    elapsed += activeSession.chunkDurations[i] || 0;
  }

  if (activeSession.usingWebAudio && sharedAudioContext) {
    if (activeSession.isPaused) {
      elapsed += currentBufferOffset;
    } else if (currentBufferSource) {
      elapsed += Math.max(0, sharedAudioContext.currentTime - currentBufferStartedAt + currentBufferOffset);
    }
  } else if (currentAudio && !isNaN(currentAudio.currentTime) && currentAudio.src && currentAudio.src !== getSilentWavUrl()) {
    elapsed += currentAudio.currentTime;
  }

  let totalDuration = 0;
  for (const d of activeSession.chunkDurations) {
    totalDuration += d || 0;
  }
  if (totalDuration < elapsed) totalDuration = elapsed;

  let percent = totalDuration > 0 ? Math.min(100, Math.max(0, (elapsed / totalDuration) * 100)) : 0;
  if (activeSession.currentChunkIndex < activeSession.chunks.length - 1) {
    percent = Math.min(88, percent);
  }

  return {
    isPlaying: activeSession.isPlaying,
    isPaused: activeSession.isPaused,
    currentTime: Math.round(elapsed * 10) / 10,
    duration: Math.round(totalDuration * 10) / 10,
    percent: Math.round(percent * 10) / 10,
    text: activeSession.rawText,
    currentChunkIndex: activeSession.currentChunkIndex,
    totalChunks: activeSession.chunks.length
  };
}

export function getBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

function clearInternalPlaybackState(notifyStopped = true) {
  activePlaybackId++;
  if (activeSession) {
    if (activeSession.progressInterval) {
      clearInterval(activeSession.progressInterval);
    }
    const promisesToClean = Array.from(activeSession.chunkPromises.values());
    promisesToClean.forEach((p) => {
      p.then((res) => {
        if (res?.audioUrl) {
          try {
            URL.revokeObjectURL(res.audioUrl);
          } catch (_) {}
        }
      }).catch(() => {});
    });
    activeSession = null;
  }

  stopCurrentWebAudioSource();
  currentBufferOffset = 0;
  currentBufferStartedAt = 0;

  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch (e) {
      console.warn('Error stopping audio playback:', e);
    }
    currentAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (currentUtterance) {
        currentUtterance.onstart = null;
        currentUtterance.onend = null;
        currentUtterance.onerror = null;
      }
      window.speechSynthesis.cancel();
    } catch (e) {
      console.warn('Error stopping synthesis:', e);
    }
  }
  currentUtterance = null;

  if (notifyStopped) {
    notifySubscribers({
      isPlaying: false,
      isPaused: false,
      currentTime: 0,
      duration: 0,
      percent: 0,
      text: '',
      currentChunkIndex: 0,
      totalChunks: 0
    });
  }
}

export function stopScholarSpeech() {
  clearInternalPlaybackState(true);
}

export function pauseScholarSpeech() {
  if (activeSession) {
    activeSession.isPaused = true;
    if (activeSession.usingWebAudio && sharedAudioContext && currentBufferSource) {
      currentBufferOffset = Math.max(
        0,
        sharedAudioContext.currentTime - currentBufferStartedAt + currentBufferOffset
      );
      stopCurrentWebAudioSource();
    }
  }
  if (currentAudio && !activeSession?.usingWebAudio) {
    try {
      currentAudio.pause();
    } catch (e) {
      console.warn('Error pausing audio:', e);
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.pause();
    } catch (e) {
      console.warn('Error pausing synthesis:', e);
    }
  }
  notifySubscribers(getCurrentProgressState());
}

export function resumeScholarSpeech() {
  if (!activeSession) return;
  activeSession.isPaused = false;

  if (activeSession.usingWebAudio) {
    playScholarChunk(activeSession.currentChunkIndex, currentBufferOffset);
  } else if (currentAudio) {
    currentAudio.play().catch((err) => {
      console.warn('Error resuming HTMLAudio, retrying chunk:', err);
      if (activeSession) {
        playScholarChunk(activeSession.currentChunkIndex, currentAudio?.currentTime || 0);
      }
    });
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window && activeSession.isBrowserFallback) {
    try {
      window.speechSynthesis.resume();
    } catch (e) {
      console.warn('Error resuming synthesis:', e);
    }
  }
  notifySubscribers(getCurrentProgressState());
}

export function rewindScholarSpeech(seconds = 10) {
  if (!activeSession) return;
  const current = getCurrentProgressState();
  const targetTime = Math.max(0, current.currentTime - seconds);
  seekScholarSpeech(targetTime);
}

export function fastForwardScholarSpeech(seconds = 10) {
  if (!activeSession) return;
  const current = getCurrentProgressState();
  const targetTime = Math.min(current.duration, current.currentTime + seconds);
  seekScholarSpeech(targetTime);
}

export function seekScholarSpeech(targetTimeSeconds: number) {
  if (!activeSession) return;

  if (activeSession.isBrowserFallback) {
    const totalChunks = activeSession.chunks.length;
    const totalEstDuration = activeSession.chunkDurations.reduce((a, b) => a + b, 0) || 1;
    const targetRatio = Math.max(0, Math.min(1, targetTimeSeconds / totalEstDuration));
    const targetIndex = Math.min(totalChunks - 1, Math.floor(targetRatio * totalChunks));

    activeSession.currentChunkIndex = targetIndex;
    const remainingText = activeSession.chunks.slice(targetIndex).join(' ');

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      speakWithBrowserFallback(remainingText, activeSession.personaName, activeSession.gender, activeSession.playbackId, {
        onStart: activeSession.options?.onStart,
        onEnd: activeSession.options?.onEnd,
        onError: activeSession.options?.onError
      });
    }
    return;
  }

  let accumulated = 0;
  let targetChunk = 0;
  let offsetInChunk = 0;

  for (let i = 0; i < activeSession.chunks.length; i++) {
    const chunkDur = activeSession.chunkDurations[i] || 3;
    if (accumulated + chunkDur >= targetTimeSeconds || i === activeSession.chunks.length - 1) {
      targetChunk = i;
      offsetInChunk = Math.max(0, targetTimeSeconds - accumulated);
      break;
    }
    accumulated += chunkDur;
  }

  if (targetChunk === activeSession.currentChunkIndex && currentAudio && !activeSession.usingWebAudio) {
    try {
      currentAudio.currentTime = Math.min(offsetInChunk, currentAudio.duration || offsetInChunk);
      if (!activeSession.isPaused && currentAudio.paused) {
        currentAudio.play().catch(() => {});
      }
    } catch (e) {
      console.warn('Seek within current chunk failed:', e);
    }
    notifySubscribers(getCurrentProgressState());
  } else {
    activeSession.currentChunkIndex = targetChunk;
    playScholarChunk(targetChunk, offsetInChunk);
  }
}

function cleanTtsString(text: string): string {
  return text
    .replace(/\bSpeak clearly and reverently (?:like|as|in the style of)?\s*[^:.\n]*[:.]?\s*/gi, '')
    .replace(/\bSpeak (?:clearly|reverently|solemnly)\b[^:.\n]*[:.]\s*/gi, '')
    .replace(/\[?\s*Speak clearly and reverently[^\]\n]*\]?:?\s*/gi, '')
    .replace(/\*+/g, '')
    .replace(/#+/g, '')
    .replace(/`+/g, '')
    .replace(/_+/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitTextIntoChunks(text: string, firstChunkMax = 180, standardMax = 320): string[] {
  const clean = cleanTtsString(text);
  if (!clean) return [];

  const sentences = clean.match(/[^.!?\n]+[.!?\n]+/g) || [clean];
  const chunks: string[] = [];
  let currentChunk = '';
  let maxLen = firstChunkMax;

  for (const sentence of sentences) {
    const cleanSentence = cleanTtsString(sentence);
    if (!cleanSentence) continue;

    if ((currentChunk + ' ' + cleanSentence).length > maxLen && currentChunk.trim()) {
      chunks.push(currentChunk.trim());
      currentChunk = cleanSentence;
      maxLen = standardMax;
    } else {
      currentChunk = currentChunk ? `${currentChunk} ${cleanSentence}` : cleanSentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

function speakWithBrowserFallback(
  text: string,
  personaName: string,
  gender: 'male' | 'female',
  playbackId: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
  }
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.('Speech synthesis not supported in this browser.');
    return;
  }

  const cleanText = cleanTtsString(text);
  if (!cleanText) {
    options?.onEnd?.();
    return;
  }

  let didCancel = false;
  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      didCancel = true;
    }
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch (_) {}

  const utterance = new SpeechSynthesisUtterance(cleanText);
  currentUtterance = utterance;

  const voices = window.speechSynthesis.getVoices();
  const lowerName = personaName.toLowerCase();

  if (gender === 'male') {
    if (lowerName.includes('osteen')) {
      utterance.pitch = 1.12;
      utterance.rate = 1.04;
    } else if (lowerName.includes('spurgeon')) {
      utterance.pitch = 0.7;
      utterance.rate = 0.86;
    } else if (lowerName.includes('lewis')) {
      utterance.pitch = 0.84;
      utterance.rate = 0.9;
    } else if (lowerName.includes('luther')) {
      utterance.pitch = 0.72;
      utterance.rate = 0.96;
    } else if (lowerName.includes('keller')) {
      utterance.pitch = 0.88;
      utterance.rate = 0.93;
    } else if (lowerName.includes('graham')) {
      utterance.pitch = 0.82;
      utterance.rate = 1.02;
    } else if (lowerName.includes('wilson') || lowerName.includes('asher')) {
      utterance.pitch = 0.75;
      utterance.rate = 0.88;
    } else {
      utterance.pitch = 0.85;
      utterance.rate = 0.95;
    }

    const maleVoice = voices.find((v) =>
      /male|david|george|james|daniel|alex|google us english|en-us/i.test(v.name)
    );
    if (maleVoice) utterance.voice = maleVoice;
  } else {
    if (lowerName.includes('oprah') || lowerName.includes('winfrey')) {
      utterance.pitch = 0.92;
      utterance.rate = 0.9;
    } else if (lowerName.includes('moore')) {
      utterance.pitch = 1.18;
      utterance.rate = 1.05;
    } else if (lowerName.includes('meyer')) {
      utterance.pitch = 1.08;
      utterance.rate = 1.02;
    } else if (lowerName.includes('shirer')) {
      utterance.pitch = 1.12;
      utterance.rate = 1.0;
    } else if (lowerName.includes('arthur')) {
      utterance.pitch = 0.98;
      utterance.rate = 0.88;
    } else if (lowerName.includes('ten boom') || lowerName.includes('corrie')) {
      utterance.pitch = 1.02;
      utterance.rate = 0.84;
    } else {
      utterance.pitch = 1.05;
      utterance.rate = 0.95;
    }

    const femaleVoice = voices.find((v) =>
      /female|zira|samantha|karen|victoria|fiona|google us english female/i.test(v.name)
    );
    if (femaleVoice) utterance.voice = femaleVoice;
  }

  let keepAliveInterval: any = null;

  utterance.onstart = () => {
    if (playbackId !== activePlaybackId) return;
    if (activeSession) {
      activeSession.isPlaying = true;
      activeSession.isPaused = false;
    }
    keepAliveInterval = setInterval(() => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      } else if (keepAliveInterval) {
        clearInterval(keepAliveInterval);
      }
    }, 10000);
    options?.onStart?.();
    notifySubscribers(getCurrentProgressState());
  };

  utterance.onend = () => {
    if (keepAliveInterval) clearInterval(keepAliveInterval);
    if (playbackId !== activePlaybackId) return;
    currentUtterance = null;
    if (activeSession) {
      activeSession.isPlaying = false;
      activeSession.isPaused = false;
      activeSession.currentChunkIndex = activeSession.chunks.length;
    }
    options?.onEnd?.();
    notifySubscribers(getCurrentProgressState());
  };

  utterance.onerror = (e) => {
    if (keepAliveInterval) clearInterval(keepAliveInterval);
    if (playbackId !== activePlaybackId) return;
    console.warn(`Browser speech synthesis notice (${personaName}):`, e);
    currentUtterance = null;
    if (activeSession) {
      activeSession.isPlaying = false;
      activeSession.isPaused = false;
    }
    options?.onError?.(e);
    notifySubscribers(getCurrentProgressState());
  };

  const triggerSpeak = () => {
    if (playbackId !== activePlaybackId) return;
    try {
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Browser speechSynthesis.speak error:', err);
      options?.onError?.(err);
    }
  };

  if (didCancel) {
    // Avoid Chromium race where speak() immediately after cancel() is silently dropped
    setTimeout(triggerSpeak, 60);
  } else {
    triggerSpeak();
  }
}

function fetchSessionChunk(session: ActiveSession, index: number): Promise<ChunkAudioData | null> {
  if (index >= session.chunks.length) return Promise.resolve(null);
  if (!session.chunkPromises.has(index)) {
    const thisPlaybackId = session.playbackId;
    const promise = (async () => {
      try {
        let wavBlob = await fetchScholarAudioBlob(session.chunks[index], session.personaName, session.gender);
        if (!wavBlob && !isScholarTtsAuthBlocked()) {
          await new Promise((r) => setTimeout(r, 400));
          if (activePlaybackId !== thisPlaybackId) return null;
          wavBlob = await fetchScholarAudioBlob(session.chunks[index], session.personaName, session.gender);
        }
        if (activePlaybackId !== thisPlaybackId || !wavBlob) return null;
        const duration = await parseWavDurationSeconds(wavBlob);
        const audioUrl = URL.createObjectURL(wavBlob);
        session.chunkDurations[index] = duration;
        return { wavBlob, audioUrl, duration };
      } catch (e) {
        console.warn(`Notice generating audio chunk ${index}:`, e);
        return null;
      }
    })();
    session.chunkPromises.set(index, promise);
  }
  return session.chunkPromises.get(index)!;
}

async function playViaWebAudio(
  session: ActiveSession,
  chunkData: ChunkAudioData,
  index: number,
  startTime: number
): Promise<boolean> {
  const ctx = getOrUnlockAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const arrayBuffer = await chunkData.wavBlob.arrayBuffer();
    if (activePlaybackId !== session.playbackId) return true;

    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    if (activePlaybackId !== session.playbackId) return true;

    stopCurrentWebAudioSource();

    session.usingWebAudio = true;
    session.chunkDurations[index] = audioBuffer.duration || chunkData.duration;

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const safeOffset = Math.min(Math.max(0, startTime), Math.max(0, audioBuffer.duration - 0.05));
    currentBufferSource = source;
    currentBufferOffset = safeOffset;
    currentBufferStartedAt = ctx.currentTime;

    source.onended = () => {
      if (activePlaybackId !== session.playbackId) return;
      if (session.isPaused) return;
      currentBufferSource = null;
      currentBufferOffset = 0;
      session.currentChunkIndex = index + 1;
      playScholarChunk(index + 1, 0);
    };

    source.start(0, safeOffset);
    session.isPlaying = true;
    notifySubscribers(getCurrentProgressState());
    return true;
  } catch (err) {
    console.warn(`Web Audio playback failed on chunk ${index}:`, err);
    return false;
  }
}

async function playScholarChunk(index: number, startTime = 0) {
  const session = activeSession;
  if (!session || session.playbackId !== activePlaybackId) return;

  if (index >= session.chunks.length) {
    session.isPlaying = false;
    session.isPaused = false;
    session.currentChunkIndex = session.chunks.length;
    session.options?.onEnd?.();
    notifySubscribers(getCurrentProgressState());
    return;
  }

  try {
    // Fetch current chunk FIRST so playback starts immediately without burst rate-limiting
    const chunkData = await fetchSessionChunk(session, index);

    if (activePlaybackId !== session.playbackId) {
      if (chunkData?.audioUrl) URL.revokeObjectURL(chunkData.audioUrl);
      return;
    }

    if (!chunkData) {
      const remainingText = session.chunks.slice(index).join(' ');
      session.isBrowserFallback = true;
      speakWithBrowserFallback(remainingText, session.personaName, session.gender, session.playbackId, session.options);
      return;
    }

    // Single lookahead prefetch once current chunk is ready (gapless playback without burst throttling)
    if (index + 1 < session.chunks.length) {
      fetchSessionChunk(session, index + 1);
    }

    if (session.isPaused) {
      notifySubscribers(getCurrentProgressState());
      return;
    }

    // If this session already switched to Web Audio (e.g., iframe/Safari autoplay unlock), keep using it
    if (session.usingWebAudio) {
      const ok = await playViaWebAudio(session, chunkData, index, startTime);
      if (ok) return;
    }

    // Try HTMLAudioElement first (reusing the user-gesture-unlocked element)
    let audio = session.unlockedAudio;
    if (!audio) {
      audio = new Audio();
      session.unlockedAudio = audio;
    }
    currentAudio = audio;

    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.src = chunkData.audioUrl;
    audio.load();

    if (startTime > 0) {
      try {
        audio.currentTime = startTime;
      } catch (_) {}
    }

    audio.onended = () => {
      if (activePlaybackId !== session.playbackId) return;
      session.currentChunkIndex = index + 1;
      playScholarChunk(index + 1, 0);
    };

    audio.onerror = async (e) => {
      if (activePlaybackId !== session.playbackId) return;
      console.warn(`HTMLAudio error on chunk ${index}, switching to Web Audio:`, e);
      const webAudioOk = await playViaWebAudio(session, chunkData, index, startTime);
      if (!webAudioOk && activePlaybackId === session.playbackId) {
        const remainingText = session.chunks.slice(index).join(' ');
        session.isBrowserFallback = true;
        speakWithBrowserFallback(remainingText, session.personaName, session.gender, session.playbackId, session.options);
      }
    };

    try {
      await audio.play();
      if (activePlaybackId !== session.playbackId) return;
      session.isPlaying = true;
      notifySubscribers(getCurrentProgressState());
    } catch (playErr) {
      if (activePlaybackId !== session.playbackId) return;
      console.warn(`HTMLAudio play() blocked/failed on chunk ${index}, using gesture-unlocked Web Audio:`, playErr);
      const webAudioOk = await playViaWebAudio(session, chunkData, index, startTime);
      if (!webAudioOk && activePlaybackId === session.playbackId) {
        const remainingText = session.chunks.slice(index).join(' ');
        session.isBrowserFallback = true;
        speakWithBrowserFallback(remainingText, session.personaName, session.gender, session.playbackId, session.options);
      }
    }
  } catch (err) {
    console.warn(`Gemini TTS playback error on chunk ${index}:`, err);
    if (activePlaybackId !== session.playbackId) return;
    const remainingText = session.chunks.slice(index).join(' ');
    session.isBrowserFallback = true;
    speakWithBrowserFallback(remainingText, session.personaName, session.gender, session.playbackId, session.options);
  }
}

export function speakWithScholarVoice(
  text: string,
  options?: {
    gender?: 'male' | 'female' | 'auto';
    profile?: UserProfile | null;
    voiceName?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
    onProgress?: (state: ScholarSpeechState) => void;
  }
) {
  // Clear previous playback silently so subscribers don't prematurely reset the new session UI
  clearInternalPlaybackState(false);

  if (!text || !text.trim()) return;

  const profile = options?.profile;
  let activeGender = options?.gender || profile?.activeScholarGender;

  if (options?.voiceName && !options?.gender) {
    activeGender = isFemalePreset(options.voiceName) ? 'female' : 'male';
  } else if (!activeGender || activeGender === 'auto') {
    activeGender = 'male';
  }

  const genderToUse: 'male' | 'female' = activeGender === 'female' ? 'female' : 'male';

  const maleVoiceName = profile?.maleScholarVoice || 'Joel Osteen';
  const femaleVoiceName = profile?.femaleScholarVoice || 'Oprah Winfrey';
  const personaName = options?.voiceName || (genderToUse === 'male' ? maleVoiceName : femaleVoiceName);

  const chunks = splitTextIntoChunks(text, 180, 320);
  if (chunks.length === 0) return;

  const thisPlaybackId = activePlaybackId;
  const initialDurations = chunks.map((c) => Math.max(3.0, c.length / 12));

  // Synchronously unlock BOTH Web Audio AudioContext AND HTMLAudioElement inside the user click gesture!
  getOrUnlockAudioContext();

  const unlockedAudio = new Audio();
  const silentUrl = getSilentWavUrl();
  if (silentUrl) {
    unlockedAudio.src = silentUrl;
    unlockedAudio.volume = 1.0;
    const silentPromise = unlockedAudio.play();
    if (silentPromise !== undefined) {
      silentPromise.catch(() => {});
    }
  }
  currentAudio = unlockedAudio;

  // Warm up browser speech synthesis voices synchronously inside the click gesture
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch (_) {}
  }

  const session: ActiveSession = {
    playbackId: thisPlaybackId,
    rawText: text,
    personaName,
    gender: genderToUse,
    isBrowserFallback: profile?.scholarsVoicesEnabled === false || isScholarTtsAuthBlocked(),
    usingWebAudio: false,
    chunks,
    chunkDurations: initialDurations,
    chunkPromises: new Map(),
    currentChunkIndex: 0,
    isPaused: false,
    isPlaying: true,
    unlockedAudio,
    options
  };

  session.progressInterval = setInterval(() => {
    if (activeSession && activeSession.playbackId === thisPlaybackId && activeSession.isPlaying && !activeSession.isPaused) {
      notifySubscribers(getCurrentProgressState());
    }
  }, 250);

  activeSession = session;
  options?.onStart?.();
  notifySubscribers(getCurrentProgressState());

  if (session.isBrowserFallback) {
    speakWithBrowserFallback(text, personaName, genderToUse, thisPlaybackId, options);
    return;
  }

  playScholarChunk(0, 0);
}
