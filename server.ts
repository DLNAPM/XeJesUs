import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { GoogleGenAI, Type, Modality, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Disable ETags completely to prevent 304 Not Modified empty-body issues in browser fetch
app.set('etag', false);
app.disable('x-powered-by');

// Global CORS & OPTIONS preflight handler for iframe / preview support
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Cache-Control');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Cache-busting middleware for all API routes to ensure fresh JSON / Audio streams
app.use('/api', (_req, res, next) => {
  res.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.header('Pragma', 'no-cache');
  res.header('Expires', '0');
  res.header('Surrogate-Control', 'no-store');
  next();
});

// Favicon explicit route to prevent 404s on browser requests
app.get('/favicon.ico', (_req, res) => {
  const icoPath = path.resolve(__dirname, 'public', 'favicon.ico');
  if (fs.existsSync(icoPath)) {
    res.setHeader('Content-Type', 'image/x-icon');
    return res.sendFile(icoPath);
  }
  res.sendStatus(204);
});

app.get('/favicon.svg', (_req, res) => {
  const svgPath = path.resolve(__dirname, 'public', 'favicon.svg');
  if (fs.existsSync(svgPath)) {
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.sendFile(svgPath);
  }
  res.sendStatus(204);
});

// Secure image proxy for authentic archaeological and historical imagery (Wikimedia Commons, etc.)
app.get('/api/image-proxy', async (req, res) => {
  const imageUrl = req.query.url as string;
  if (!imageUrl) {
    return res.status(400).send('Missing url parameter');
  }
  try {
    const fetchRes = await fetch(imageUrl, {
      headers: {
        'User-Agent': 'XeJesUs-Biblical-Study/1.0 (academic study tool; contact@xejesus.app)',
        'Accept': 'image/*,*/*'
      }
    });
    if (!fetchRes.ok) {
      return res.redirect(imageUrl);
    }
    const contentType = fetchRes.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const arrayBuffer = await fetchRes.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err: any) {
    console.warn('Image proxy fallback redirect for', imageUrl, err?.message);
    res.redirect(imageUrl);
  }
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Shared Gemini instance on the server (v1beta required for TTS speechConfig/speechMetadata & latest models)
function getAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Parse Google GenAI error messages (which often arrive as JSON-encoded strings)
// and detect non-retryable API key / service account authentication failures.
function parseGeminiError(err: any): { status: number; message: string; isAuthError: boolean } {
  const rawMessage = String(err?.message || err || 'Unknown Gemini API error');
  let status = Number(err?.status || err?.code || 0);
  let extractedMessage = rawMessage;
  let errorReason = '';

  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error) {
      if (parsed.error.code && !status) status = Number(parsed.error.code);
      if (parsed.error.message) extractedMessage = String(parsed.error.message);
      if (Array.isArray(parsed.error.details)) {
        const info = parsed.error.details.find((d: any) => d?.reason);
        if (info?.reason) errorReason = String(info.reason);
      }
    }
  } catch {
    // Raw message is plain text
  }

  const combined = `${extractedMessage} ${errorReason} ${rawMessage}`.toLowerCase();
  const isAuthError =
    status === 401 ||
    status === 403 ||
    combined.includes('unauthenticated') ||
    combined.includes('api_key_invalid') ||
    combined.includes('api key not valid') ||
    combined.includes('account_state_invalid') ||
    combined.includes('bound service account is deleted or disabled') ||
    combined.includes('permission_denied');

  if (isAuthError) {
    return {
      status: status === 403 ? 403 : 401,
      isAuthError: true,
      message: `Gemini API key error (${status || 401}): ${extractedMessage}. Please update GEMINI_API_KEY on the server with an active Google AI Studio API key.`,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    isAuthError: false,
    message: extractedMessage,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err: any = new Error(`${label} timed out after ${ms}ms`);
      err.status = 504;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

// Helper to execute generation with automatic multi-tier resilience fallback
async function generateWithFallback(options: {
  contents: any;
  config?: any;
  preferredModel?: string;
}) {
  const ai = getAi();
  const primaryModel = options.preferredModel || 'gemini-4-hydrogen';
  const fallbackModel = 'gemini-3.1-flash-lite';

  try {
    return await withTimeout(
      ai.models.generateContent({
        model: primaryModel,
        contents: options.contents,
        config: options.config,
      }),
      18000,
      primaryModel
    );
  } catch (err: any) {
    const parsed1 = parseGeminiError(err);
    if (parsed1.isAuthError) {
      const authErr: any = new Error(parsed1.message);
      authErr.status = parsed1.status;
      throw authErr;
    }
    console.warn(`Primary generation with ${primaryModel} failed: ${parsed1.message.slice(0, 150)}`);

    // Tier 2: Try fallback model (gemini-3.1-flash-lite) with tools & thinkingConfig stripped
    try {
      const fallbackConfig = options.config ? { ...options.config } : undefined;
      if (fallbackConfig) {
        if (fallbackConfig.tools) delete fallbackConfig.tools;
        if (fallbackConfig.thinkingConfig) delete fallbackConfig.thinkingConfig;
      }

      return await withTimeout(
        ai.models.generateContent({
          model: fallbackModel,
          contents: options.contents,
          config: fallbackConfig,
        }),
        15000,
        fallbackModel
      );
    } catch (err2: any) {
      const parsed2 = parseGeminiError(err2);
      if (parsed2.isAuthError) {
        const authErr: any = new Error(parsed2.message);
        authErr.status = parsed2.status;
        throw authErr;
      }
      console.warn(`Fallback generation with ${fallbackModel} failed: ${parsed2.message.slice(0, 150)}`);

      // Tier 3: Simplest configuration fallback without responseSchema
      return await withTimeout(
        ai.models.generateContent({
          model: fallbackModel,
          contents: options.contents,
        }),
        15000,
        `${fallbackModel}-simple`
      );
    }
  }
}

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    hasKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// Server Version Endpoint (Used by client to detect latest released code)
const SERVER_APP_VERSION = process.env.APP_VERSION || 'v2.7.0';
const SERVER_RELEASE_TITLE = "Sacred Scholar Upgrade & Dynamic Version Tracking";
const SERVER_RELEASE_NOTES = [
  "Dynamic Code Version & Upgrade Detector with interactive pilgrim upgrade modal",
  "Enhanced PDF Exegesis Export engine with full legacy color parsing and high-res rendering",
  "Scholar Voice AI selector with instant audio playback for saved theological chat sessions",
  "Guest Mode Read-Only Test Drive with guided Sanctuary access for sacred exegeses",
  "Extended Ge'ez biblical canon references to Asher Wilson's 81-book Ethiopian Orthodox canon"
];
const SERVER_RELEASE_DATE = "April 2026";
const CANONICAL_APP_URL = "https://xejesus-app.onrender.com";

app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json({
    version: SERVER_APP_VERSION,
    releaseDate: SERVER_RELEASE_DATE,
    releaseTitle: SERVER_RELEASE_TITLE,
    releaseNotes: SERVER_RELEASE_NOTES,
    sourceUrl: CANONICAL_APP_URL,
    mandatory: false,
    minSupportedVersion: 'v2.5.0',
    timestamp: new Date().toISOString()
  });
});

// Proxy / Check endpoint against deployed Render service
app.get('/api/version/check', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const clientVersion = String(req.query.clientVersion || 'v2.6.0');
  
  // First, if hosted or proxying to Render, attempt to query https://xejesus-app.onrender.com/api/version
  let remoteVersionData: any = null;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    const remoteRes = await fetch(`${CANONICAL_APP_URL}/api/version`, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'XeJesUs-Version-Check/1.0'
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (remoteRes.ok) {
      remoteVersionData = await remoteRes.json();
    }
  } catch (err: any) {
    // Render instance might be spinning up or client is running in dev
  }

  const latestVersion = remoteVersionData?.version || SERVER_APP_VERSION;
  const releaseTitle = remoteVersionData?.releaseTitle || SERVER_RELEASE_TITLE;
  const releaseNotes = remoteVersionData?.releaseNotes || SERVER_RELEASE_NOTES;
  const releaseDate = remoteVersionData?.releaseDate || SERVER_RELEASE_DATE;
  const mandatory = Boolean(remoteVersionData?.mandatory);

  // Semver comparison: normalize "v2.6.0" -> [2, 6, 0]
  const parseSemver = (v: string) => {
    const clean = String(v || '').replace(/^v/i, '').trim();
    const parts = clean.split('.').map(p => parseInt(p, 10) || 0);
    while (parts.length < 3) parts.push(0);
    return parts;
  };

  const cParts = parseSemver(clientVersion);
  const lParts = parseSemver(latestVersion);

  let needsUpgrade = false;
  for (let i = 0; i < 3; i++) {
    if (lParts[i] > cParts[i]) {
      needsUpgrade = true;
      break;
    } else if (lParts[i] < cParts[i]) {
      needsUpgrade = false;
      break;
    }
  }

  res.json({
    currentVersion: clientVersion,
    latestVersion,
    needsUpgrade,
    mandatory,
    releaseTitle,
    releaseNotes,
    releaseDate,
    sourceUrl: CANONICAL_APP_URL,
    lastCheckedAt: Date.now()
  });
});

// 1. Exegesis Generation
app.post('/api/gemini/exegesis', async (req, res) => {
  try {
    const { scripture, queryText } = req.body;
    if (!scripture) {
      return res.status(400).json({ error: 'Scripture reference is required' });
    }

    const prompt = `
    You are an expert biblical scholar specializing in exegesis (leading out the author's original meaning).
    Your goal is to explain the following scripture reference deeply, avoiding subjective or forced interpretations (eisegesis).
    
    Scripture: ${scripture}
    User Question: ${queryText || 'Examine this scripture with comprehensive historical, literary, and theological depth.'}
    
    Provide a deep analytical analysis including historical context, grammar, and literary genre.
    Always cite your sources clearly in your exegesis, strictly adhering to the App's Academic & Spiritual Citation Framework:
    1. Primary Canonical Scripture citations (Book, Chapter, and Verse across Old and New Testaments).
    2. Asher Wilson's "The Most complete Ethiopian Bible In English" — the foundational 81-book Ethiopian Orthodox Tewahedo canon preserving ancient Ge'ez manuscripts, 1 Enoch (Henok), Jubilees (Kufale), 1, 2, and 3 Meqabyan (Maccabees), 4 Baruch, and ancient Aksumite apostolic heritage (especially when discussing apocalyptic, prophetic, Second Temple, or messianic context).
    3. Original Hebrew, Aramaic, Ge'ez, and Greek lexical roots and Strong's concordance references in the grammar analysis.
    4. Classical and Patristic commentary references (e.g., Augustine, John Chrysostom, Athanasius, Matthew Henry, Charles Spurgeon, C.S. Lewis, N.T. Wright).
    5. Relevant historical and archaeological documentation in the historical context section.
    
    For the geography section:
    - "location": The name of the specific place.
    - "thenDesc": Description of the place in biblical/historical times with ancient textual citations.
    - "nowDesc": Description of the place as it is today with modern geographical citations.
    - "thenImageUrl": Provide a short descriptive prompt for generating an image of a historical biblical map of this specific location.
    - "nowImageUrl": Provide a short descriptive prompt for generating a modern geographical or drone-shot image of this specific location.
    `;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            interpretation: { type: Type.STRING },
            historicalContext: { type: Type.STRING },
            grammarAnalysis: { type: Type.STRING },
            literaryGenre: { type: Type.STRING },
            godIntent: { type: Type.STRING },
            crossReferences: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            geography: {
              type: Type.OBJECT,
              properties: {
                location: { type: Type.STRING },
                thenDesc: { type: Type.STRING },
                nowDesc: { type: Type.STRING },
                thenImageUrl: { type: Type.STRING },
                nowImageUrl: { type: Type.STRING },
              },
              required: ['location', 'thenDesc', 'nowDesc', 'thenImageUrl', 'nowImageUrl'],
            },
            videoClipQuery: { type: Type.STRING },
          },
          required: [
            'interpretation',
            'historicalContext',
            'grammarAnalysis',
            'literaryGenre',
            'godIntent',
            'crossReferences',
            'geography',
            'videoClipQuery',
          ],
        },
      },
    });

    const text = response.text;
    if (!text) {
      return res.status(500).json({ error: 'No response returned from Gemini AI' });
    }

    // Clean JSON response (strip potential markdown wrapping)
    let cleanedText = text.trim();
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const data = JSON.parse(cleanedText);

    if (data.geography) {
      const formatPrompt = (p: string) =>
        `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=800&height=600&nologo=true`;
      if (data.geography.thenImageUrl && !data.geography.thenImageUrl.startsWith('http')) {
        data.geography.thenImageUrl = formatPrompt(
          `historical biblical map of ${data.geography.location}, ancient style, parchment texture, high detail, ${data.geography.thenImageUrl}`
        );
      }
      if (data.geography.nowImageUrl && !data.geography.nowImageUrl.startsWith('http')) {
        data.geography.nowImageUrl = formatPrompt(
          `modern geographical view or drone shot of ${data.geography.location} Israel, high resolution, realistic, ${data.geography.nowImageUrl}`
        );
      }
    }

    res.json(data);
  } catch (error: any) {
    console.error('Server Exegesis Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate exegesis analysis',
      status: error?.status,
    });
  }
});

// 2. Theological Lexicon Definition
app.post('/api/gemini/define', async (req, res) => {
  try {
    const { word, context } = req.body;
    if (!word) {
      return res.status(400).json({ error: 'Word or phrase is required' });
    }

    const prompt = `
    Define the following word or phrase in a biblical, theological, linguistic, or historical context related to the study of the Bible:
    "${word}"
    
    Context of the document where this was found: "${context || ''}"
    
    Ground your definition in the app's Academic & Spiritual Citation Framework (Hebrew, Aramaic, Ge'ez, and Greek lexicons, Primary Canonical Scriptures, and Asher Wilson's The Most Complete Ethiopian Bible in English).
    Provide a concise, academic, yet accessible definition. Do not use formatting like bold or headers, just the pure text of the definition.
    `;

    const response = await generateWithFallback({
      contents: prompt,
      preferredModel: 'gemini-4-hydrogen',
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const definition = (response.text || '').trim();
    res.json({ definition });
  } catch (error: any) {
    console.error('Server Define Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to fetch theological definition',
      status: error?.status,
    });
  }
});

// 3. Subject Scripture Search
app.post('/api/gemini/subject-search', async (req, res) => {
  try {
    const { subject } = req.body;
    if (!subject) {
      return res.status(400).json({ error: 'Subject is required' });
    }

    const prompt = `
    Find relevant scripture references for the following subject: "${subject}".
    Ground your search in the app's Academic & Spiritual Citation Framework — drawing from Primary Canonical Scriptures and foundational books preserved in Asher Wilson's "The Most complete Ethiopian Bible In English" (such as 1 Enoch, Jubilees, or Meqabyan when directly illuminating the subject).
    Return a JSON array of objects, each containing:
    - "reference": The canonical or Ethiopian biblical reference (e.g., "Psalm 23:1", "1 Enoch 1:9", "Romans 8:28").
    - "reason": A very brief explanation of why this verse is relevant to the subject.
    Provide at most 5 highly relevant suggestions.
    `;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              reference: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['reference', 'reason'],
          },
        },
      },
    });

    const text = response.text || '[]';
    let cleanedText = text.trim();
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const results = JSON.parse(cleanedText);
    res.json({ results });
  } catch (error: any) {
    console.error('Server Subject Search Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to search scriptures by subject',
      status: error?.status,
    });
  }
});

// 3b. Cue Cards Subject Verse Search (Old & New Testaments + Study Memory Cues)
app.post('/api/gemini/cue-cards-search', async (req, res) => {
  try {
    const rawSubject = String(req.body?.subject || '').trim();
    if (!rawSubject) {
      return res.status(400).json({ error: 'A biblical topic or subject is required.' });
    }
    const subject = rawSubject.slice(0, 300);
    const allowedTranslations = ['KJV', 'NKJV', 'ESV', 'NIV', 'NASB'];
    const rawTranslation = String(req.body?.translation || 'KJV').toUpperCase().trim();
    const translation = allowedTranslations.includes(rawTranslation) ? rawTranslation : 'KJV';
    const rawScope = String(req.body?.testamentScope || 'both').toLowerCase().trim();
    const testamentScope = ['both', 'old', 'new'].includes(rawScope) ? rawScope : 'both';
    const requestedCount = Math.min(20, Math.max(6, Number(req.body?.maxVerses) || 12));

    const scopeInstruction =
      testamentScope === 'old'
        ? 'Focus exclusively on Old Testament passages (and optionally 1 illuminating Ge\'ez Ethiopian canon passage if directly relevant).'
        : testamentScope === 'new'
        ? 'Focus exclusively on New Testament passages (Gospels, Acts, Epistles, and Revelation).'
        : 'Include a rich, balanced selection from BOTH the Old Testament AND the New Testament showing how the Old Testament reveals/foreshadows the truth and the New Testament fulfills/declares it (order Old Testament passages first in canonical order, followed by New Testament passages in canonical order).';

    const prompt = `
    You are an expert Biblical Scholar, Concordance Researcher, and Scripture Memorization Coach for XeJesUs.
    A Premium Pilgrim wants to gather all key Bible verses related to the following subject so they can study and hide God's Word in their heart using digital Cue Cards:

    Subject / Topic: "${subject}"
    Preferred Bible Translation: ${translation}
    Testament Scope: ${scopeInstruction}
    Target Number of Verses: Approximately ${requestedCount} high-value, directly relevant verses (return between 8 and ${requestedCount} verses if available in Scripture).

    Strict Guidelines:
    1. Every verse MUST genuinely exist in Scripture and directly relate to the subject "${subject}". Never invent or misquote verses.
    2. Provide the accurate full verse text in the ${translation} translation.
    3. For each verse, return:
       - "reference": Exact Book Chapter:Verse (e.g., "Exodus 3:14", "Isaiah 43:10-11", "John 8:58").
       - "testament": Strictly one of "Old Testament", "New Testament", or "Ethiopian Canon".
       - "book": The Bible book name (e.g., "Exodus", "Isaiah", "John").
       - "verseText": The accurate scripture text in ${translation} (no surrounding quotes).
       - "connection": A clear, scholarly 1-2 sentence explanation of how this verse directly addresses the subject (include Hebrew, Greek, or Ge'ez root insight when illuminating, e.g., "Ego Eimi" / "Ehyeh Asher Ehyeh").
       - "memoryCue": A concise recall question or prompt for the front of a flashcard to jog the pilgrim's memory without giving away the entire verse (e.g., "What eternal claim did Jesus make before Abraham was born?").
       - "keyPhrase": A short 3-8 word anchor phrase directly from the verse to lock into memory.
    4. Also provide a 2-sentence "summary" tying together the scriptural witness across the verses for this subject.

    Return ONLY valid JSON matching the requested schema.
    `;

    const response = await generateWithFallback({
      contents: prompt,
      preferredModel: 'gemini-4-hydrogen',
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            summary: { type: Type.STRING },
            verses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  reference: { type: Type.STRING },
                  testament: { type: Type.STRING },
                  book: { type: Type.STRING },
                  verseText: { type: Type.STRING },
                  connection: { type: Type.STRING },
                  memoryCue: { type: Type.STRING },
                  keyPhrase: { type: Type.STRING },
                },
                required: ['reference', 'testament', 'book', 'verseText', 'connection', 'memoryCue', 'keyPhrase'],
              },
            },
          },
          required: ['subject', 'summary', 'verses'],
        },
      },
    });

    const text = response.text || '';
    if (!text.trim()) {
      return res.status(502).json({ error: 'No verses returned from Sanctuary Scholar.' });
    }

    let cleanedText = text.trim();
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(cleanedText);
    const rawVerses = Array.isArray(parsed?.verses) ? parsed.verses : [];

    // Normalize testament values & deduplicate by reference
    const seenRefs = new Set<string>();
    const normalizedVerses = rawVerses
      .filter((v: any) => v && v.reference && v.verseText)
      .filter((v: any) => {
        const key = String(v.reference).trim().toLowerCase();
        if (seenRefs.has(key)) return false;
        seenRefs.add(key);
        return true;
      })
      .slice(0, 25)
      .map((v: any) => {
        const t = String(v.testament || '').toLowerCase();
        let testament: 'Old Testament' | 'New Testament' | 'Ethiopian Canon' = 'New Testament';
        if (t.includes('old')) testament = 'Old Testament';
        else if (t.includes('ethiopian') || t.includes('enoch') || t.includes('jubilee')) testament = 'Ethiopian Canon';
        else testament = 'New Testament';

        return {
          reference: String(v.reference).trim().slice(0, 80),
          testament,
          book: String(v.book || '').trim().slice(0, 60),
          verseText: String(v.verseText).trim().replace(/^["“]|["”]$/g, '').slice(0, 1200),
          connection: String(v.connection || '').trim().slice(0, 600),
          memoryCue: String(v.memoryCue || '').trim().slice(0, 260),
          keyPhrase: String(v.keyPhrase || '').trim().slice(0, 120),
        };
      });

    res.json({
      subject: String(parsed?.subject || subject).trim().slice(0, 200),
      translation,
      summary: String(parsed?.summary || '').trim().slice(0, 1200),
      verses: normalizedVerses,
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    console.error('Server Cue Cards Search Error:', parsed.message);
    res.status(parsed.status).json({
      error: parsed.message || 'Failed to search verses for Cue Cards',
      status: parsed.status,
    });
  }
});

function pcmToWavBuffer(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const header = Buffer.alloc(headerSize);
  header.write('RIFF', 0);
  header.writeUInt32LE(totalSize - 8, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

// Rebuilds a clean canonical 44-byte RIFF/WAVE PCM buffer (strips trailing C2PA/JUMBF chunks
// that can confuse Safari/iOS/mobile audio decoders and skew duration calculations).
function ensureWavBuffer(audioBuffer: Buffer, defaultSampleRate = 24000): Buffer {
  if (
    audioBuffer.length >= 44 &&
    audioBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    audioBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    let offset = 12;
    let numChannels = 1;
    let sampleRate = defaultSampleRate;
    let bitsPerSample = 16;
    let audioFormat = 1;
    let dataStart = -1;
    let dataSize = 0;

    while (offset + 8 <= audioBuffer.length) {
      const chunkId = audioBuffer.subarray(offset, offset + 4).toString('ascii');
      const chunkSize = audioBuffer.readUInt32LE(offset + 4);
      const chunkDataStart = offset + 8;

      if (chunkId === 'fmt ' && chunkSize >= 16 && chunkDataStart + 16 <= audioBuffer.length) {
        audioFormat = audioBuffer.readUInt16LE(chunkDataStart);
        numChannels = audioBuffer.readUInt16LE(chunkDataStart + 2) || 1;
        sampleRate = audioBuffer.readUInt32LE(chunkDataStart + 4) || defaultSampleRate;
        bitsPerSample = audioBuffer.readUInt16LE(chunkDataStart + 14) || 16;
      } else if (chunkId === 'data') {
        dataStart = chunkDataStart;
        dataSize = Math.min(chunkSize, Math.max(0, audioBuffer.length - chunkDataStart));
        break;
      }

      // Advance to next chunk (RIFF chunks are word-aligned)
      offset = chunkDataStart + chunkSize + (chunkSize % 2);
      if (chunkSize === 0 && chunkId !== 'data') break;
    }

    if (audioFormat === 1 && dataStart >= 0 && dataSize > 0) {
      const pcmSlice = audioBuffer.subarray(dataStart, dataStart + dataSize);
      return pcmToWavBuffer(pcmSlice, sampleRate, numChannels, bitsPerSample);
    }

    return audioBuffer;
  }

  return pcmToWavBuffer(audioBuffer, defaultSampleRate);
}

// 4. Text-To-Speech (TTS)
app.post('/api/gemini/tts', async (req, res) => {
  try {
    const { text, personaName, gender } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required for TTS' });
    }

    // 1. Scrub any prompt instructions and directions from TTS text
    const cleanText = String(text)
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

    const acceptsAudio = Boolean(
      req.headers.accept?.includes('audio/') ||
      req.query?.format === 'wav'
    );

    if (!cleanText) {
      if (acceptsAudio) {
        const emptyWav = pcmToWavBuffer(Buffer.alloc(0), 24000);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Content-Length', emptyWav.length);
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.end(emptyWav);
      }
      return res.json({ audioBase64: '' });
    }

    // 2. Select prebuilt Gemini voice and persona speaking style
    let voiceName: 'Puck' | 'Charon' | 'Fenrir' | 'Kore' | 'Zephyr' = gender === 'female' ? 'Kore' : 'Charon';
    let styleInstruction = gender === 'female'
      ? 'Warm, articulate, reverent biblical scholar'
      : 'Warm, resonant, reverent biblical scholar';
    const lowerPersona = String(personaName || '').toLowerCase();

    if (gender === 'male') {
      if (lowerPersona.includes('osteen')) {
        voiceName = 'Puck';
        styleInstruction = 'Warm, upbeat, encouraging inspirational pastor with cheerful cadence';
      } else if (lowerPersona.includes('spurgeon')) {
        voiceName = 'Charon';
        styleInstruction = 'Deep, resonant, majestic 19th-century British pulpit orator with measured pauses';
      } else if (lowerPersona.includes('lewis')) {
        voiceName = 'Fenrir';
        styleInstruction = 'Articulate, lucid British Oxford scholar with warm philosophical pacing';
      } else if (lowerPersona.includes('luther')) {
        voiceName = 'Charon';
        styleInstruction = 'Bold, commanding, passionate reformational preacher with resolute emphasis';
      } else if (lowerPersona.includes('keller')) {
        voiceName = 'Fenrir';
        styleInstruction = 'Calm, thoughtful, compassionate urban pastoral teacher with conversational clarity';
      } else if (lowerPersona.includes('graham')) {
        voiceName = 'Puck';
        styleInstruction = 'Sonorous, authoritative, earnest evangelistic preacher with clear proclamation';
      } else if (lowerPersona.includes('wilson') || lowerPersona.includes('asher')) {
        voiceName = 'Charon';
        styleInstruction = 'Dignified, solemn, ancient canonical scholar with liturgical reverence';
      } else {
        voiceName = 'Charon';
      }
    } else {
      if (lowerPersona.includes('oprah') || lowerPersona.includes('winfrey')) {
        voiceName = 'Kore';
        styleInstruction = 'Warm, soulful, empathetic storyteller with comforting alto resonance';
      } else if (lowerPersona.includes('moore')) {
        voiceName = 'Zephyr';
        styleInstruction = 'Passionate, vibrant, expressive Southern Bible teacher with energetic warmth';
      } else if (lowerPersona.includes('meyer')) {
        voiceName = 'Zephyr';
        styleInstruction = 'Direct, practical, crisp, confident conversational speaker';
      } else if (lowerPersona.includes('shirer')) {
        voiceName = 'Zephyr';
        styleInstruction = 'Dynamic, rhythmic, faith-filled commanding Bible teacher with resonant clarity';
      } else if (lowerPersona.includes('arthur')) {
        voiceName = 'Kore';
        styleInstruction = 'Reverent, steady, methodical inductive Bible teacher with gentle gravitas';
      } else if (lowerPersona.includes('ten boom') || lowerPersona.includes('corrie')) {
        voiceName = 'Kore';
        styleInstruction = 'Gentle, serene, courageous elder storyteller with peaceful unhurried cadence';
      } else {
        voiceName = 'Kore';
      }
    }

    // 3. Cadence and inflection styling via natural punctuation pauses
    let styledText = cleanText;
    if (lowerPersona.includes('spurgeon') || lowerPersona.includes('asher') || lowerPersona.includes('wilson')) {
      styledText = styledText
        .replace(/;\s*/g, '... ')
        .replace(/\bHearken\b/gi, 'Hearken,')
        .replace(/\bBehold\b/gi, 'Behold,');
    } else if (lowerPersona.includes('lewis') || lowerPersona.includes('keller') || lowerPersona.includes('arthur')) {
      styledText = styledText
        .replace(/;\s*/g, ' — ')
        .replace(/\bNotice\b/gi, 'Notice,');
    } else if (lowerPersona.includes('osteen') || lowerPersona.includes('graham') || lowerPersona.includes('moore')) {
      styledText = styledText
        .replace(/!\s*/g, '! ')
        .replace(/\bRemember\b/gi, 'Remember,');
    } else if (lowerPersona.includes('meyer') || lowerPersona.includes('luther') || lowerPersona.includes('shirer')) {
      styledText = styledText
        .replace(/;\s*/g, '. ')
        .replace(/\bNow\b/gi, 'Now,');
    } else if (lowerPersona.includes('ten boom') || lowerPersona.includes('corrie')) {
      styledText = styledText
        .replace(/;\s*/g, '... ')
        .replace(/,\s*/g, ', ');
    }

    const ai = getAi();
    const speechConfig = {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName },
      },
    };

    const structuredContents: any = [
      {
        role: 'user',
        parts: [
          {
            text: styledText,
            speechMetadata: {
              style: styleInstruction,
            },
          },
        ],
      },
    ];

    let base64Audio = '';
    let lastTtsError = '';
    let lastTtsStatus = 503;
    let isAuthFailure = false;

    // Primary: gemini-3.8-flash-lite-tts (high-efficiency, low-latency default TTS model)
    for (let attempt = 1; attempt <= 2 && !base64Audio && !isAuthFailure; attempt++) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: attempt === 1 ? structuredContents : styledText,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig,
            },
          }),
          12000,
          `gemini-3.8-flash-lite-tts#${attempt}`
        );
        base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
      } catch (err1: any) {
        const parsed = parseGeminiError(err1);
        lastTtsError = parsed.message;
        if (parsed.isAuthError) {
          isAuthFailure = true;
          lastTtsStatus = parsed.status;
          console.error('TTS fatal auth/API key error:', parsed.message);
          break;
        }
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 300));
        } else {
          console.warn('TTS gemini-3.8-flash-lite-tts notice:', lastTtsError.slice(0, 180));
        }
      }
    }

    // Secondary: gemini-3.8-flash-tts fallback (skip if API key itself is invalid/disabled)
    for (let attempt = 1; attempt <= 2 && !base64Audio && !isAuthFailure; attempt++) {
      try {
        const response2 = await withTimeout(
          ai.models.generateContent({
            model: 'gemini-3.8-flash-tts',
            contents: attempt === 1 ? structuredContents : styledText,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig,
            },
          }),
          12000,
          `gemini-3.8-flash-tts#${attempt}`
        );
        base64Audio = response2.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
      } catch (err2: any) {
        const parsed = parseGeminiError(err2);
        lastTtsError = parsed.message;
        if (parsed.isAuthError) {
          isAuthFailure = true;
          lastTtsStatus = parsed.status;
          console.error('TTS fallback fatal auth/API key error:', parsed.message);
          break;
        }
        console.warn(`TTS Fallback (gemini-3.8-flash-tts attempt ${attempt}) notice:`, lastTtsError.slice(0, 180));
      }
    }

    if (!base64Audio) {
      return res.status(isAuthFailure ? lastTtsStatus : 503).json({
        error: lastTtsError || 'TTS service momentarily unavailable, please fallback to browser speech',
        code: isAuthFailure ? 'API_KEY_ERROR' : 'TTS_UNAVAILABLE',
      });
    }

    const rawBuffer = Buffer.from(base64Audio, 'base64');
    const wavBuffer = ensureWavBuffer(rawBuffer, 24000);

    if (acceptsAudio) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', wavBuffer.length);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.end(wavBuffer);
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ audioBase64: wavBuffer.toString('base64') });
  } catch (error: any) {
    console.error('Server TTS Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate voice audio',
      status: error?.status,
    });
  }
});

// 5. Sanctuary Scholar Chat with Strict History Normalization & Valid Gemini Models
app.post('/api/gemini/chat', async (req, res) => {
  try {
    const { message, history, recentInquiries } = req.body;
    const trimmedMessage = String(message || '').trim();
    if (!trimmedMessage) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const contextStrings = Array.isArray(recentInquiries)
      ? recentInquiries
          .map(
            (inq: any) =>
              `Scripture: ${inq.scripture}\nQuery: ${inq.query}\nInterpretation: ${inq.interpretation}\nGod's Intent: ${inq.godIntent}`
          )
          .join('\n\n---\n\n')
      : '';

    const systemInstruction = `You are the "Sanctuary Scholar", a divine AI companion for the XeJesUs app. 
Your goal is to help pilgrims find deeper insights into their recent biblical studies (seekings), connecting them to current events and personal growth.

User's Recent Seekings Context:
${contextStrings}

Guidelines:
1. Be encouraging, scholarly, and spiritually insightful.
2. Always cite your sources clearly in your responses according to the XeJesUs Academic & Spiritual Citation Framework — including:
   - Primary Scripture book/chapter/verse references across Old & New Testaments.
   - Asher Wilson's "The Most complete Ethiopian Bible In English" (the foundational 81-book Ethiopian Orthodox Tewahedo canon, including ancient Ge'ez preservation of 1 Enoch, Jubilees, and 1-3 Meqabyan).
   - Historical commentators and church fathers (e.g., Augustine, Chrysostom, Athanasius, Matthew Henry, Spurgeon, C.S. Lewis).
   - Original Hebrew, Aramaic, Ge'ez, and Greek lexical roots (Strong's, BDAG, BDB).
   - Grounded Google Search web sources when evaluating current events.
3. Use Google Search to research current events or additional context if relevant to the user's questions.
4. When asked about recent studies, refer to the provided context.
5. Help the user apply these biblical truths to modern life and current worldly events.
6. Keep the tone "XeJesUs" - blending traditional exegesis with modern application.
7. If a user asks something completely unrelated to faith or their studies, gently guide them back to their spiritual journey.
8. Keep responses relatively concise but profound, ensuring all biblical and historical claims carry citations.`;

    // Normalize history for Gemini multi-turn chat:
    // 1) Strip leading 'model' greeting turns (Gemini requires history to start with a 'user' turn)
    // 2) Merge consecutive same-role turns so roles strictly alternate user -> model
    // 3) Ensure history ends on 'model' so the incoming user message does not create two user turns in a row
    const normalizedHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    if (Array.isArray(history)) {
      for (const item of history) {
        const text = item && item.text ? String(item.text).trim() : '';
        if (!text) continue;
        const role: 'user' | 'model' = item.role === 'user' ? 'user' : 'model';

        if (normalizedHistory.length === 0 && role !== 'user') {
          continue;
        }

        const last = normalizedHistory[normalizedHistory.length - 1];
        if (last && last.role === role) {
          last.parts[0].text += `\n\n${text}`;
        } else {
          normalizedHistory.push({ role, parts: [{ text }] });
        }
      }

      if (normalizedHistory.length > 0 && normalizedHistory[normalizedHistory.length - 1].role === 'user') {
        normalizedHistory.pop();
      }
    }

    const ai = getAi();
    let replyText = '';
    let lastParsedError: { status: number; message: string; isAuthError: boolean } | null = null;

    // Only engage Google Search grounding when the pilgrim asks about current events / modern news
    // so standard biblical questions answer quickly without search tool latency.
    const needsWebSearch = /\b(today|current|news|recent|latest|2024|2025|2026|world events|happening now|modern politics|election|war in)\b/i.test(trimmedMessage);

    // Attempt 1: gemini-4-hydrogen (with Google Search grounding only when relevant)
    try {
      const chatConfig: any = {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      };
      if (needsWebSearch) {
        chatConfig.tools = [{ googleSearch: {} }];
      }

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        config: chatConfig,
        history: normalizedHistory,
      });

      const result = await withTimeout(
        chat.sendMessage({ message: trimmedMessage }),
        15000,
        'chat-gemini-4-hydrogen'
      );
      replyText = (result.text || '').trim();
    } catch (err1: any) {
      lastParsedError = parseGeminiError(err1);
      console.warn('Chat attempt 1 (gemini-4-hydrogen) error:', lastParsedError.message.slice(0, 180));

      if (!lastParsedError.isAuthError) {
        // Attempt 2: gemini-3.1-flash-lite multi-turn chat (fast, reliable fallback)
        try {
          const chatLite = ai.chats.create({
            model: 'gemini-3.1-flash-lite',
            config: {
              systemInstruction,
            },
            history: normalizedHistory,
          });
          const result2 = await withTimeout(
            chatLite.sendMessage({ message: trimmedMessage }),
            15000,
            'chat-gemini-3.1-flash-lite'
          );
          replyText = (result2.text || '').trim();
        } catch (err2: any) {
          lastParsedError = parseGeminiError(err2);
          console.warn('Chat attempt 2 (gemini-3.1-flash-lite chat) error:', lastParsedError.message.slice(0, 180));

          if (!lastParsedError.isAuthError) {
            // Attempt 3: single-turn generateContent with transcript context
            try {
              const transcript = normalizedHistory
                .slice(-6)
                .map((h) => `${h.role === 'user' ? 'Pilgrim' : 'Sanctuary Scholar'}: ${h.parts[0].text}`)
                .join('\n\n');
              const fullPrompt = transcript
                ? `${transcript}\n\nPilgrim: ${trimmedMessage}`
                : trimmedMessage;

              const result3 = await withTimeout(
                ai.models.generateContent({
                  model: 'gemini-3.1-flash-lite',
                  contents: fullPrompt,
                  config: {
                    systemInstruction,
                  },
                }),
                15000,
                'chat-single-turn'
              );
              replyText = (result3.text || '').trim();
            } catch (err3: any) {
              lastParsedError = parseGeminiError(err3);
              console.warn('Chat attempt 3 (gemini-3.1-flash-lite single turn) error:', lastParsedError.message.slice(0, 180));
            }
          }
        }
      }
    }

    if (!replyText) {
      const status = lastParsedError?.status && lastParsedError.status >= 400 && lastParsedError.status < 600
        ? lastParsedError.status
        : 502;
      return res.status(status).json({
        error: lastParsedError?.message || 'Sanctuary Scholar could not generate a response right now. Please try again.',
        status,
        code: lastParsedError?.isAuthError ? 'API_KEY_ERROR' : 'CHAT_UNAVAILABLE',
      });
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ text: replyText });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    console.error('Server Chat Error:', parsed.message);
    res.status(parsed.status).json({
      error: parsed.message || 'Failed to communicate with Sanctuary Scholar',
      status: parsed.status,
    });
  }
});

// 6. Literary Work Export Synthesis
app.post('/api/gemini/literary-work', async (req, res) => {
  try {
    const { sessionName, conversationText, fallbackData } = req.body;
    if (!sessionName) {
      return res.status(400).json({ error: 'Session name is required' });
    }

    const prompt = `You are an elite Biblical Scholar, Exegetical Theologian, and Archival Historian for the XeJesUs theological platform.
Analyze the following recorded study discourse between a Christian pilgrim and the Sanctuary Scholar:
Session Name: "${sessionName}"

Conversation:
${conversationText || ''}

Generate a comprehensive, academic, and publication-grade Literary Work Export strictly adhering to the XeJesUs Citation & Theological Framework:
- Ground all theological conclusions in Primary Canonical Scriptures across Old and New Testaments.
- When referencing ancient biblical history, prophetic timelines, Second Temple literature, or apostolic heritage, honor and integrate Asher Wilson's foundational 81-book Ethiopian Orthodox Tewahedo canon ("The Most complete Ethiopian Bible In English"), specifically 1 Enoch (Henok), Jubilees (Kufale), and 1-3 Meqabyan (Maccabees).
- Cite Hebrew, Aramaic, Ge'ez, and Greek lexical roots and Strong's concordance references.
- Reference classical patristic, reformational, and modern evangelical commentaries (Augustine, Chrysostom, Athanasius, Matthew Henry, Charles Spurgeon, C.S. Lewis, N.T. Wright).

Return a valid JSON object matching the following structure:
1. "title": The majestic literary title for this theological volume.
2. "subtitle": A descriptive subtitle summarizing the historical and spiritual scope.
3. "executiveSummary": A 2-3 paragraph executive summary of the conversation's core theological insights and takeaways.
4. "thematicAnalysis": An in-depth literary and theological synthesis connecting the chat insights to classical Christian exegesis and modern life application.
5. "familyTree": An array of 3 to 6 key Biblical/Historical figures, genealogical relationships, or spiritual lineages associated with this theme.
   Each item must have: "generation", "person", "biblicalTitle", "significance", and "keyScripture".
6. "scholarlyWorks": An array of EXACTLY 2 to 3 classical or academic literary works researched by biblical scholars (e.g. Asher Wilson's The Most Complete Ethiopian Bible In English, Flavius Josephus' Antiquities, Augustine's City of God, Chrysostom, Dead Sea Scrolls, Eusebius, C.S. Lewis, N.T. Wright).
   Each item must have: "title", "author", "era", "summary", and "relevance".
7. "youtubeVideos": An array of EXACTLY 2 to 3 curated educational or scholarly YouTube videos related to the theme.
   Each item must have: "title", "channel", "searchQuery", "url", and "description".
8. "images": An array of EXACTLY 2 sacred imagery & historical artwork items tailored specifically to the saved chat session theme "${sessionName}".
   Each item must contain: "title" and "caption".

Return ONLY valid JSON.`;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text || '';
    if (!text) {
      return res.json(fallbackData || {});
    }

    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const parsed = JSON.parse(cleaned);
    res.json(parsed);
  } catch (error: any) {
    console.error('Server Literary Work Export Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to synthesize literary work',
      status: error?.status,
    });
  }
});

// 7. Then vs Now Theological, Historical & Regional Study
app.post('/api/gemini/then-vs-now', async (req, res) => {
  try {
    const { query: rawQuery, category: rawCategory } = req.body;
    const query = String(rawQuery || '').trim();
    const category = (rawCategory || 'place') as 'place' | 'people' | 'event' | 'phrase';

    if (!query) {
      return res.status(400).json({ error: 'A search topic, place, people group, or phrase is required' });
    }

    const systemPrompt = `You are a world-class Biblical Archaeologist, Exegetical Theologian, and Ancient Near Eastern Historian for the XeJesUs platform.
Analyze the following subject:
Subject: "${query}"
Category: "${category}"

Perform a comprehensive, scholarly, and deeply spiritual "Then vs Now" investigation strictly grounded in the XeJesUs Academic & Theological Framework:
- Ground in Primary Scriptures across Old & New Testaments, as well as ancient Second Temple and apostolic context (including Asher Wilson's 81-book Ethiopian Orthodox Tewahedo canon, specifically 1 Enoch, Jubilees, and Meqabyan where relevant).
- Provide original Hebrew, Aramaic, Greek, or Ge'ez lexical roots with transliteration and Strong's concordance references.
- Contrast Biblical Antiquity with 21st-Century Modern Reality across demographics, architecture, religious sects, culture, geopolitical challenges, and God's end-times prophetic plan.

You MUST return a valid JSON object matching EXACTLY this structure:
{
  "title": "A grand, scholarly title for this Then vs Now study",
  "category": "${category}",
  "originalName": "Original Hebrew/Greek/Aramaic/Ge'ez text with transliteration (e.g. יְרוּשָׁלַיִם / Yerushalayim)",
  "etymology": "In-depth linguistic root, morphological origin, and ancient meaning",
  "historicalMeaning": "Rich explanation of what this place, people, event, or phrase meant in biblical antiquity",
  "godsIntentForBodyOfChrist": "The divine spiritual revelation, covenantal purpose, and God's intent for the Body of Christ today",
  "keyScriptures": [
    { "ref": "Book Chapter:Verse", "text": "Direct scripture text quote" }
  ],
  "thenVisual": {
    "title": "Biblical Era / Antiquity Appearance",
    "era": "e.g., First Temple Era (circa 960 B.C.) or Herodian Era (1st Century A.D.)",
    "description": "Vivid, historically accurate visual description of how it appeared in antiquity",
    "architecturalHighlights": ["Key feature 1", "Key feature 2", "Key feature 3"]
  },
  "nowVisual": {
    "title": "Contemporary Modern Day Appearance",
    "era": "Present Day (21st Century)",
    "description": "Vivid modern description of how it looks and functions today",
    "modernHighlights": ["Modern feature 1", "Modern feature 2", "Modern feature 3"]
  },
  "antiquityPerspective": "Detailed explanation of how this was understood and experienced by people living in biblical times",
  "modernWorldPerspective": "How modern secular society, world governments, and modern culture perceive and treat it today",
  "theologicalEvolution": "How the theological understanding evolved from the Old Covenant through Christ's sacrifice into the church age",
  "demographicComparison": {
    "regionName": "Name of the geographic region or territory",
    "summaryThen": "Summary of population, tribes, and dominant religious factions in biblical antiquity",
    "summaryNow": "Summary of contemporary population, modern factions, and current religious landscape",
    "sects": [
      {
        "name": "Sect or People Group Name (e.g. Pharisees & Scribes / Israeli Secular & Orthodox)",
        "percentageThen": 40,
        "percentageNow": 5,
        "descriptionThen": "Their role, theological stance, and authority during biblical era",
        "descriptionNow": "Their modern survival, ideological successors, or current demographic status",
        "color": "#d97706"
      }
    ]
  },
  "modernRegionalChallenges": [
    {
      "title": "Title of Challenge (e.g. Geopolitical Sovereignty & Religious Strife)",
      "challenge": "Objective description of the present-day friction, conflict, or struggle",
      "spiritualSignificance": "The spiritual warfare and prophetic undertone behind this modern struggle"
    }
  ],
  "endTimesProphecy": {
    "scripturalProphecies": ["e.g. Zechariah 14:1-9", "e.g. Revelation 21:1-4"],
    "divineDestinySummary": "Clear scriptural exegesis of how God will deal with this region, people, or event in the end times",
    "godsRedemptivePlan": "The ultimate reconciliation, judgment of evil, and glorious restoration under Christ Jesus"
  },
  "pilgrimTakeaway": "A stirring, faith-strengthening 2-3 sentence pastoral encouragement for the modern pilgrim"
}

Provide EXACTLY 4 to 6 distinct sects in "demographicComparison.sects" with numeric percentages for both then and now (totaling approx 100% for each era).
Provide EXACTLY 2 to 3 key scriptures.
Provide EXACTLY 3 modernRegionalChallenges.
Provide EXACTLY 2 to 3 endTimesProphecy scripturalProphecies.
Return ONLY valid JSON.`;

    let text = '';
    try {
      const response = await generateWithFallback({
        contents: systemPrompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
      text = response.text || '';
    } catch (apiErr: any) {
      console.warn('Gemini Then-vs-Now generation error, engaging comprehensive scholarly fallback:', apiErr?.message);
    }

    let parsed: any = null;

    if (text) {
      let cleaned = text.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      try {
        parsed = JSON.parse(cleaned);
      } catch (parseErr) {
        console.warn('Could not parse Gemini JSON response directly, falling back:', parseErr);
      }
    }

    if (!parsed || !parsed.title) {
      // High-quality fallback for popular presets and resilience
      parsed = generateThenVsNowFallback(query, category);
    }

    // Attach curated high-resolution imagery tailored to the query and examination category
    const visual = getThenVsNowVisualImages(query, category);
    if (!parsed.thenVisual) parsed.thenVisual = {};
    if (!parsed.nowVisual) parsed.nowVisual = {};

    parsed.thenVisual.imageUrl = visual.thenUrl;
    if (visual.thenTitle) parsed.thenVisual.title = visual.thenTitle;
    if (visual.thenEra) parsed.thenVisual.era = visual.thenEra;
    if (visual.thenDescription && (!parsed.thenVisual.description || parsed.thenVisual.description.length < 30)) {
      parsed.thenVisual.description = visual.thenDescription;
    }
    if (visual.thenHighlights && (!parsed.thenVisual.architecturalHighlights || parsed.thenVisual.architecturalHighlights.length === 0)) {
      parsed.thenVisual.architecturalHighlights = visual.thenHighlights;
    }

    parsed.nowVisual.imageUrl = visual.nowUrl;
    if (visual.nowTitle) parsed.nowVisual.title = visual.nowTitle;
    if (visual.nowEra) parsed.nowVisual.era = visual.nowEra;
    if (visual.nowDescription && (!parsed.nowVisual.description || parsed.nowVisual.description.length < 30)) {
      parsed.nowVisual.description = visual.nowDescription;
    }
    if (visual.nowHighlights && (!parsed.nowVisual.modernHighlights || parsed.nowVisual.modernHighlights.length === 0)) {
      parsed.nowVisual.modernHighlights = visual.nowHighlights;
    }

    if (visual.secondaryNowUrl) {
      parsed.nowVisual.secondaryImageUrl = visual.secondaryNowUrl;
      parsed.nowVisual.secondaryTitle = visual.secondaryTitle;
      parsed.nowVisual.secondaryEra = visual.secondaryEra;
      parsed.nowVisual.secondaryDescription = visual.secondaryDescription;
      parsed.nowVisual.secondaryHighlights = visual.secondaryHighlights;
    }

    parsed.query = query;
    parsed.category = category;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(parsed);
  } catch (error: any) {
    console.error('Server Then vs Now Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate Then vs Now study',
      status: error?.status,
    });
  }
});

interface ThenVsNowVisualBundle {
  thenUrl: string;
  thenTitle?: string;
  thenEra?: string;
  thenDescription?: string;
  thenHighlights?: string[];
  nowUrl: string;
  nowTitle?: string;
  nowEra?: string;
  nowDescription?: string;
  nowHighlights?: string[];
  secondaryNowUrl?: string;
  secondaryTitle?: string;
  secondaryEra?: string;
  secondaryDescription?: string;
  secondaryHighlights?: string[];
}

function getThenVsNowVisualImages(query: string, category: 'place' | 'people' | 'event' | 'phrase' = 'place'): ThenVsNowVisualBundle {
  const q = query.toLowerCase();

  // ==========================================
  // EXAMINATION TYPE: PHRASE (Sacred Word / Phrase)
  // ==========================================
  if (category === 'phrase') {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/5/5e/The_Great_Isaiah_Scroll_MS_A_%281QIsa%29_-_Google_Art_Project.jpg',
      thenTitle: `Sacred Scriptural Manuscripts & Ancient Hebrew/Aramaic Scrolls: "${query}"`,
      thenEra: 'Ancient Scriptural Parchments (2nd Century B.C. - 1st Century A.D.)',
      thenDescription: `Preserved on ancient leather scrolls and papyri across Dead Sea grottoes and temple archives, original biblical phrases embodied the living covenant between God and His people, inscribed in ancient Hebrew, Aramaic, and apostolic Greek.`,
      thenHighlights: [
        'The Great Isaiah Scroll & Dead Sea Scrolls scriptural preservation',
        'Ancient Hebrew and Aramaic lexical roots and sacred covenant names',
        'Apostolic Greek manuscript papyri circulated among earliest assemblies'
      ],
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/4/48/The_Last_Supper_-_Leonardo_Da_Vinci_-_High_Resolution_32x16.jpg',
      nowTitle: `Living Covenant in the Global Body of Christ Today: "${query}"`,
      nowEra: '21st Century Reality (The Universal Church & Living Word)',
      nowDescription: `Today, this sacred phrase transcends geographic boundaries, uniting billions of believers in spiritual communion, shared sacraments, and continuous theological study across global languages and confessions.`,
      nowHighlights: [
        'Worldwide communion and the sacred fellowship of believers across continents',
        'Global translation and digital access to primary biblical texts in over 3,000 languages',
        'Contemporary liturgical worship and active application in daily discipleship'
      ]
    };
  }

  // ==========================================
  // EXAMINATION TYPE: PEOPLE (Generation / People)
  // ==========================================
  if (category === 'people') {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/9b/Brooklyn_Museum_-_The_Pharisees_Question_Jesus_%28Les_pharisiens_questionnent_J%C3%A9sus%29_-_James_Tissot.jpg',
      thenTitle: `Biblical Factions, Priesthood & Generations in Antiquity: ${query}`,
      thenEra: 'Second Temple & Apostolic Era (1st Century A.D.)',
      thenDescription: `During biblical antiquity, distinct factions—including Pharisees, Sadducean aristocrats, Essene scribes, and apostolic disciples—held fierce theological debates in the temple courts and synagogues regarding the Law, resurrection, and the coming of Messiah.`,
      thenHighlights: [
        'Sanhedrin council assembly and Chamber of Hewn Stones in the Temple Mount',
        'Pharisaic oral traditions, priestly vestments, and strict Torah observance',
        'Apostolic eyewitnesses following Christ throughout Judea and Galilee'
      ],
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/8/8b/Western_wall_and_its_square%2C_jerusalem.jpg',
      nowTitle: `Modern Descendants, Rabbinic Traditions & Living Faith Communities: ${query}`,
      nowEra: '21st Century Reality (Jerusalem & Global Faith Lineages)',
      nowDescription: `Today, biblical theological lineages have transformed: the Pharisees gave rise to modern Rabbinic Judaism praying at the Western Wall, while the apostolic church expanded into a vibrant global body of over two billion believers.`,
      nowHighlights: [
        'Historic Jewish Quarter yeshivas and Western Wall prayer gatherings in Old City Jerusalem',
        'Continuous preservation of rabbinic halakha and sacred scriptural study',
        'Worldwide Christian community carrying forward apostolic testimony'
      ]
    };
  }

  // ==========================================
  // EXAMINATION TYPE: EVENT (Biblical Event)
  // ==========================================
  if (category === 'event') {
    if (q.includes('exodus') || q.includes('red sea') || q.includes('passover')) {
      return {
        thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/3/3d/Rembrandt_-_Moses_with_the_Ten_Commandments_-_Google_Art_Project.jpg',
        thenTitle: 'The Exodus Deliverance from Bondage & Covenant of Sinai',
        thenEra: 'The Exodus Era (c. 1446 B.C.)',
        thenDescription: 'Under Moses leadership, the children of Israel were delivered from Egyptian bondage through miraculous wonders, passing through the Red Sea and receiving the Ten Commandments at Mount Sinai.',
        thenHighlights: [
          'Parting of the waters and pillar of cloud and fire',
          'Giving of the Law and Ten Commandments at Mount Sinai',
          'The Tabernacle in the wilderness and the Ark of the Covenant'
        ],
        nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/e/e2/Katharinaklooster_R01.jpg',
        nowTitle: 'Saint Catherine\'s Mount Sinai Preserve & Global Passover Remembrance',
        nowEra: '21st Century Reality (Sinai Peninsula & Global Observance)',
        nowDescription: 'Today, Saint Catherine Monastery guards the historic wilderness of Sinai, while the Passover deliverance is commemorated annually by Jewish families and celebrated by Christians as the ultimate shadow of Christ our Passover Lamb.',
        nowHighlights: [
          'Ancient Justinian fortress monastery at the foot of Mount Sinai',
          'Global Passover seders commemorating divine deliverance',
          'Christological fulfillment celebrated in Christian Easter / Resurrection'
        ]
      };
    }

    // Default Biblical Event: Pentecost & Divine Covenant Interventions
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/d/d3/Pentecost%C3%A9s_%28El_Greco%2C_c._1600%29_Prado.jpg',
      thenTitle: `Pivotal Biblical Event in Antiquity: ${query}`,
      thenEra: 'Apostolic & Biblical Covenant Era (1st Century A.D.)',
      thenDescription: `God intervened sovereignly in human history through covenant moments, prophetic outpourings, and miraculous events recorded across the Holy Scriptures—exemplified by the birth of the Church at Pentecost in the Upper Room.`,
      thenHighlights: [
        'Divine tongues of fire and the empowerment of the Holy Spirit for global witness',
        'Eyewitness testimonies recorded in the biblical canon and preserved through church history',
        'Prophetic fulfillment pointing toward the redemption of all nations under Christ'
      ],
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/67/Western_Wall_and_Dome_of_the_Rock.jpg',
      nowTitle: `Contemporary Commemoration & Enduring Spiritual Legacy: ${query}`,
      nowEra: '21st Century Reality (Mount Zion & Worldwide Church)',
      nowDescription: `Centuries later, this monumental event continues to shape global theology, international law, religious observance, and the daily devotion of millions of faithful pilgrims visiting holy sanctuaries.`,
      nowHighlights: [
        'The Crusader-era Room of the Last Supper (Cenacle) on Mount Zion',
        'Global annual liturgical remembrances and biblical holy days celebrated worldwide',
        'Living faith application in contemporary Christian life and evangelism'
      ]
    };
  }

  // ==========================================
  // EXAMINATION TYPE: PLACE (Biblical Place)
  // ==========================================

  // 1. Golgotha / Calvary / Place of the Skull / Holy Sepulchre / Garden Tomb
  if (
    q.includes('golgotha') || 
    q.includes('calvary') || 
    q.includes('skull') || 
    q.includes('sepulchre') || 
    q.includes('garden tomb') || 
    q.includes('crucifixion')
  ) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/0/0d/Jean-L%C3%A9on_G%C3%A9r%C3%B4me_Consummatum_est.jpg',
      thenTitle: 'Biblical Antiquity: Golgotha in the Herodian Era (c. 30–33 A.D.)',
      thenEra: 'Herodian Second Temple Era (c. 30–33 A.D.)',
      thenDescription: 'During the Herodian Era under Roman prefect Pontius Pilate, Golgotha ("Place of a Skull" / Calvary) was a prominent limestone quarry and rocky knoll located directly outside Jerusalem\'s Second North Wall, along the public road leading toward Damascus. Condemned prisoners were executed here in full public view as an imperial Roman deterrent, amidst nearby terraced hillside olive orchards and freshly cut rock-hewn rolling-stone tombs (John 19:41).',
      thenHighlights: [
        'Second North Wall of Jerusalem & Damascus Gate ramparts immediately adjacent',
        'Exposed limestone quarry knoll bearing natural skull-like fissures and rock face',
        'Terraced olive orchard with freshly hewn rock-cut rolling-stone tombs (John 19:41)'
      ],
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/6d/Church_of_the_Holy_Sepulchre_by_Gerd_Eichmann_%28cropped%29.jpg',
      nowTitle: 'The Basilica of the Holy Sepulchre',
      nowEra: '21st Century Reality (Old City Jerusalem Christian Quarter)',
      nowDescription: 'The ancient 4th-century Byzantine/12th-century Crusader basilica enclosing both the venerated Rock of Calvary (Golgotha bedrock under the Greek Orthodox & Catholic chapels) and the 2017-restored Holy Aedicula enclosing the Empty Tomb of Christ, maintained in perpetual shared custody by Greek Orthodox, Franciscan, and Armenian custodians under the 1852 Status Quo agreement.',
      nowHighlights: [
        '12th-century Romanesque Crusader facade and Parvis courtyard in Old City Jerusalem',
        'The Rock of Calvary (12th Station): Glass-encased bedrock fissure where the Cross stood',
        'The Holy Aedicula & Rotunda: 2017 National Geographic marble restoration of Christ\'s Tomb'
      ],
      secondaryNowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/7/7c/Jerusalem_Garden_Tomb_%2843300924231%29.jpg',
      secondaryTitle: 'The Garden Tomb (Gordon\'s Calvary)',
      secondaryEra: '21st Century Reality (outside Damascus Gate)',
      secondaryDescription: 'A tranquil non-denominational Protestant garden sanctuary outside Jerusalem\'s Damascus Gate, featuring an authentic first-century rock-hewn Jewish tomb with a rolling-stone track, an ancient rainwater cistern, and an olive press overlooking the skull-faced limestone escarpment identified by General Charles Gordon.',
      secondaryHighlights: [
        '1st-century rock-hewn garden tomb with ancient threshold groove for a rolling stone',
        'Gordon\'s Calvary: Weathered skull-faced limestone cliff escarpment overlooking the garden',
        'Tranquil pilgrimage gardens with ancient agricultural cistern and olive press'
      ]
    };
  }

  // 2. Jerusalem / Zion / Temple Mount
  if (q.includes('jerusalem') || q.includes('zion') || q.includes('temple')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: 'Second Temple Citadel & Herodian Zion in Antiquity',
      thenEra: 'Herodian Second Temple Era (1st Century A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/67/Western_Wall_and_Dome_of_the_Rock.jpg',
      nowTitle: 'Jerusalem Old City, Western Wall & Temple Mount Today',
      nowEra: '21st Century Reality (Jerusalem Old City)'
    };
  }

  // 3. Babylon & Euphrates
  if (q.includes('babylon') || q.includes('iraq') || q.includes('euphrates') || q.includes('mesopotamia')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/c/cc/Pergamon_Museum_Ishtar_Gate_from_Babylon_text_8073.jpg',
      thenTitle: 'Imperial Babylon Citadel & Glazed Brick Ishtar Gates',
      thenEra: 'Neo-Babylonian Empire (6th Century B.C.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/b/b7/Processional_Way%2C_Babylon_-_Google_Art_Project.jpg',
      nowTitle: 'Archaeological Babylon Processional Preserve & Modern Iraq',
      nowEra: '21st Century Reality (Babil Governorate, Iraq)'
    };
  }

  // 4. Mount Sinai & Wilderness
  if (q.includes('sinai') || q.includes('horeb') || q.includes('wilderness')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/6b/Katharinenkloster_Sinai_BW_2.jpg',
      thenTitle: 'Granite Crags of Mount Sinai (Jebel Musa) & Desert Wilderness',
      thenEra: 'The Exodus Era (c. 1446 B.C.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/e/e2/Katharinaklooster_R01.jpg',
      nowTitle: 'Saint Catherine\'s Monastery & South Sinai Nature Preserve',
      nowEra: '21st Century Reality (Sinai Peninsula, Egypt)'
    };
  }

  // 5. Sea of Galilee & Capernaum
  if (q.includes('galilee') || q.includes('capernaum') || q.includes('tiberias') || q.includes('gennesaret')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: '1st-Century Fishing Waters of Capernaum & Lake Kinneret',
      thenEra: 'Ministry Era of Jesus (c. 28–30 A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/e/e6/ISRAEL%2C_Tabgha%2C_Sea_of_Galilee_%283%29.JPG',
      nowTitle: 'Sea of Galilee Shoreline & Tabgha Pilgrimage Sanctuary',
      nowEra: '21st Century Reality (Northern District, Israel)'
    };
  }

  // 6. Nazareth
  if (q.includes('nazareth') || q.includes('annunciation')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: 'Humble Terraced Agricultural Hamlet of Nazareth in Antiquity',
      thenEra: 'Herodian Roman Era (Early 1st Century A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/c/ca/Basilica_of_the_Annunciation%2C_Nazareth%2C_Israel_11.jpg',
      nowTitle: 'Modern City of Nazareth & Basilica of the Annunciation',
      nowEra: '21st Century Reality (Nazareth, Galilee)'
    };
  }

  // 7. Bethlehem
  if (q.includes('bethlehem') || q.includes('nativity') || q.includes('manger')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: 'Shepherd\'s Terraced Hillside & Grottoes of Bethlehem Ephrathah',
      thenEra: 'Nativity of Jesus Christ (c. 4–5 B.C.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/4/46/Church_of_the_Nativity_Bethlehem.jpg',
      nowTitle: 'Manger Square & Church of the Nativity',
      nowEra: '21st Century Reality (Bethlehem, West Bank)'
    };
  }

  // 8. Ephesus & Asia Minor
  if (q.includes('ephesus') || q.includes('artemis') || q.includes('turkey') || q.includes('asia minor')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/8/84/Ephesus_Celsus_Library_Fa%C3%A7ade.jpg',
      thenTitle: 'Great Theatre & Roman Marble Thoroughfares of Ephesus',
      thenEra: 'Apostolic Era / Paul\'s Ministry (Acts 19, c. 52–55 A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/8/84/Ephesus_Celsus_Library_Fa%C3%A7ade.jpg',
      nowTitle: 'Library of Celsus & Selçuk Archaeological Preserve',
      nowEra: '21st Century Reality (İzmir Province, Turkey)'
    };
  }

  // 9. Samaria & Mount Gerizim
  if (q.includes('samaria') || q.includes('samaritan') || q.includes('gerizim')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: 'Ancient Sebastia Citadel & Mount Gerizim Temple Hill',
      thenEra: 'Hellenistic & Roman Era (1st Century B.C. - 1st Century A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/67/Western_Wall_and_Dome_of_the_Rock.jpg',
      nowTitle: 'Mount Gerizim & Modern Samaritan Village of Kiryat Luza',
      nowEra: '21st Century Reality (Nablus Governorate)'
    };
  }

  // 10. Antioch
  if (q.includes('antioch') || q.includes('syria')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
      thenTitle: 'Greco-Roman Antioch on the Orontes & Cave of St. Peter',
      thenEra: 'Early Apostolic Missions (Acts 11, c. 40–50 A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/67/Western_Wall_and_Dome_of_the_Rock.jpg',
      nowTitle: 'Modern Antakya & St. Peter\'s Grotto Church Environs',
      nowEra: '21st Century Reality (Hatay Province, Turkey)'
    };
  }

  // 11. Nineveh & Mosul
  if (q.includes('nineveh') || q.includes('jonah') || q.includes('mosul') || q.includes('assyria')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/c/cc/Pergamon_Museum_Ishtar_Gate_from_Babylon_text_8073.jpg',
      thenTitle: 'Imperial Assyrian Citadel of Sennacherib & Walls of Nineveh',
      thenEra: 'Neo-Assyrian Empire (8th-7th Century B.C.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/b/b7/Processional_Way%2C_Babylon_-_Google_Art_Project.jpg',
      nowTitle: 'Mosul Metropolitan Area & Mounds of Ancient Nineveh',
      nowEra: '21st Century Reality (Nineveh Governorate, Iraq)'
    };
  }

  // 12. Ethiopia & Aksum
  if (q.includes('ethiopia') || q.includes('aksum') || q.includes('cush') || q.includes('sheba')) {
    return {
      thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/b/b0/Aksum_obelisk.jpg',
      thenTitle: 'Ancient Kingdom of Aksum & Stelae Field',
      thenEra: 'Aksumite Biblical Kingdom Era (1st Century A.D.)',
      nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/b/b0/Aksum_obelisk.jpg',
      nowTitle: 'Church of Our Lady Mary of Zion in Aksum, Ethiopia',
      nowEra: '21st Century Reality (Tigray Region, Ethiopia)'
    };
  }

  // Generic fallback for Biblical Place: Authentic Second Temple Herodian Jerusalem Model and Contemporary Old City Jerusalem
  return {
    thenUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/9/92/Model_of_Jerusalem_in_the_Late_Second_Temple_Period_%285540487348%29.jpg',
    thenTitle: `${query} in Biblical Antiquity`,
    thenEra: 'Biblical Era / Classical Antiquity',
    nowUrl: '/api/image-proxy?url=https://upload.wikimedia.org/wikipedia/commons/6/67/Western_Wall_and_Dome_of_the_Rock.jpg',
    nowTitle: `${query} in the 21st Century`,
    nowEra: '21st Century Reality (Contemporary Holy Land)'
  };
}

function generateThenVsNowFallback(query: string, category: string): any {
  const q = query.toLowerCase();

  // Specialized rich fallback for Golgotha / Calvary
  if (
    q.includes('golgotha') || 
    q.includes('calvary') || 
    q.includes('sepulchre') || 
    q.includes('garden tomb') || 
    q.includes('crucifixion')
  ) {
    return {
      title: "Golgotha & Calvary: Place of the Skull to The Basilica of the Holy Sepulchre & Garden Tomb",
      category: "place",
      originalName: "Γολγοθᾶ (Golgothâ) / גֻּלְגֹּלֶת (Gulgōleṯ) / Calvaria (Luke 23:33)",
      etymology: "Derived from Aramaic Gulgaltha and Hebrew Gulgoleth meaning 'skull' or 'cranium'. Latin translation Calvaria gives rise to Calvary. Named for the skull-contoured rocky limestone escarpment and Roman execution promontory situated outside the Second Wall of Jerusalem.",
      historicalMeaning: "In the Herodian Era (c. 30–33 A.D.), Golgotha served as an active quarry and terrifying Roman execution promontory outside the Second Wall along the northern Damascus thoroughfare. Here Jesus Christ was crucified alongside two thieves between the sixth and ninth hours, offering the ultimate atoning sacrifice for humanity.",
      godsIntentForBodyOfChrist: "Christ suffered 'outside the gate' (Hebrews 13:12) to sanctify His people through His own blood. Golgotha represents the absolute defeat of sin, curse, and death, transforming the place of Roman execution into the eternal fountain of redemption and resurrection power.",
      keyScriptures: [
        { ref: "John 19:17-20", text: "Carrying His own cross, He went out to the Place of the Skull, which in Aramaic is called Golgotha. There they crucified Him, and with Him two others—one on each side and Jesus in the middle." },
        { ref: "Luke 23:33", text: "When they came to the place called the Skull, they crucified Him there, along with the criminals—one on His right, the other on His left." },
        { ref: "Hebrews 13:12-13", text: "And so Jesus also suffered outside the city gate to make the people holy through His own blood. Let us, then, go to Him outside the camp, bearing the disgrace He bore." }
      ],
      thenVisual: {
        title: "Biblical Antiquity: Golgotha in the Herodian Era (c. 30–33 A.D.)",
        era: "Herodian Second Temple Era (c. 30–33 A.D.)",
        description: "During the Herodian Era under Roman prefect Pontius Pilate, Golgotha ('Place of a Skull' / Calvary) was an active limestone quarry and prominent rocky knoll located directly outside Jerusalem's Second North Wall, along the public thoroughfare leading toward Damascus. Condemned prisoners were executed here in full public view as an imperial Roman deterrent, amidst nearby terraced hillside olive orchards and freshly cut rock-hewn rolling-stone tombs.",
        architecturalHighlights: [
          "Second North Wall of Jerusalem & Damascus Gate ramparts immediately adjacent",
          "Exposed limestone quarry knoll bearing natural skull-like fissures and rock face",
          "Terraced olive orchard with freshly hewn rock-cut rolling-stone tombs (John 19:41)"
        ]
      },
      nowVisual: {
        title: "The Basilica of the Holy Sepulchre",
        era: "21st Century Reality (Old City Jerusalem Christian Quarter)",
        description: "In contemporary 21st-century Jerusalem, the memory of Golgotha and the Resurrection is preserved by two venerated archaeological sites: The Basilica of the Holy Sepulchre in the Old City Christian Quarter (housing the Rock of Calvary and the Holy Aedicula) and The Garden Tomb outside the Damascus Gate (preserving a serene first-century rock-cut tomb and the skull-faced Gordon's Calvary cliff).",
        modernHighlights: [
          "The Basilica of the Holy Sepulchre: 12th-century Crusader facade, Rotunda Dome, and encased Rock of Calvary",
          "The Holy Aedicula: 2017 National Geographic-restored marble shrine enclosing Christ's burial bench",
          "The Garden Tomb: 1st-century rock-cut garden tomb with rolling stone track, ancient cistern, and peaceful olive trees"
        ],
        secondaryTitle: "The Garden Tomb (Gordon's Calvary)",
        secondaryEra: "21st Century Reality (outside Damascus Gate)",
        secondaryDescription: "A tranquil non-denominational Protestant garden sanctuary outside Jerusalem's Damascus Gate, featuring an authentic first-century rock-hewn Jewish tomb with a rolling-stone track, an ancient rainwater cistern, and an olive press overlooking the skull-faced limestone escarpment identified by General Charles Gordon."
      },
      antiquityPerspective: "To 1st-century Jews and Romans, Golgotha was a grim place of Roman humiliation and ritual uncleanness 'outside the camp.' Yet for the early disciples, the empty tomb in Joseph's garden transformed this sorrow into the cosmic cornerstone of victory over death.",
      modernWorldPerspective: "Today, millions of international pilgrims, archaeologists, and scholars visit the Holy Sepulchre and the Garden Tomb. Secular tourism coexists with fervent multi-denominational worship under the historic Status Quo arrangement.",
      theologicalEvolution: "From an Old Covenant shadow of the scapegoat led outside the camp, Golgotha became the ultimate altar where Christ fulfilled all sacrificial types, opening eternal access to the Father.",
      demographicComparison: {
        regionName: "Golgotha, Old City Jerusalem & Damascus Gate Environs",
        summaryThen: "A crowded Roman provincial outpost consisting of Roman legions, Temple priests, Galilean pilgrims, and Jewish residents gathered for Passover.",
        summaryNow: "A vibrant multi-faith urban center inhabited by Greek Orthodox, Latin Catholic, Armenian, Protestant pilgrims, alongside Jerusalem's Old City Christian, Muslim, and Jewish quarters.",
        sects: [
          {
            name: "Roman Imperial Soldiers & Prefect Guard",
            percentageThen: 30,
            percentageNow: 0,
            descriptionThen: "Enforced Roman capital punishment, secured execution sites, and maintained public order.",
            descriptionNow: "Ceased; historical successor is civil Israeli Antiquities Authority & municipal police.",
            color: "#ef4444"
          },
          {
            name: "Temple Aristocracy & Sanhedrin Factions",
            percentageThen: 35,
            percentageNow: 0,
            descriptionThen: "Sadducean high priests and elders who delivered Jesus to Pilate's praetorium.",
            descriptionNow: "Evolved into modern Rabbinic scholarly leadership praying at the nearby Western Wall.",
            color: "#d97706"
          },
          {
            name: "Apostolic Disciples & Women of Galilee",
            percentageThen: 15,
            percentageNow: 35,
            descriptionThen: "Wept at the foot of the cross, witnessed the burial, and discovered the empty tomb on resurrection morning.",
            descriptionNow: "Represented by hundreds of millions of Christians worldwide and international pilgrim visitors.",
            color: "#10b981"
          },
          {
            name: "Historic Christian Custodians (Orthodox, Catholic, Armenian)",
            percentageThen: 0,
            percentageNow: 40,
            descriptionThen: "Did not exist; Church was born at Pentecost following the resurrection.",
            descriptionNow: "Preserve and maintain the Basilica of the Holy Sepulchre under the 1852 Status Quo.",
            color: "#3b82f6"
          },
          {
            name: "Protestant & Evangelical Garden Tomb Guardians",
            percentageThen: 0,
            percentageNow: 25,
            descriptionThen: "Did not exist in antiquity.",
            descriptionNow: "The Garden Tomb Association maintains the tranquil garden for prayer and communion.",
            color: "#8b5cf6"
          }
        ]
      },
      modernRegionalChallenges: [
        {
          title: "Status Quo Shared Custody of the Holy Sepulchre",
          challenge: "Navigating delicate shared rights between Greek Orthodox, Roman Catholic Franciscan, Armenian, Coptic, Syrian, and Ethiopian custodians.",
          spiritualSignificance: "A living testament to the need for Christian unity and mutual love at the site of Christ's supreme sacrifice."
        },
        {
          title: "Archaeological Locational Debates (Sepulchre vs Garden Tomb)",
          challenge: "Scholarly and devotional debates concerning whether the Holy Sepulchre or the Garden Tomb represents the exact historic site.",
          spiritualSignificance: "Reminds pilgrims that faith is rooted not in a single stone slab, but in the living, risen Christ who is not in any grave."
        },
        {
          title: "Access & Geopolitical Pilgrimage Security in Old City Jerusalem",
          challenge: "Periodic regional tensions and crowded checkpoints affecting pilgrim transit between the Old City and Damascus Gate.",
          spiritualSignificance: "Spiritual warfare over the city of peace (Yerushalayim), prompting believers to pray for the peace of Jerusalem."
        }
      ],
      endTimesProphecy: {
        scripturalProphecies: [
          "Zechariah 12:10 — 'They will look on Me, the One they have pierced, and mourn for Him as one mourns for an only child.'",
          "Revelation 1:7 — 'Look, He is coming with the clouds, and every eye will see Him, even those who pierced Him.'",
          "Revelation 21:2 — 'I saw the Holy City, the new Jerusalem, coming down out of heaven from God, prepared as a bride beautifully dressed for her husband.'"
        ],
        divineDestinySummary: "The very ground where Christ was pierced outside Jerusalem's walls will witness the ultimate realization of Zechariah's prophecy, when the inhabitants of Jerusalem recognize their pierced Messiah.",
        godsRedemptivePlan: "Christ's cross at Golgotha disarmed the powers and authorities (Colossians 2:15). In the New Jerusalem, there is no need for a temple, for the Lord God Almighty and the Lamb are its temple."
      },
    };
  }

  return {
    title: `The Covenant Odyssey: ${query} in Biblical Antiquity & Modern Reality`,
    category,
    originalName: query,
    etymology: `Rooted in ancient scriptural etymology, signifying covenantal appointment, territorial demarcation, and theological witness across antiquity.`,
    historicalMeaning: `In the biblical era, ${query} served as a monumental fulcrum for divine encounters, prophetic declarations, and the unfolding of redemptive history recorded in the sacred scriptures.`,
    godsIntentForBodyOfChrist: `God ordained the memory and spiritual reality of ${query} to instruct the Church in steadfast covenant faithfulness, spiritual vigilance, and wholehearted reliance on Christ's triumph.`,
    keyScriptures: [
      { ref: "Genesis 12:1-3", text: "Now the Lord said to Abram: 'Go from your country... and in you all the families of the earth shall be blessed.'" },
      { ref: "Revelation 21:1-2", text: "Then I saw a new heaven and a new earth, for the first heaven and the first earth had passed away." }
    ],
    thenVisual: {
      title: `${query} in Biblical Era`,
      era: "Biblical Antiquity / Classical Biblical Era",
      description: `Ancient masonry, fortified citadels, and camel trade routes characteristic of Near Eastern antiquity during biblical times.`,
      architecturalHighlights: [
        "Chiseled ashlar stone fortifications",
        "Ancient water cisterns and ritual cleansing pools",
        "Pillared council gates of biblical elders"
      ]
    },
    nowVisual: {
      title: `${query} in the 21st Century`,
      era: "Present Day (Modern Era)",
      description: `A modern geopolitical and cultural crossroads featuring contemporary infrastructure alongside protected archaeological preserves.`,
      modernHighlights: [
        "Metropolitan urban development & communication networks",
        "Protected UNESCO archaeological excavations",
        "Multicultural pilgrimage centers and international travelers"
      ]
    },
    antiquityPerspective: `In biblical antiquity, the people viewed ${query} through the lens of divine providence, prophetic oracles, and direct sovereign covenant interventions.`,
    modernWorldPerspective: `Today, modern secular scholars, tourism boards, and geopolitical analysts view ${query} through archaeology, political treaties, and cultural heritage.`,
    theologicalEvolution: `What began as a localized physical shadow in the Old Testament reached fulfillment in Jesus Christ, who transformed physical topography into an eternal spiritual kingdom.`,
    demographicComparison: {
      regionName: `${query} & Surrounding Biblical Territory`,
      summaryThen: `In biblical times, the territory was inhabited by covenant Israelites, Canaanite tribes, Roman garrison troops, and diverse Semitic peoples.`,
      summaryNow: `Today, the region consists of a modern demographic mosaic including Jewish citizens, Arab Christians and Muslims, Druze communities, and international expatriates.`,
      sects: [
        {
          name: "Biblical Priestly & Covenant Lineage / Modern Traditionalists",
          percentageThen: 42,
          percentageNow: 28,
          descriptionThen: "Guarded sacred temple services, sacrificial rites, and biblical law.",
          descriptionNow: "Preserves historical liturgies, rabbinic or church traditions, and cultural heritage.",
          color: "#d97706"
        },
        {
          name: "Regional Gentile Inhabitants / Modern Diverse Communities",
          percentageThen: 30,
          percentageNow: 44,
          descriptionThen: "Allied or neighboring trade peoples, Roman soldiers, and Greek merchants.",
          descriptionNow: "Multicultural regional residents engaging in modern civic life and international commerce.",
          color: "#3b82f6"
        },
        {
          name: "Separatist / Ascetic Communities (Essenes / Monastics)",
          percentageThen: 15,
          percentageNow: 6,
          descriptionThen: "Fled to desert grottos to preserve sacred scriptures and await the Messiah.",
          descriptionNow: "Ancient Christian monasteries and religious orders maintaining unbroken prayer vigils.",
          color: "#10b981"
        },
        {
          name: "Secular Civic Classes / Modern Urbanites",
          percentageThen: 13,
          percentageNow: 22,
          descriptionThen: "Imperial administrative personnel, tax collectors, and civil magistrates.",
          descriptionNow: "Contemporary tech workers, civil service workers, and academic researchers.",
          color: "#8b5cf6"
        }
      ]
    },
    modernRegionalChallenges: [
      {
        title: "Geopolitical Tensions & Boundary Disputes",
        challenge: "Persistent territorial friction, contested sovereignty, and competing international claims.",
        spiritualSignificance: "Reflects the ancient spiritual warfare over the land of covenant promise and prophetic convergence."
      },
      {
        title: "Archaeological Preservation vs. Modern Expansion",
        challenge: "Balancing urgent urban modern construction with the delicate excavation of ancient biblical strata.",
        spiritualSignificance: "Unearthing the stones of antiquity provides continuous physical confirmation of the reliability of the Word of God."
      },
      {
        title: "Spiritual Secularization & Revival Need",
        challenge: "Growing secularism among younger generations alongside traditional religious dogmatism.",
        spiritualSignificance: "Creates a ripe harvest field for genuine gospel witness and fresh outpouring of the Holy Spirit."
      }
    ],
    endTimesProphecy: {
      scripturalProphecies: ["Zechariah 14:4-9", "Revelation 21:1-7"],
      divineDestinySummary: `Scripture declares that the Lord will physically and spiritually vindicate His covenant word in this region during the final consummation of the age.`,
      godsRedemptivePlan: `Every knee shall bow and every tongue confess that Jesus Christ is Lord, establishing everlasting righteousness and peaceful communion across the redeemed earth.`
    },
    pilgrimTakeaway: `As you reflect upon ${query}, remember that earthly empires rise and fall, but the Word of our God stands forever. Anchor your hope in Christ's unchanging kingdom today.`
  };
}

// 12. Advertisement Video/Audio Script Generation
app.post('/api/gemini/ad-script', async (req, res) => {
  try {
    const { topicName, topicCategory, targetAudience, scriptType, format, tone, customInstructions, keyFeatures, requiresPremium } = req.body;
    if (!topicName) {
      return res.status(400).json({ error: 'Topic name is required' });
    }

    const premiumDirective = requiresPremium
      ? `\n    CRITICAL ACCESS TIER REQUIREMENT:\n    - "${topicName}" can ONLY be accessed using a XeJesUs Premium Profile.\n    - You MUST explicitly state in BOTH the spoken VOICEOVER dialogue and the Call to Action that "${topicName}" requires a XeJesUs Premium Profile (do NOT claim it is free or accessible without upgrading).\n    - Include a clear [Visual: Golden "Premium Profile Required" badge] cue when mentioning access.`
      : `\n    ACCESS TIER:\n    - Available to Pilgrims on xejesus.app (including Guest Mode preview where applicable).`;

    const prompt = `
    You are an award-winning creative director and biblical communications expert writing a compelling advertising script for XeJesUs (The Living Exegesis Sanctuary).
    
    Topic to Advertise: "${topicName}" (${topicCategory || 'Sanctuary Feature'})
    Key Features & Data: "${Array.isArray(keyFeatures) ? keyFeatures.join(', ') : (keyFeatures || 'Live exegesis scrolls, original Greek/Hebrew concordance, 6 foundational sources, digital Cue Cards')}"
    Script Format: ${format || scriptType || '60s Video Commercial'}
    Target Audience: ${targetAudience || 'Spiritual Seekers & Bible Students'}
    Tone of Voice: ${tone || 'Inspiring, Reverent, Articulate'}${customInstructions ? `\n    Additional Custom Instructions: ${customInstructions}` : ''}${premiumDirective}
    
    Structure the script with:
    1. A captivating Hook (0:00 - 0:08)
    2. The Problem/Desire & The Solution (XeJesUs)
    3. Practical Demonstration showcasing "${topicName}" clearly and accurately
    4. Clear How-To action step for the viewer
    5. Compelling Call to Action (CTA) directing to xejesus.app${requiresPremium ? ' and clearly stating that a XeJesUs Premium Profile is required to access this feature.' : ' with instant Guest Mode test drive.'}
    
    Include stage directions in brackets like [Visual: ...] and [Audio/Tone: ...].
    Provide the exact spoken voiceover lines clearly separated.
    Provide the estimated spoken duration and word count.
    
    Return strict JSON with:
    {
      "title": "Script title",
      "duration": "e.g. 60 Seconds",
      "wordCount": 140,
      "hook": "Opening hook line",
      "fullScript": "Complete formatted script text with stage directions and spoken lines",
      "callToAction": "Closing CTA",
      "talkingPoints": ["Key point 1", "Key point 2", "Key point 3"]
    }
    `;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            duration: { type: Type.STRING },
            wordCount: { type: Type.NUMBER },
            hook: { type: Type.STRING },
            fullScript: { type: Type.STRING },
            callToAction: { type: Type.STRING },
            talkingPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['title', 'duration', 'fullScript', 'callToAction']
        }
      }
    });

    const text = response.text || '{}';
    let cleanedText = text.trim();
    if (cleanedText.startsWith('```json')) {
      cleanedText = cleanedText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanedText.startsWith('```')) {
      cleanedText = cleanedText.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    const data = JSON.parse(cleanedText);
    res.json(data);
  } catch (error: any) {
    console.error('Server Ad Script Error:', error);
    res.status(500).json({
      error: error?.message || 'Failed to generate advertising script'
    });
  }
});

// Explicit 404 handler for all unhandled /api/* routes so they NEVER fall through to HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Global Express Error-Handling Middleware for JSON APIs
app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled API Error:', err);
  res.status(500).json({
    error: err?.message || 'Internal server error occurred',
  });
});

// Boot dev server with Vite middleware or serve production dist
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`XeJesUs Server running on http://0.0.0.0:${PORT} (env: ${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
