import { useState, useRef, useEffect } from 'react';
import { 
  Download, 
  Copy, 
  Check, 
  Sparkles, 
  Megaphone, 
  BookOpen, 
  Search, 
  Compass, 
  Users, 
  History, 
  FileText, 
  GraduationCap, 
  Settings as SettingsIcon, 
  User, 
  Mic, 
  Library, 
  Globe, 
  Square, 
  Monitor, 
  Smartphone, 
  CheckCircle2, 
  ChevronRight, 
  Play, 
  Pause,
  Volume2, 
  VolumeX,
  Scroll, 
  Shield, 
  Info, 
  ExternalLink,
  Layers,
  Flame,
  ArrowRight,
  Video,
  Maximize2,
  X,
  Wand2,
  RotateCcw,
  FileCode,
  Sliders,
  Type as TypeIcon,
  Key,
  MessageSquare,
  BarChart3,
  Bookmark,
  Link as LinkIcon,
  Headphones,
  Star,
  Crown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  getScriptForTopic, 
  MASTER_ALL_FEATURES_SCRIPT, 
  ScriptFormat, 
  TargetAudience, 
  ScriptTone,
  AdScriptItem 
} from '../data/adScriptsData';
import {
  SANCTUARY_STUDIO_REGISTRY,
  SANCTUARY_CATEGORIES_ORDER,
  SanctuaryIconKey,
  ensurePremiumCaptionNotice,
} from '../data/sanctuaryFeatures';
import { CURRENT_APP_VERSION } from '../config/version';
import { generateAdScript } from '../services/geminiService';

export type AdTopicId = string;

export type AspectRatio = '1:1' | '16:9' | '9:16';
export type AdTheme = 'modern' | 'parchment' | 'midnight';

interface AdTopicConfig {
  id: AdTopicId;
  name: string;
  category: 'Sanctuary Portal' | 'Exegetical Tools' | 'Community & Dialogue' | 'Scholarship & Analytics' | 'Sanctuary Settings' | 'Sanctuary Master Showcase';
  iconKey?: SanctuaryIconKey;
  requiresPremium?: boolean;
  isSubTopic?: boolean;
  parentName?: string;
  headline: string;
  subheadline: string;
  guestModeDataSource: string;
  badge: string;
  actionCallout: string;
  howToSteps: { step: number; title: string; desc: string }[];
  caption: string;
  previewData: {
    title: string;
    verseOrTopic?: string;
    details: string[];
    tag: string;
    keyMetric: string;
  };
}

const BESPOKE_AD_TOPICS: AdTopicConfig[] = [
  {
    id: 'landing-page',
    name: 'Landing Page',
    category: 'Sanctuary Portal',
    headline: 'Enter the Living Exegesis Sanctuary in Seconds',
    subheadline: 'One-Tap Guest Mode Test Drive or Secure Google Sign-In',
    guestModeDataSource: 'Guest Login button, "Test Drive as Guest" authentication state, and Guided Video Tour banner.',
    badge: 'INSTANT SANCTUARY ACCESS',
    actionCallout: 'Experience deep theological exegesis without registration.',
    howToSteps: [
      { step: 1, title: 'Open XeJesUs', desc: 'Visit the web app on any mobile or desktop browser.' },
      { step: 2, title: 'Select Test Drive', desc: 'Click "Test Drive as Guest" to enter immediately with sample seekings.' },
      { step: 3, title: 'Watch Guided Tour', desc: 'Click the animated "Play How To" banner to view the sanctuary orientation.' }
    ],
    caption: `🕊️ Travel through the sacred text to discover Jesus' true intentions for Us today!

With XeJesUs, you don't even need an account to start your spiritual inquiry. Simply click "Test Drive as Guest" on our Landing Page to explore live exegesis scrolls, Greek & Hebrew root words, and our Asher Wilson Ethiopian Bible integration.

✨ Instant Guest Mode Access
✨ Grounded in 6 Scholarly Authorities
✨ Beautiful on Mobile & Desktop

👉 Try it now: https://xejesus.app
#XeJesUs #BiblicalExegesis #BibleStudy #Gospel #Theology #FaithJourney #Scripture`,
    previewData: {
      title: 'XeJesUs Sanctuary Portal',
      verseOrTopic: 'John 11:35 & 1st Century Levant Heritage',
      details: [
        'One-Tap "Test Drive as Guest" Auth',
        'Animated "Play How To" Guided Orientation',
        'Full 6-Source Theological Synthesis Preview'
      ],
      tag: 'Sanctuary Entryway',
      keyMetric: 'Instant Zero-Friction Entry'
    }
  },
  {
    id: 'dashboard',
    name: 'XeJesUs Dashboard',
    category: 'Sanctuary Portal',
    headline: 'Your Pilgrim Exegesis Headquarters',
    subheadline: 'Track Recent Seekings, Historical Context & Scripture Insights',
    guestModeDataSource: 'Guest Pilgrim profile state with pre-populated John 11:35 and John 21:11 (153 Fish) test inquiries.',
    badge: 'HEADQUARTERS DASHBOARD',
    actionCallout: 'Access your recent Biblical interpretations and exegesis scrolls.',
    howToSteps: [
      { step: 1, title: 'Review Active Seekings', desc: 'View test seekings like Lazarus at Bethany or Peter’s 153 fish.' },
      { step: 2, title: 'Inspect Exegesis Scrolls', desc: 'Click any inquiry card to unpack historical context and Greek lemmas.' },
      { step: 3, title: 'Initiate New Seeking', desc: 'Click the "+" button to launch an original theological exploration.' }
    ],
    caption: `📖 Welcome to the XeJesUs Pilgrim Dashboard!

As soon as you enter Guest Mode, your study dashboard comes pre-loaded with rich, foundational seekings like "Why Jesus Wept at Lazarus' Tomb" (John 11:35) and "The Significance of 153 Fish" (John 21:11).

Track your scripture inquiries, explore geographic Levant maps, and dive deep into the Word with pristine scholarly clarity.

🔍 Explore your personal study sanctuary today!
#XeJesUs #BibleStudy #Exegesis #GospelOfJohn #Hermeneutics #ScriptureStudy`,
    previewData: {
      title: 'Pilgrim Headquarters Dashboard',
      verseOrTopic: 'John 11:35 & John 21:11 Exegesis Scrolls',
      details: [
        'Pre-populated with Authentic Guest Inquiries',
        'Direct Access to Greek Grammatical Nuances',
        'Ancient Levant Geographic Mapping Logs'
      ],
      tag: 'Study Headquarters',
      keyMetric: '2 Pre-Loaded Exegesis Scrolls'
    }
  },
  {
    id: 'library',
    name: 'XeJesUs Library',
    category: 'Sanctuary Portal',
    headline: 'Sacred Scroll Archives & 6-Source Synthesis',
    subheadline: 'Canonical Scriptures, Asher Wilson Ethiopian Bible & Church Fathers',
    guestModeDataSource: 'Full John 11:35 exegesis scroll: Greek edakrysen vs eklaisen, Bethany geography, Patristic commentary.',
    badge: 'CANONICAL ARCHIVES',
    actionCallout: 'Synthesize exegesis from historical, linguistic, and canonical authorities.',
    howToSteps: [
      { step: 1, title: 'Open Library Scroll', desc: 'Select any saved study from the Exegesis Library archive.' },
      { step: 2, title: 'Examine 6 Sources', desc: 'Review citations across Canonical Bible, 81-book Ethiopian Canon & Early Fathers.' },
      { step: 3, title: 'Listen & Export', desc: 'Listen with AI Scholar audio personas or export a 2-page PDF scroll.' }
    ],
    caption: `📜 Dive into the sacred archives of the XeJesUs Exegesis Library!

Every biblical passage is analyzed across six foundational authorities:
1. Canonical Scriptures (Genesis to Revelation)
2. Asher Wilson's Complete Ethiopian Bible (81 Books)
3. Original Linguistic Concordance (Greek, Hebrew, Ge'ez)
4. Early Church Fathers & Commentators
5. Archaeological & Historical Records (Josephus, Dead Sea Scrolls)
6. Real-Time Web Grounding for Contemporary Living

Discover profound revelations like the distinction between 'edakrysen' (silent tears) and 'eklaisen' (communal wailing) in John 11:35.

#BiblicalScholarship #ChurchHistory #AncientManuscripts #EthiopianBible #XeJesUs`,
    previewData: {
      title: 'Sacred Scroll Library',
      verseOrTopic: 'Linguistic & Patristic Breakdown of John 11:35',
      details: [
        'Greek Root: edakrysen (quiet tears)',
        'Archaeological Site: Bethany (al-Eizariya)',
        'Six Integrated Citation Pillars'
      ],
      tag: '6-Source Synthesis',
      keyMetric: '81 Biblical Books Covered'
    }
  },
  {
    id: 'seek-word',
    name: 'Seek the Word',
    category: 'Exegetical Tools',
    headline: 'Ask Any Theological Question or Scripture Passage',
    subheadline: 'Multi-Perspective Exegesis Engine with Scholar Audio Narration',
    guestModeDataSource: 'Guest query field with prompt suggestions, exegesis depth selectors, and audio scholar toggles.',
    badge: 'AI EXEGETICAL ENGINE',
    actionCallout: 'Enter any scripture or theological question for scholarly exegesis.',
    howToSteps: [
      { step: 1, title: 'Enter Verse or Inquiry', desc: 'Type a passage like Romans 8:28 or a question like "Why did Jesus speak in parables?".' },
      { step: 2, title: 'Configure Depth', desc: 'Choose between Standard Pastoral and Deep Academic Exegetical analysis.' },
      { step: 3, title: 'Unpack the Truth', desc: 'Generate a grounded interpretation complete with Levant context and moral intent.' }
    ],
    caption: `💡 Have questions about tough scriptures? "Seek the Word" in XeJesUs!

Whether you're exploring Christ's parables, Paul's epistles, or the ancient prophecies of Henok in the Ge'ez tradition, our inquiry engine synthesizes linguistic, historical, and canonical truth in seconds.

Try it right now in Guest Mode with sample questions ready to run with one click!

#SeekTheWord #BibleAnswers #ChristianTheology #ScriptureExegesis #FaithQuestions #XeJesUs`,
    previewData: {
      title: 'Seek the Word Inquiry Engine',
      verseOrTopic: 'Prompt: "Distinction between Grace and Mercy in original Hebrew"',
      details: [
        'Hebrew Roots: Chen (חֵן) vs Rachamim (רַחֲמִים)',
        'Literary Genre & Cultural Setting',
        'Direct Theological Intent of God'
      ],
      tag: 'Hermeneutical Query',
      keyMetric: '< 3s Grounded Exegesis'
    }
  },
  {
    id: 'then-vs-now',
    name: 'Then vs Now',
    category: 'Exegetical Tools',
    headline: 'Bridging Ancient Levant History with 21st Century Living',
    subheadline: 'Golgotha, Jerusalem, Pharisees, and Contemporary World Applications',
    guestModeDataSource: 'Flagship topics: Golgotha & Calvary, Pentecost Upper Room, and Then vs Now Levant comparative timelines.',
    badge: 'HISTORICAL PARALLELS',
    actionCallout: 'Compare biblical era life with modern society and ethics.',
    howToSteps: [
      { step: 1, title: 'Pick a Flagship Topic', desc: 'Select Golgotha, Pharisees & Sadducees, or Mount Sinai from presets.' },
      { step: 2, title: 'Compare Timelines', desc: 'Explore the dual side-by-side view: "Then" (Herodian Levant) vs "Now" (Modern Era).' },
      { step: 3, title: 'Extract Modern Lessons', desc: 'Read actionable moral applications for our culture, ethics, and community.' }
    ],
    caption: `⏳ Ever wondered how biblical events connect to the 21st century? 

With "Then vs Now" on XeJesUs, you can explore historical sites like Golgotha, ancient religious sects like the Pharisees, and momentous events like Pentecost side-by-side with modern culture, archaeology, and ethics.

✨ Discover ancient Levant geography vs modern GPS locations
✨ Understand cultural shifts and timeless moral principles
✨ Download 2-Page Comparative PDF Study Sheets

#ThenVsNow #BiblicalHistory #LevantArchaeology #AncientNearEast #BibleContext #XeJesUs`,
    previewData: {
      title: 'Then vs Now Comparative Chronology',
      verseOrTopic: 'Golgotha (Herodian Era 33 A.D.) vs Modern Holy Sepulchre',
      details: [
        'Then: Roman execution hill outside Gennath Gate',
        'Now: Church of Holy Sepulchre & Garden Tomb',
        'Contemporary Application: Bearing one’s cross today'
      ],
      tag: 'Chronological Bridge',
      keyMetric: '2,000 Years Reconciled'
    }
  },
  {
    id: 'cue-cards',
    name: 'Cue Cards',
    category: 'Exegetical Tools',
    requiresPremium: true,
    headline: 'Search Any Biblical Subject & Build Digital Scripture Cue Cards',
    subheadline: 'Old & New Testament Verse Discovery + Interactive Memorization Decks (Premium Profile)',
    guestModeDataSource: 'Premium Profile feature: Subject query ("Where Jesus says He is God or I Am He"), Old & New Testament verse list, and interactive flip Cue Card deck.',
    badge: 'PREMIUM • SCRIPTURE MEMORY',
    actionCallout: 'Requires a XeJesUs Premium Profile — hide God\'s Word in your heart with digital Cue Cards.',
    howToSteps: [
      { step: 1, title: 'Search a Subject', desc: 'Type any biblical topic across Old & New Testaments (e.g., where Jesus declares "I AM").' },
      { step: 2, title: 'Review Verses', desc: 'Inspect curated Old & New Testament scripture matches and select the verses you want.' },
      { step: 3, title: 'Create Cue Cards', desc: 'Click "Create Digital Cue Cards" to study, flip, listen aloud, and track mastery.' }
    ],
    caption: `🃏 Hide God's Word in your heart with XeJesUs "Cue Cards"!

Want to find every Old and New Testament verse on a vital biblical subject—like where Jesus says "I Am He" or affirms His divinity? Search any topic in Cue Cards to receive a curated list of matching scriptures, then generate an interactive digital Cue Card deck with one tap!

✨ Search across Both Testaments (Old & New)
✨ Interactive flip cards, shuffle mode & audio reading
✨ Save decks and track your scripture mastery progress

⭐ Premium Profile Required: "Cue Cards" can only be accessed using a XeJesUs Premium Profile. Upgrade your Pilgrim profile inside XeJesUs to unlock full access!

👉 Explore at https://xejesus.app
#XeJesUs #XeJesUsPremium #CueCards #ScriptureMemory #BibleStudy #OldAndNewTestament #HideTheWord`,
    previewData: {
      title: 'Digital Scripture Cue Cards',
      verseOrTopic: 'Subject: "Where Jesus says He is God / I Am He" (OT & NT)',
      details: [
        'Exodus 3:14 (OT) & John 8:58 (NT): "Before Abraham was, I AM"',
        'One-Click Digital Flip Cue Card Deck Generation',
        'Interactive Recall Mode & Mastery Tracking (Premium Profile)'
      ],
      tag: 'Scripture Memory Deck',
      keyMetric: 'Old & New Testament Decks'
    }
  },
  {
    id: 'study-groups',
    name: 'My Study Groups',
    category: 'Community & Dialogue',
    headline: 'Form Spiritual Communions & Share Exegesis Scrolls',
    subheadline: 'Collaborative Scripture Discussions with Fellow Pilgrims',
    guestModeDataSource: 'Guest study communion: "Bethany Study Circle", member roster, shared exegesis feed, and invitation flow.',
    badge: 'COMMUNITY COMMUNIONS',
    actionCallout: 'Gather together in study, prayer, and shared biblical discovery.',
    howToSteps: [
      { step: 1, title: 'Create or Join Circle', desc: 'Create a study group or inspect existing communal gatherings.' },
      { step: 2, title: 'Share Inquiries', desc: 'Share your exegesis scrolls into the group with one tap.' },
      { step: 3, title: 'Engage in Fellowship', desc: 'Discuss scripture interpretations with fellow seekers in a sacred environment.' }
    ],
    caption: `🤝 Faith grows in communion! "My Study Groups" in XeJesUs makes group Bible study deeper and more collaborative.

Share exegesis scrolls with your small group, Sunday school class, or study partners. Everyone can examine the same original Hebrew/Greek roots and historical commentary together.

Create your communion in seconds inside XeJesUs!

#BibleStudyGroup #ChristianCommunity #SmallGroup #Fellowship #ScriptureStudy #XeJesUs`,
    previewData: {
      title: 'Study Groups & Communions',
      verseOrTopic: 'Bethany Study Circle - Lazarus & Resurrection Discourse',
      details: [
        'Shared Inquiry Scrolls with Real-Time Exegesis',
        'Role Management & Pilgrim Invitations',
        'Private Sanctuary Discussion Threads'
      ],
      tag: 'Communal Fellowship',
      keyMetric: 'Zero Data Leaks • Sacred Privacy'
    }
  },
  {
    id: 'saved-chats',
    name: 'Saved Chat Sessions',
    category: 'Community & Dialogue',
    headline: 'Your Dedicated Exegetical AI Theologian Dialogue',
    subheadline: 'Searchable Pastoral & Theological Conversations Archived Forever',
    guestModeDataSource: 'Guest sample chat thread: "Greek root Makarios in the Beatitudes" with multi-turn pastoral exegesis.',
    badge: 'AI THEOLOGIAN CHAT',
    actionCallout: 'Resume meaningful theological dialogues whenever you need guidance.',
    howToSteps: [
      { step: 1, title: 'Open Saved Session', desc: 'Browse archived dialogues in Saved Chat Sessions or rename any session title inline.' },
      { step: 2, title: 'Extend the Chat', desc: 'Click "Extend Chat" to ask follow-up questions and save updates directly onto that session.' },
      { step: 3, title: 'Listen or Export', desc: 'Play sessions aloud with Scholar Voices or export a Literary Work PDF (Premium).' }
    ],
    caption: `💬 Have you ever wished you had a scholarly theologian in your pocket 24/7?

XeJesUs features a Sanctuary Scholar dialogue engine that answers your deepest biblical questions with reverence, historical context, and scripture grounding.

Archive every conversation in "Saved Chat Sessions"—rename any session title, extend past chats with new follow-up questions saved straight back to that session, and listen aloud with Scholar Voices!

#ChristianChat #TheologyAI #BibleStudyHelp #BiblicalGuidance #XeJesUsApp`,
    previewData: {
      title: 'Saved Chat Sessions Archive',
      verseOrTopic: 'Topic: "Beatitudes: Blessed (Makarios) vs Modern Happiness"',
      details: [
        'Extend Any Saved Session & Save Directly Back',
        'Inline Session Title Renaming & Searchable History',
        'Scholar Voice Playback & Literary Work PDF Export'
      ],
      tag: 'Exegetical Dialogue',
      keyMetric: 'Extendable & Renamable Logs'
    }
  },
  {
    id: 'reports-menu',
    name: 'Reports Menu',
    category: 'Scholarship & Analytics',
    headline: 'Comprehensive Exegetical Audits & Biblical Analytics',
    subheadline: 'Old vs New Testament Coverage, Canonical Balance & Thematic Breakdowns',
    guestModeDataSource: 'Guest mode exegesis analytics: Testament distribution pie chart, top themes (Grace, Covenant, Faith).',
    badge: 'EXEGETICAL ANALYTICS',
    actionCallout: 'Analyze your scripture study distribution and theological balance.',
    howToSteps: [
      { step: 1, title: 'Open Reports Menu', desc: 'Navigate to Reports in the main sidebar.' },
      { step: 2, title: 'Review Coverage Charts', desc: 'Inspect your balance between Torah, Gospels, Prophets, and Epistles.' },
      { step: 3, title: 'Export Audit Summary', desc: 'Generate an executive summary of your inquiries and spiritual focus.' }
    ],
    caption: `📊 Deepen your discipleship with the XeJesUs "Reports Menu"!

See a visual breakdown of your scripture reading:
📈 Gospels vs Epistles vs Old Testament distribution
📈 Thematic clusters (Grace, Redemption, Covenant, Holiness)
📈 Citation integrity score across our 6 scholarly pillars

Gain profound insights into your spiritual journey and biblical balance.

#BibleAnalytics #SpiritualDiscipline #ChristianEducation #BibleStudyTools #XeJesUs`,
    previewData: {
      title: 'Theological Reports & Analytics',
      verseOrTopic: 'Scripture Coverage: 45% Gospels • 30% Epistles • 25% OT',
      details: [
        'Dynamic Thematic Coverage Charts',
        '6-Source Verification Audit Index',
        'Personal Spiritual Inquiry Trajectory'
      ],
      tag: 'Analytics Suite',
      keyMetric: '100% Citation Grounding'
    }
  },
  {
    id: 'lexicon-glossary',
    name: 'Lexicon Glossary',
    category: 'Scholarship & Analytics',
    headline: 'Hebrew, Greek, Ge’ez & Aramaic Concordance',
    subheadline: 'Strong’s Concordance Numbers, Etymological Roots & Theological Definitions',
    guestModeDataSource: 'Lexicon entries for Hesed (חֶסֶד H2617), Agape (ἀγάπη G26), and Ruach (רוּחַ H7307).',
    badge: 'ORIGINAL CONCORDANCE',
    actionCallout: 'Look up biblical vocabulary in original ancient languages.',
    howToSteps: [
      { step: 1, title: 'Search Biblical Term', desc: 'Search for concepts like "Grace", "Love", or "Spirit".' },
      { step: 2, title: 'Unpack Original Roots', desc: 'Read exact Strong’s definitions, transliterations, and morphological nuances.' },
      { step: 3, title: 'Connect to Scripture', desc: 'Click associated verses to see the original word in literary context.' }
    ],
    caption: `🔍 Uncover the depth of God’s Word with the XeJesUs Lexicon Glossary!

Translations only take you so far. Understand the true richness of:
✨ Hesed (חֶסֶד) - God’s unfailing covenant loyal love
✨ Agape (ἀγάπη) - Self-emptying divine love
✨ Ruach (רוּחַ) - The breath and wind of the Holy Spirit

Look up any biblical concept with Strong’s Concordance integration!

#BiblicalGreek #BiblicalHebrew #StrongConcordance #Lexicon #WordStudy #XeJesUs`,
    previewData: {
      title: 'Original Languages Lexicon',
      verseOrTopic: 'Term: Hesed (חֶסֶד) • Strong’s H2617',
      details: [
        'Transliteration: chesed (kheh\'-sed)',
        'Meaning: Steadfast love, covenant faithfulness, mercy',
        'Scripture Occurrences: 248 Old Testament passages'
      ],
      tag: 'Ancient Concordance',
      keyMetric: 'Hebrew • Greek • Ge’ez Roots'
    }
  },
  {
    id: 'sanctuary-settings',
    name: 'Sanctuary Settings',
    category: 'Sanctuary Settings',
    headline: 'Customize Your Sacred Study Atmosphere & Scholar Engine',
    subheadline: 'Personalize Themes, Audio Personas, Canonical Sources & Bible Gateways',
    guestModeDataSource: 'Guest profile preferences: Atmosphere switcher, Voice preset toggles, and 6 Sources overview.',
    badge: 'SANCTUARY CONTROLS',
    actionCallout: 'Tailor XeJesUs to your personal prayer and research workflow.',
    howToSteps: [
      { step: 1, title: 'Open Settings', desc: 'Click Sanctuary Settings in the sidebar.' },
      { step: 2, title: 'Adjust Atmosphere', desc: 'Toggle between Modern Sanctuary, Traditional Parchment, or Midnight Exegesis.' },
      { step: 3, title: 'Fine-Tune Sources', desc: 'Verify your foundational authorities and online Bible reference gateway.' }
    ],
    caption: `⚙️ Tailor your study sanctuary to your heart's desire!

In XeJesUs "Sanctuary Settings", you have total control over:
🎨 Visual Atmosphere (Modern, Traditional Parchment, Midnight)
🎙️ AI Scholar Voice Personas (Male & Female historical voices)
📚 Foundational Sources Framework (including Asher Wilson's Ethiopian Canon)
🔗 Direct Bible Gateway Link (BibleGateway, BibleHub, Blue Letter Bible)

Create an environment where your spirit can focus on the Word.

#BibleApp #SanctuarySettings #CustomBibleStudy #ChristianTech #XeJesUs`,
    previewData: {
      title: 'Sanctuary Configuration Hub',
      verseOrTopic: '4 Core Control Centers in One Place',
      details: [
        'Visual Atmosphere & Dark/Parchment Themes',
        'AI Scholar Speech Synthesis Engine',
        'Canonical Citations & External Links'
      ],
      tag: 'Sanctuary Hub',
      keyMetric: 'Complete User Customization'
    }
  },
  {
    id: 'settings-profile',
    name: "Pilgrim's Profile",
    category: 'Sanctuary Settings',
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    headline: "Personalize Identity, Avatar & Sanctuary Atmosphere",
    subheadline: 'Modern Sanctuary, Midnight Exegesis & Traditional Parchment',
    guestModeDataSource: 'Guest Pilgrim profile state (Test Pilgrim, guest@xejesus.app, theme toggle).',
    badge: 'PILGRIM IDENTITY',
    actionCallout: 'Select the optimal visual environment for focused study and prayer.',
    howToSteps: [
      { step: 1, title: 'Open Pilgrim Profile', desc: 'Go to Sanctuary Settings > Pilgrim\'s Profile.' },
      { step: 2, title: 'Choose Atmosphere', desc: 'Select Modern (clean), Midnight (serene dark), or Parchment (heritage scroll).' },
      { step: 3, title: 'Save Configuration', desc: 'Theme updates immediately across the entire sanctuary interface.' }
    ],
    caption: `🕊️ Study scripture in the atmosphere that brings you peace.

Inside "Pilgrim's Profile", choose from three meticulously crafted environments:
☀️ Modern Sanctuary - Crisp, contemporary, high-contrast reading
🌙 Midnight Exegesis - Deep obsidian & gold for reverent late-night prayer
📜 Traditional Parchment - Warm antique textures reminiscent of ancient codices

Experience XeJesUs your way today!

#SanctuaryAtmosphere #BibleStudyAtmosphere #DarkTheme #Parchment #XeJesUs`,
    previewData: {
      title: "Pilgrim's Profile & Themes",
      verseOrTopic: 'Visual Atmosphere: Modern • Midnight • Parchment',
      details: [
        'Instant Real-Time Theme Transition',
        'High-Contrast Pitch-Black & Radiant Gold Typography',
        'Pilgrim Tier & Account Status Badge'
      ],
      tag: 'Visual Atmosphere',
      keyMetric: '3 Stunning Visual Themes'
    }
  },
  {
    id: 'settings-voices',
    name: 'Scholars Voices',
    category: 'Sanctuary Settings',
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    headline: 'High-Fidelity AI Scholar Voice Narration',
    subheadline: 'Male & Female Personas (C.S. Lewis, Spurgeon, Priscilla Shirer & Custom)',
    guestModeDataSource: 'Guest voice controls: Male/Female preset selectors, custom voice prompt, and audio tester button.',
    badge: 'AI SCHOLAR NARRATION',
    actionCallout: 'Listen to exegesis scrolls narrated in renowned theological personas.',
    howToSteps: [
      { step: 1, title: 'Select Scholar Persona', desc: 'Choose a Male Scholar (e.g. C.S. Lewis) and Female Scholar voice.' },
      { step: 2, title: 'Test Audio Sample', desc: 'Click "Sample Voice" to hear expressive speech playback.' },
      { step: 3, title: 'Custom Persona (Optional)', desc: 'Type any custom scholar or preacher name for personalized tone.' }
    ],
    caption: `🎧 Hear the Word come alive through renowned theological voices!

With "Scholars Voices" in XeJesUs, you can listen to deep exegesis scrolls narrated in distinctive scholar personas:
🎩 C.S. Lewis - Eloquent Oxford contemplative
🎩 Charles Spurgeon - Passionate 19th Century orator
👒 Priscilla Shirer - Dynamic, vibrant exposition
✨ Or enter your own favorite custom preacher persona!

Turn your study sessions into an immersive auditory sanctuary.

#AudioBible #ScholarVoice #CSLewis #Spurgeon #ChristianAudio #XeJesUs`,
    previewData: {
      title: 'Scholars AI Voice Engine',
      verseOrTopic: 'Presets: C.S. Lewis, Spurgeon, Priscilla Shirer & Custom',
      details: [
        'Expressive Text-to-Speech Synthesis',
        'One-Tap Voice Sample Testing',
        'Male & Female Dual-Persona Support'
      ],
      tag: 'Audio Personas',
      keyMetric: 'Custom Preacher Personas'
    }
  },
  {
    id: 'settings-sources',
    name: 'Primary Foundational Sources',
    category: 'Sanctuary Settings',
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    headline: '6 Academic & Spiritual Pillars of XeJesUs Exegesis',
    subheadline: 'Canonical Bible, Asher Wilson 81-Book Ethiopian Canon & Historical Records',
    guestModeDataSource: 'The 6 Core Sources cards displayed in Settings with complete academic descriptions.',
    badge: '6 SCHOLARLY PILLARS',
    actionCallout: 'Inspect the 6 authoritative pillars anchoring every interpretation.',
    howToSteps: [
      { step: 1, title: 'Review Source Pillars', desc: 'Open Sanctuary Settings > Primary Foundational Sources.' },
      { step: 2, title: 'Examine Source II', desc: 'Learn how Asher Wilson’s Complete Ethiopian Bible preserves Enoch and Jubilees.' },
      { step: 3, title: 'Verify Academic Rigor', desc: 'See how linguistic roots, Patristics, and archaeology prevent AI hallucinations.' }
    ],
    caption: `📚 Why is XeJesUs the most trustworthy Biblical Exegesis platform?

Because every answer is anchored in our Six Primary Foundational Sources:
I. Primary Canonical Scriptures (Genesis to Revelation)
II. Asher Wilson's Complete Ethiopian Bible (81 Books preserving 1 Enoch & Jubilees)
III. Original Linguistic Lexicons (Strong’s, BDB, BDAG)
IV. Patristic & Classical Commentaries (Early Church Fathers)
V. Historical & Archaeological Records (Josephus, Dead Sea Scrolls)
VI. Real-Time Web Grounding for Contemporary World Application

Pure truth, reverently synthesized.

#EthiopianBible #BiblicalCanon #Patristics #Hermeneutics #DeadSeaScrolls #XeJesUs`,
    previewData: {
      title: '6 Primary Foundational Sources',
      verseOrTopic: 'Source II: Asher Wilson’s Complete Ethiopian Bible (81 Books)',
      details: [
        'Source I: Primary Canonical Scriptures (Gen-Rev)',
        'Source III: Hebrew, Greek & Ge’ez Root Etymologies',
        'Source IV: Patristic Commentaries (Augustine, Chrysostom)'
      ],
      tag: 'Citation Framework',
      keyMetric: '6 Verified Pillars'
    }
  },
  {
    id: 'settings-canonical-link',
    name: 'Bible Canonical Link',
    category: 'Sanctuary Settings',
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    headline: 'Connect Exegesis Scrolls Directly to Online Bible Gateways',
    subheadline: 'BibleGateway, Blue Letter Bible, BibleHub & Asher Wilson Research',
    guestModeDataSource: 'Custom URL configuration field with Quick Fill buttons for BibleGateway, Blue Letter Bible, BibleHub.',
    badge: 'CROSS-REFERENCE GATEWAYS',
    actionCallout: 'Link scriptures directly to your favorite external study website.',
    howToSteps: [
      { step: 1, title: 'Open Canonical Link', desc: 'Navigate to Sanctuary Settings > Bible Canonical Link.' },
      { step: 2, title: 'Choose Quick Preset', desc: 'Click BibleGateway, BibleHub, Blue Letter Bible, or Asher Wilson Research.' },
      { step: 3, title: 'Click Scripture Links', desc: 'Verses in your exegesis scrolls will now open directly in your preferred Bible tool.' }
    ],
    caption: `🔗 Study seamlessly across the web with "Bible Canonical Link"!

XeJesUs allows you to designate your favorite online scripture portal:
📖 BibleGateway
📖 Blue Letter Bible (for interlinear studies)
📖 BibleHub (for parallel translations)
📖 Asher Wilson Ethiopian Bible Research

Every verse in your exegesis scrolls automatically links to your preferred tool for effortless cross-referencing.

#BibleGateway #BlueLetterBible #BibleHub #ScriptureStudy #ChristianTech #XeJesUs`,
    previewData: {
      title: 'Bible Canonical Gateway',
      verseOrTopic: 'Presets: BibleGateway • BibleHub • Blue Letter Bible',
      details: [
        'One-Click Quick Fill URL Configuration',
        'Seamless In-Text Verse Hyperlinking',
        'Asher Wilson Ethiopian Canon Support'
      ],
      tag: 'External Gateways',
      keyMetric: 'Instant Cross-Reference'
    }
  }
];

/**
 * Dynamically synchronizes AD_TOPICS with SANCTUARY_STUDIO_REGISTRY (linked directly to App.tsx navigation).
 * - Automatically surfaces newly added features in the current code version (e.g., Cue Cards).
 * - Automatically derives `requiresPremium` from the live app navigation gates.
 * - Automatically guarantees every Premium-only feature states its Premium Profile requirement
 *   inside "Publication Caption & Hashtags".
 */
export const AD_TOPICS: AdTopicConfig[] = SANCTUARY_STUDIO_REGISTRY.map((reg) => {
  const bespoke = BESPOKE_AD_TOPICS.find((t) => t.id === reg.id);
  const requiresPremium = reg.requiresPremium;

  if (bespoke) {
    return {
      ...bespoke,
      name: reg.name,
      category: reg.category,
      iconKey: reg.iconKey,
      requiresPremium,
      isSubTopic: reg.isSubTopic,
      parentName: reg.parentName,
      caption: ensurePremiumCaptionNotice(bespoke.caption, reg.name, requiresPremium),
      actionCallout:
        requiresPremium && !/premium/i.test(bespoke.actionCallout)
          ? `Requires a XeJesUs Premium Profile — ${bespoke.actionCallout}`
          : bespoke.actionCallout,
    };
  }

  // Dynamic auto-generated ad template for any future feature added to SANCTUARY_NAV_FEATURES
  const autoCaption = ensurePremiumCaptionNotice(
    `✨ Discover "${reg.name}" inside XeJesUs — The Living Exegesis Sanctuary!\n\n${reg.summary}\n\n${reg.defaultTalkingPoints.map((p) => `✨ ${p}`).join('\n')}\n\n👉 Explore at https://xejesus.app\n#XeJesUs #BibleStudy #BiblicalExegesis #ChristianTech`,
    reg.name,
    requiresPremium
  );

  return {
    id: reg.id,
    name: reg.name,
    category: reg.category,
    iconKey: reg.iconKey,
    requiresPremium,
    isSubTopic: reg.isSubTopic,
    parentName: reg.parentName,
    headline: reg.summary,
    subheadline: requiresPremium
      ? `Live Sanctuary Feature (v${CURRENT_APP_VERSION}) • Requires XeJesUs Premium Profile`
      : `Live Sanctuary Feature (v${CURRENT_APP_VERSION})`,
    guestModeDataSource: requiresPremium
      ? `Premium Profile feature synced dynamically from live XeJesUs v${CURRENT_APP_VERSION} navigation.`
      : `Live Sanctuary feature synced dynamically from XeJesUs v${CURRENT_APP_VERSION} navigation.`,
    badge: requiresPremium ? 'PREMIUM FEATURE' : 'SANCTUARY FEATURE',
    actionCallout: requiresPremium
      ? `Requires a XeJesUs Premium Profile to access ${reg.name}.`
      : `Explore ${reg.name} inside the XeJesUs Sanctuary.`,
    howToSteps: [
      { step: 1, title: `Open ${reg.name}`, desc: `Select "${reg.name}" from the XeJesUs Sanctuary navigation menu.` },
      { step: 2, title: 'Explore Insights', desc: reg.defaultTalkingPoints[0] || reg.summary },
      { step: 3, title: 'Apply & Save', desc: reg.defaultTalkingPoints[1] || 'Save your discoveries to your personal Sanctuary archive.' },
    ],
    caption: autoCaption,
    previewData: {
      title: reg.name,
      verseOrTopic: reg.summary,
      details: reg.defaultTalkingPoints.slice(0, 3),
      tag: reg.category,
      keyMetric: requiresPremium ? 'Premium Profile' : `Live in v${CURRENT_APP_VERSION}`,
    },
  };
});

const PREMIUM_TOPIC_NAMES = AD_TOPICS.filter((t) => t.requiresPremium).map((t) => t.name);

export const MASTER_AD_TOPIC: AdTopicConfig = {
  id: 'master-all-features',
  name: 'Master Sanctuary Commercial',
  category: 'Sanctuary Master Showcase',
  headline: 'XeJesUs: The Living Exegesis Sanctuary',
  subheadline: `${AD_TOPICS.length} Live Features (v${CURRENT_APP_VERSION}) • 6 Scholarly Pillars • Cue Cards • AI Voices`,
  guestModeDataSource: `Complete Sanctuary showcase synchronized across all ${AD_TOPICS.length} live modules, settings, scrolls, Cue Cards, and lexicons.`,
  badge: 'COMPLETE SANCTUARY',
  actionCallout: 'Experience the Living Exegesis Sanctuary in Guest Mode or unlock all Premium Profile tools.',
  howToSteps: [
    { step: 1, title: 'Enter Sanctuary', desc: `Sign in or Test Drive as Guest to explore all ${AD_TOPICS.length} live modules.` },
    { step: 2, title: 'Seek & Memorize', desc: 'Explore Koine Greek roots, Ethiopian 81 books, and Premium Digital Cue Cards.' },
    { step: 3, title: 'Extend & Listen', desc: 'Extend saved Scholar chats, hear C.S. Lewis voices, and cross-reference scripture.' }
  ],
  caption: `🌟 XeJesUs: The Complete Living Exegesis Sanctuary (v${CURRENT_APP_VERSION})!

Discover Jesus' authentic 1st Century voice through original Greek, Hebrew, and Ge'ez roots, synthesized across 6 foundational pillars including Asher Wilson's 81-book Ethiopian Bible canon.

✨ Zero-Friction Guest Mode Access & Pre-loaded Exegesis Scrolls
✨ Digital Scripture Cue Cards (Old & New Testament Memorization — Premium Profile)
✨ Then vs Now Chronological Parallels & Exegetical Reports (Premium Profile)
✨ Interactive Lexicon Glossary with Highlight-to-Lookup (Premium Profile)
✨ Extendable & Renamable Saved Chat Sessions + Scholar Voice Narration
✨ Communal Study Groups & Direct Bible Canonical Links

⭐ Note: ${PREMIUM_TOPIC_NAMES.join(', ')} require a XeJesUs Premium Profile.

👉 Explore at https://xejesus.app (Best experienced on desktop or tablet)
#XeJesUs #XeJesUsPremium #BibleStudy #Exegesis #CueCards #Hermeneutics #ChristianTech`,
  previewData: {
    title: 'Master Exegesis Sanctuary',
    verseOrTopic: `${AD_TOPICS.length} Live Features (v${CURRENT_APP_VERSION}) • 6 Pillars • Guest & Premium`,
    details: [
      'Source II: Asher Wilson 81-Book Ethiopian Canon',
      'Digital Cue Cards, Then vs Now & Lexicon (Premium Profile)',
      'Extendable Saved Chats & Historical Scholar Voices'
    ],
    tag: `All ${AD_TOPICS.length} Features`,
    keyMetric: 'Complete Platform'
  }
};

function AdSectionPageMockup({ topic, themeStyle }: { topic: AdTopicConfig; themeStyle: any }) {
  const id = topic.id;

  if (id === 'landing-page') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Sanctuary Entryway • Landing Page Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Live Auth Page
          </span>
        </div>

        {/* Golden Emblem Banner */}
        <div className="flex items-center justify-center gap-3 py-1">
          <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent flex items-center justify-center text-accent shadow-md shrink-0">
            <Sparkles className="w-4 h-4 animate-spin-slow" />
          </div>
          <div>
            <h4 className="font-serif font-black text-sm tracking-tight text-text-primary">XeJesUs</h4>
            <p className="text-[9px] font-sans text-accent font-bold">The divine synthesis of Exegesis & Jesus Christ</p>
          </div>
        </div>

        {/* 2 Primary CTAs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* CTA 1: Sign in with Google */}
          <div className="p-3 rounded-xl bg-ui-card border border-current/20 text-text-primary font-sans font-bold text-xs flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] font-black shrink-0">G</span>
              <div>
                <p className="font-bold text-xs">Enter the Sanctuary</p>
                <p className="text-[9px] opacity-75">Sign in with Google Cloud</p>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-accent shrink-0" />
          </div>

          {/* CTA 2: Test Drive as Guest */}
          <div className="p-3 rounded-xl bg-accent text-bg-primary font-sans font-bold text-xs flex items-center justify-between shadow-md">
            <div className="flex items-center gap-2">
              <span className="p-1 rounded-md bg-black/20 text-bg-primary text-xs">🔑</span>
              <div>
                <p className="font-black text-xs uppercase tracking-wide">Test Drive as Guest</p>
                <p className="text-[9px] opacity-85">Explore Inquiries Read-Only</p>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </div>
        </div>

        {/* Guest Mode Notice Banner */}
        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-[10px]">
          <span className="text-amber-500 shrink-0">🔒</span>
          <p className="font-sans font-medium text-amber-600 dark:text-amber-400 leading-tight">
            <strong className="font-bold">Test Drive Notice:</strong> Read-only exploration of pre-loaded exegesis scrolls and historical voice settings.
          </p>
        </div>

        {/* Guided Tour Video Banner */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-accent/20 text-accent flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </div>
            <div>
              <p className="font-sans font-bold text-[11px]">Guided Sanctuary Orientation Video Tour</p>
              <p className="text-[9px] opacity-75">Learn how to seek truth across 6 foundational scholarly authorities</p>
            </div>
          </div>
          <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-current/10">03:15</span>
        </div>
      </div>
    );
  }

  if (id === 'dashboard') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Pilgrim Headquarters • Dashboard Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            2 Active Inquiries
          </span>
        </div>

        {/* Dashboard Title & Subtitle */}
        <div className="space-y-0.5">
          <h4 className="font-serif font-black text-sm text-text-primary">Exegesis Library</h4>
          <p className="text-[10px] font-sans opacity-75">Welcome back. Continue your journey through the Word.</p>
        </div>

        {/* Amber Lock Banner */}
        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-[10px]">
          <span className="text-amber-500 shrink-0">🔒</span>
          <p className="font-sans font-medium text-amber-600 dark:text-amber-400 leading-tight">
            <strong className="font-bold">Test Drive • Read-Only Mode:</strong> You are previewing pre-loaded inquiries. Login and Enter the Sanctuary to begin new inquiries.
          </p>
        </div>

        {/* Search Bar + Filter Pills */}
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-current/5 border border-current/10 text-xs">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="text-[10px] font-sans opacity-70 truncate">Search inquiries, passages, or themes...</span>
          </div>
          <div className="flex items-center gap-1 shrink-0 text-[9px] font-sans font-bold">
            <span className="px-1.5 py-0.5 rounded bg-accent text-bg-primary">All</span>
            <span className="px-1.5 py-0.5 rounded bg-current/10">Gospels</span>
            <span className="px-1.5 py-0.5 rounded bg-current/10">Epistles</span>
          </div>
        </div>

        {/* 2 Authentic Inquiry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-mono font-bold text-accent">John 11:35</span>
              <span className="opacity-60 text-[9px]">Gospel Narrative</span>
            </div>
            <p className="text-xs font-serif font-bold italic line-clamp-1">"Why did Jesus weep if He already knew He would raise Lazarus?"</p>
            <div className="flex gap-1 flex-wrap pt-0.5">
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-bold">Koine: ἐδάκρυσεν</span>
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-current/10 font-bold">Bethany (al-Eizariya)</span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-mono font-bold text-accent">John 21:11</span>
              <span className="opacity-60 text-[9px]">Post-Resurrection</span>
            </div>
            <p className="text-xs font-serif font-bold italic line-clamp-1">"The theological symbolism of the 153 fish in Peter's net"</p>
            <div className="flex gap-1 flex-wrap pt-0.5">
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-bold">Patristics & G26</span>
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-current/10 font-bold">Sea of Galilee</span>
            </div>
          </div>
        </div>

        {/* Stats Pill Row */}
        <div className="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 pt-1 border-t border-current/10">
          <span>Headquarters: 2 Pre-Loaded Inquiries</span>
          <span className="text-accent">6 Scholarly Pillars Active ✓</span>
        </div>
      </div>
    );
  }

  if (id === 'library') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Sacred Exegesis Scroll • Library Archive
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            6-Source Synthesis
          </span>
        </div>

        {/* Scripture Badge & Title */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent font-mono font-bold text-xs">John 11:35</span>
            <h4 className="font-serif font-bold text-xs">Why Jesus Wept at Lazarus' Tomb</h4>
          </div>
          <span className="text-[9px] font-mono opacity-70">Gospel of John</span>
        </div>

        {/* 6 Authority Pillars Badges Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[9px] font-sans font-bold">
          <span className="px-2 py-0.5 rounded bg-accent/20 text-accent shrink-0 border border-accent/40">I. Canon</span>
          <span className="px-2 py-0.5 rounded bg-current/10 shrink-0">II. Ethiopian 81 Books</span>
          <span className="px-2 py-0.5 rounded bg-current/10 shrink-0">III. Lexicons</span>
          <span className="px-2 py-0.5 rounded bg-current/10 shrink-0">IV. Church Fathers</span>
          <span className="px-2 py-0.5 rounded bg-current/10 shrink-0">V. Archaeology</span>
          <span className="px-2 py-0.5 rounded bg-current/10 shrink-0">VI. Web Grounding</span>
        </div>

        {/* Linguistic Breakdown Card */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-accent text-[11px]">ἐδάκρυσεν (edakrysen) vs ἔκλαυσεν (eklausen)</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-bold">Koine Analysis</span>
          </div>
          <p className="text-[11px] font-serif italic opacity-90 leading-snug">
            Christ shed quiet, sorrowful tears of compassion (edakrysen), distinct from loud funeral wailing (eklausen) exhibited by the crowd.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-current/10">
          <div className="flex items-center gap-1.5 text-[10px] font-sans font-bold text-accent">
            <Headphones className="w-3.5 h-3.5" />
            <span>Listen with Scholar Voice</span>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-accent text-bg-primary text-[10px] font-sans font-bold flex items-center gap-1 shadow-sm">
            <Download className="w-3 h-3" />
            <span>Export 2-Page PDF Scroll</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'seek-word') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Seek the Word • AI Exegesis Tool Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Inquiry Engine
          </span>
        </div>

        <div className="space-y-0.5">
          <h4 className="font-serif font-black text-sm text-text-primary">Seek the Word</h4>
          <p className="text-[10px] font-sans opacity-75">Synthesize scripture across 6 foundational scholarly authorities</p>
        </div>

        {/* Inputs Mockup */}
        <div className="space-y-2 text-xs">
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between">
            <span className="text-[10px] font-sans font-bold opacity-60">Scripture Passage:</span>
            <span className="font-mono font-bold text-accent text-[11px]">Romans 8:28 / John 11:35</span>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-1">
            <span className="text-[10px] font-sans font-bold opacity-60">Theological Inquiry Question:</span>
            <p className="text-xs font-serif italic text-text-primary">
              "Why did Jesus weep if He already knew He would raise Lazarus from the dead?"
            </p>
          </div>
        </div>

        {/* Quick Subject Pills & Depth Selector */}
        <div className="flex items-center justify-between gap-1 text-[9px] font-sans font-bold pt-0.5">
          <div className="flex items-center gap-1">
            <span className="text-text-primary/60">Depth:</span>
            <span className="px-2 py-0.5 rounded bg-accent text-bg-primary font-black">Academic Exegesis ✓</span>
            <span className="px-2 py-0.5 rounded bg-current/10">Levant Historic</span>
          </div>
          <span className="text-accent font-mono text-[9px]">6 Pillars</span>
        </div>

        {/* CTA Button & Read-Only Badge */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-current/10">
          <span className="text-[9px] font-sans font-medium text-amber-500">
            🔒 Guest Mode is Read-Only. Login to seek live.
          </span>
          <div className="px-3 py-1.5 rounded-xl bg-accent text-bg-primary text-[10px] font-sans font-black uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm shrink-0">
            <span>⚡ Begin Exegesis</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'then-vs-now') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Then vs Now • Dual Comparative Chronology
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Antiquity vs 21st Century
          </span>
        </div>

        {/* 4 Category Switcher Tabs */}
        <div className="grid grid-cols-4 gap-1 text-[9px] font-sans font-bold text-center">
          <span className="p-1 rounded-md bg-accent text-bg-primary font-black">🏛️ Place</span>
          <span className="p-1 rounded-md bg-current/10">👥 People</span>
          <span className="p-1 rounded-md bg-current/10">📜 Event</span>
          <span className="p-1 rounded-md bg-current/10">✨ Word</span>
        </div>

        {/* Comparative 2-Column Split */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* THEN Column */}
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-sans font-black uppercase tracking-wider text-amber-500">
                THEN • 33 A.D. Herodian Era
              </span>
              <span className="text-[8px] font-mono opacity-70">Levant Judea</span>
            </div>
            <p className="text-xs font-serif font-bold text-text-primary">Golgotha outside Gennath Gate</p>
            <p className="text-[10px] font-serif italic opacity-85 leading-tight">
              Roman public crucifixion execution hill outside city walls; symbol of Imperial terror and shame.
            </p>
          </div>

          {/* NOW Column */}
          <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-sans font-black uppercase tracking-wider text-sky-400">
                NOW • 21st Century Modern
              </span>
              <span className="text-[8px] font-mono opacity-70">Jerusalem GPS</span>
            </div>
            <p className="text-xs font-serif font-bold text-text-primary">Church of the Holy Sepulchre</p>
            <p className="text-[10px] font-serif italic opacity-85 leading-tight">
              Global sanctuary of veneration; moral mandate to take up one's cross in contemporary ethics.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 pt-1 border-t border-current/10">
          <div className="flex items-center gap-1.5 text-accent">
            <Headphones className="w-3.5 h-3.5" />
            <span>Listen to Comparative Audio</span>
          </div>
          <span className="text-accent">2,000 Years Bridged</span>
        </div>
      </div>
    );
  }

  if (id === 'cue-cards') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Cue Cards • Old & New Testament Memory Studio
            </span>
          </div>
          <span className="text-[10px] font-sans font-black px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-500 flex items-center gap-1">
            <Star className="w-2.5 h-2.5 fill-current" />
            Premium Profile
          </span>
        </div>

        {/* Subject Search Bar */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="font-serif italic truncate">
              "Where Jesus says He is God or says I Am He"
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent text-[9px] font-black uppercase shrink-0">
            OT & NT
          </span>
        </div>

        {/* Split: Curated Verses + Interactive Digital Flip Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Curated Verse List */}
          <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-1.5">
            <span className="text-[9px] font-sans font-black uppercase tracking-wider opacity-70">
              Matched Scriptures (Selected)
            </span>
            <div className="flex items-center justify-between text-[10px] font-sans bg-current/5 px-2 py-1 rounded-lg">
              <span className="font-bold">✓ Exodus 3:14</span>
              <span className="text-[8px] font-black uppercase text-amber-500">OT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-sans bg-accent/15 px-2 py-1 rounded-lg border border-accent/30">
              <span className="font-bold text-accent">✓ John 8:58</span>
              <span className="text-[8px] font-black uppercase text-accent">NT</span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-sans bg-current/5 px-2 py-1 rounded-lg">
              <span className="font-bold">✓ John 10:30</span>
              <span className="text-[8px] font-black uppercase text-emerald-500">NT</span>
            </div>
          </div>

          {/* Interactive Digital Flip Cue Card */}
          <div className="p-3 rounded-xl bg-accent/10 border border-accent/30 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-sans font-black uppercase tracking-wider text-accent">
                Digital Cue Card • 2 / 8
              </span>
              <span className="text-[9px] font-bold text-emerald-500">✓ Mastered</span>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-serif font-bold">John 8:58 (New Testament)</p>
              <p className="text-[10px] font-serif italic opacity-85 leading-snug">
                "Truly, truly, I say to you, before Abraham was, I AM."
              </p>
            </div>
            <div className="flex items-center justify-between text-[9px] font-sans font-bold text-accent pt-1 border-t border-accent/20">
              <span>↻ Tap to Flip</span>
              <span>Create Digital Cue Cards</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'study-groups') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Study Groups • Communal Fellowship Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            3 Members Active
          </span>
        </div>

        {/* Header + Action */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h4 className="font-serif font-bold text-xs">My Study Groups</h4>
            <p className="text-[9px] opacity-75">Communal Exegesis & Shared Theological Inquiries</p>
          </div>
          <span className="text-[9px] font-sans font-bold px-2 py-1 rounded-lg bg-accent text-bg-primary shadow-sm">
            + Form Group
          </span>
        </div>

        {/* Group Circle Card */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-accent text-bg-primary flex items-center justify-center font-bold text-xs">
                🕊️
              </div>
              <span className="font-serif font-bold text-xs">Bethany Study Circle</span>
            </div>
            <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-accent/15 text-accent font-bold">Small Group</span>
          </div>

          {/* Member Avatars Row */}
          <div className="flex items-center gap-1.5 flex-wrap text-[9px] font-sans font-bold">
            <span className="px-2 py-0.5 rounded-full bg-accent/15 text-accent">Elder Thomas (Leader)</span>
            <span className="px-2 py-0.5 rounded-full bg-current/10">Sister Martha</span>
            <span className="px-2 py-0.5 rounded-full bg-current/10">Guest Pilgrim</span>
          </div>
        </div>

        {/* Shared Inquiry Scroll Card */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between text-xs">
          <div className="space-y-0.5">
            <p className="font-serif font-bold text-[11px] line-clamp-1">Shared Study: John 11:35 & The Raising of Lazarus</p>
            <p className="text-[9px] opacity-75">8 discussion replies • 3 small group prayer notes</p>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-accent text-bg-primary font-sans font-bold text-[10px] shrink-0">
            Enter Circle →
          </div>
        </div>
      </div>
    );
  }

  if (id === 'saved-chats') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Saved Chat Sessions • AI Theologian Dialogue
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Voice & Chat Archive
          </span>
        </div>

        {/* Scholar Audio Player Toolbar */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-accent text-bg-primary flex items-center justify-center shrink-0">
              <Play className="w-3 h-3 fill-current ml-0.5" />
            </div>
            <div>
              <p className="font-sans font-bold text-[10px]">Charles Spurgeon (Scholar Voice)</p>
              <div className="w-28 sm:w-36 h-1 rounded-full bg-current/20 mt-1 overflow-hidden">
                <div className="w-1/2 h-full bg-accent rounded-full"></div>
              </div>
            </div>
          </div>
          <span className="text-[9px] font-mono font-bold opacity-75">02:45 / 05:10</span>
        </div>

        {/* Dialog Turn Cards */}
        <div className="space-y-1.5 text-xs">
          <div className="p-2 rounded-xl bg-current/5 text-right space-y-0.5">
            <span className="text-[9px] font-sans font-bold opacity-60">Pilgrim Question:</span>
            <p className="text-[11px] font-serif italic text-text-primary">
              "What is the true distinction between Hebrew 'hesed' and Greek 'agape'?"
            </p>
          </div>
          <div className="p-2 rounded-xl bg-accent/10 border border-accent/20 text-left space-y-0.5">
            <span className="text-[9px] font-sans font-bold text-accent">Sanctuary Scholar Response:</span>
            <p className="text-[11px] font-serif text-text-primary leading-snug">
              Hesed highlights covenant loyalty and steadfast lovingkindness, whereas agape in the New Testament embodies self-emptying sacrificial divine love.
            </p>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-current/10">
          <span className="text-[9px] font-sans font-medium opacity-70">2 Saved Transcripts Available</span>
          <div className="px-2 py-0.5 rounded-md bg-current/10 text-[9px] font-sans font-bold">
            Export Literary Work (PDF)
          </div>
        </div>
      </div>
    );
  }

  if (id === 'reports-menu') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Theological Reports & Analytics Suite Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            100% Grounded
          </span>
        </div>

        {/* Split Left/Right: Seeking Selection & Registry Actions */}
        <div className="flex items-center justify-between text-xs pb-1 border-b border-current/10">
          <div className="space-y-0.5">
            <span className="text-[9px] font-sans font-bold text-text-primary/70 block uppercase">Select a Seeking:</span>
            <span className="font-mono font-bold text-accent text-[11px]">John 11:35 • John 21:11</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-1 rounded-lg bg-accent text-bg-primary text-[9px] font-bold shadow-sm">
              Save PDF
            </span>
            <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-500 text-[9px] font-bold border border-amber-500/30">
              ⭐ Print Registry
            </span>
          </div>
        </div>

        {/* 3 Metric KPI Cards */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-current/5 border border-current/10">
            <span className="text-[9px] font-sans font-bold opacity-60 block uppercase">Study Time</span>
            <span className="text-sm font-mono font-black text-accent">18.5 hrs</span>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10">
            <span className="text-[9px] font-sans font-bold opacity-60 block uppercase">Citation Score</span>
            <span className="text-sm font-mono font-black text-emerald-500">100%</span>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10">
            <span className="text-[9px] font-sans font-bold opacity-60 block uppercase">Canon Books</span>
            <span className="text-sm font-mono font-black text-purple-400">81 Books</span>
          </div>
        </div>

        {/* Testament Distribution Bar */}
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-[9px] font-sans font-bold">
            <span>Canonical Distribution:</span>
            <span className="text-accent">Gospels 45% • Epistles 30% • Torah/OT 25%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-current/15 flex overflow-hidden">
            <div className="w-[45%] bg-accent h-full"></div>
            <div className="w-[30%] bg-sky-500 h-full"></div>
            <div className="w-[25%] bg-amber-600 h-full"></div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'lexicon-glossary') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Lexicon Glossary • Biblical Concordance Format
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            12 Terms Defined
          </span>
        </div>

        {/* Search Bar & Action Buttons */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 p-2 rounded-xl bg-current/5 border border-current/10 text-xs flex-1">
            <Search className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="text-[11px] font-sans opacity-70 truncate">Search Strong's Hebrew, Greek, Ge'ez...</span>
          </div>
          <span className="text-[9px] font-bold px-2 py-1.5 rounded-lg bg-accent text-bg-primary shrink-0">
            + Add Word
          </span>
        </div>

        {/* Alphabet Jump Bar */}
        <div className="flex items-center gap-1 text-[8px] font-mono font-bold overflow-x-auto pb-0.5">
          <span className="px-1.5 py-0.5 rounded bg-accent text-bg-primary">All</span>
          <span className="px-1.5 py-0.5 rounded bg-current/10">A</span>
          <span className="px-1.5 py-0.5 rounded bg-current/10">B</span>
          <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent font-black">H</span>
          <span className="px-1.5 py-0.5 rounded bg-current/10">K</span>
          <span className="px-1.5 py-0.5 rounded bg-current/10">L</span>
          <span className="px-1.5 py-0.5 rounded bg-current/10">Z</span>
        </div>

        {/* Strong's Lexicon Card */}
        <div className="p-2.5 rounded-xl bg-current/5 border border-current/10 space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-base font-serif font-black text-accent tracking-wide">חֶסֶד • Hesed</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-accent/15 text-accent font-bold">Strong's H2617 & G26</span>
          </div>
          <p className="text-[10px] font-mono opacity-75">Transliteration: chesed (kheh'-sed) • Noun Masculine</p>
          <p className="text-xs font-serif italic text-text-primary leading-snug">
            "Steadfast love, covenant faithfulness, and unfailing divine mercy across 248 Old Testament passages."
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 pt-1 border-t border-current/10">
          <span>Connected: Psalms 136:1, Exodus 34:6</span>
          <span className="text-accent">Ge'ez & Greek Cross-Linked</span>
        </div>
      </div>
    );
  }

  if (id === 'settings-profile') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Pilgrim's Profile • Sanctuary Atmosphere Settings
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            3 Visual Themes
          </span>
        </div>

        {/* 3 Atmosphere Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
          <div className="p-2 rounded-xl bg-accent/15 border-2 border-accent text-center space-y-1">
            <span className="text-[10px] font-sans font-black text-accent block uppercase">Modern</span>
            <span className="text-[9px] opacity-80 block">Ivory & Gold</span>
            <span className="text-[8px] font-bold text-accent">Active ✓</span>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 text-center space-y-1 opacity-80">
            <span className="text-[10px] font-sans font-black block uppercase">Midnight</span>
            <span className="text-[9px] opacity-80 block">Deep Obsidian</span>
            <span className="text-[8px] opacity-60">Dark Mode</span>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 text-center space-y-1 opacity-80">
            <span className="text-[10px] font-sans font-black block uppercase">Parchment</span>
            <span className="text-[9px] opacity-80 block">Antique Scroll</span>
            <span className="text-[8px] opacity-60">Codex Warmth</span>
          </div>
        </div>

        {/* Pilgrim Identity */}
        <div className="flex items-center justify-between text-xs pt-1 border-t border-current/10">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-accent text-bg-primary flex items-center justify-center font-bold text-xs">P</div>
            <span className="font-sans font-bold text-[11px]">Guest Pilgrim • guest@xejesus.app</span>
          </div>
          <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-current/10 font-bold">Instant Sync</span>
        </div>
      </div>
    );
  }

  if (id === 'settings-voices') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Scholars Voices • High-Fidelity Audio Personas
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            AI Speech Engine
          </span>
        </div>

        {/* Voice Personas List */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
          <div className="p-2 rounded-xl bg-accent/15 border-2 border-accent space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-sans font-black text-accent uppercase">C.S. Lewis</span>
              <span className="text-[8px] font-bold text-accent">Active ✓</span>
            </div>
            <p className="text-[9px] opacity-85 leading-tight">Oxford Contemplative & Eloquent Tone</p>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-1 opacity-85">
            <span className="text-[10px] font-sans font-black uppercase block">Charles Spurgeon</span>
            <p className="text-[9px] opacity-85 leading-tight">Passionate 19th Century Preacher Tone</p>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-1 opacity-85">
            <span className="text-[10px] font-sans font-black uppercase block">Priscilla Shirer</span>
            <p className="text-[9px] opacity-85 leading-tight">Dynamic, Vibrant Scriptural Exposition</p>
          </div>
        </div>

        {/* Audio Sample Tester */}
        <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-accent text-bg-primary flex items-center justify-center">
              <Play className="w-3 h-3 fill-current ml-0.5" />
            </div>
            <span className="text-[11px] font-sans font-bold">Sample Selected Scholar Voice</span>
          </div>
          <span className="text-[9px] font-mono text-accent font-bold">High Fidelity TTS</span>
        </div>
      </div>
    );
  }

  if (id === 'settings-sources') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Primary Foundational Sources • 6 Scholarly Pillars
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Academic Rigor
          </span>
        </div>

        {/* 6 Pillars Highlight Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-black text-accent uppercase">I. Primary Canonical Bible</span>
            <p className="text-[9px] opacity-80">Genesis to Revelation with original textual cross-referencing</p>
          </div>

          <div className="p-2 rounded-xl bg-accent/10 border border-accent/25 space-y-0.5">
            <span className="text-[10px] font-sans font-black text-accent uppercase">II. Asher Wilson Ethiopian Bible</span>
            <p className="text-[9px] opacity-80">Complete 81 Books preserving 1 Enoch, Jubilees & Meqabyan</p>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-black text-accent uppercase">III. Original Lexicons</span>
            <p className="text-[9px] opacity-80">Strong's Hebrew, Brown-Driver-Briggs & BDAG Greek Concordance</p>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-black text-accent uppercase">IV. Early Church Fathers</span>
            <p className="text-[9px] opacity-80">Patristic commentaries: Chrysostom, Augustine, Irenaeus</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 pt-1 border-t border-current/10">
          <span>All 6 Pillars Integrated into Every Inquiry</span>
          <span className="text-accent">Zero Hallucination Grounding</span>
        </div>
      </div>
    );
  }

  if (id === 'settings-canonical-link') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Bible Canonical Link • External Study Gateways
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Cross-Referencing
          </span>
        </div>

        {/* Quick Fill Preset Buttons */}
        <div className="space-y-1.5">
          <span className="text-[9px] font-sans font-black uppercase tracking-wider opacity-60">Quick-Fill Presets:</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-sans font-bold">
            <span className="p-1.5 rounded-lg bg-accent text-bg-primary text-center font-black">BibleGateway ✓</span>
            <span className="p-1.5 rounded-lg bg-current/10 text-center">Blue Letter Bible</span>
            <span className="p-1.5 rounded-lg bg-current/10 text-center">BibleHub</span>
            <span className="p-1.5 rounded-lg bg-current/10 text-center">Ethiopian Portal</span>
          </div>
        </div>

        {/* Active URL Mockup */}
        <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between text-xs">
          <span className="font-mono text-[10px] text-accent truncate">
            https://www.biblegateway.com/passage/?search={'{verse}'}
          </span>
          <span className="text-[9px] font-sans font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
            Connected ✓
          </span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-[10px] font-sans font-bold opacity-80 pt-1 border-t border-current/10">
          <span>Verses in Exegesis Scrolls Hyperlink Directly</span>
          <span className="text-accent">One-Click Lookup</span>
        </div>
      </div>
    );
  }

  if (id === 'master-all-features') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              XeJesUs Sanctuary • Master Commercial Showcase
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            All {AD_TOPICS.length} Features
          </span>
        </div>

        {/* Master 6-Pillar Platform Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">1. Sanctuary Portal</span>
            <p className="text-[9px] opacity-75">Guest Mode & Google Sign-In with instant access</p>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">2. Exegesis Scrolls</span>
            <p className="text-[9px] opacity-75">Lazarus (John 11:35) & 153 Fish (John 21:11)</p>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">3. Cue Cards ★</span>
            <p className="text-[9px] opacity-75">OT & NT Subject Search + Digital Memory Decks (Premium)</p>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">4. Then vs Now ★</span>
            <p className="text-[9px] opacity-75">33 A.D. Herodian Antiquity to 21st Century (Premium)</p>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">5. Saved Chats & Groups</span>
            <p className="text-[9px] opacity-75">Extend & Rename Sessions + Scholar Audio</p>
          </div>
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 space-y-0.5">
            <span className="text-[10px] font-sans font-bold text-accent block">6. Lexicon & Reports ★</span>
            <p className="text-[9px] opacity-75">Strong's Roots & Exegetical Audits (Premium)</p>
          </div>
        </div>

        {/* Asher Wilson Ethiopian Canon Banner */}
        <div className="p-2 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="text-accent font-bold">📜</span>
            <span className="font-serif font-bold text-[11px] text-accent">Source II: Asher Wilson's Ethiopian Canon (81 Books) Included</span>
          </div>
          <span className="text-[9px] font-sans font-bold px-2 py-0.5 rounded bg-accent text-bg-primary">
            1 Enoch & Jubilees
          </span>
        </div>
      </div>
    );
  }

  // Sanctuary Settings Hub Card
  if (id === 'sanctuary-settings') {
    return (
      <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
        <div className="flex items-center justify-between pb-2 border-b border-current/10">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-sans font-black uppercase tracking-wider">
              Sanctuary Settings Hub • 4 Control Centers
            </span>
          </div>
          <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
            Preferences
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center gap-2">
            <User className="w-4 h-4 text-accent shrink-0" />
            <div>
              <p className="font-sans font-bold text-[11px]">Pilgrim's Profile</p>
              <p className="text-[9px] opacity-75">Atmosphere themes (Modern, Midnight, Parchment)</p>
            </div>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center gap-2">
            <Mic className="w-4 h-4 text-purple-400 shrink-0" />
            <div>
              <p className="font-sans font-bold text-[11px]">Scholars Voices</p>
              <p className="text-[9px] opacity-75">C.S. Lewis, Spurgeon & custom preacher personas</p>
            </div>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center gap-2">
            <Library className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <p className="font-sans font-bold text-[11px]">Primary Foundational Sources</p>
              <p className="text-[9px] opacity-75">Canonical Bible, Ethiopian 81 Books & Patristics</p>
            </div>
          </div>

          <div className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-400 shrink-0" />
            <div>
              <p className="font-sans font-bold text-[11px]">Bible Canonical Link</p>
              <p className="text-[9px] opacity-75">Direct external link to BibleGateway & Blue Letter Bible</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dynamic Preview Fallback for any newly added live Sanctuary feature
  return (
    <div className={`p-4 rounded-2xl ${themeStyle.innerCard} border space-y-3`}>
      <div className="flex items-center justify-between pb-2 border-b border-current/10 gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-[10px] font-sans font-black uppercase tracking-wider">
            {topic.previewData.title} • {topic.previewData.tag}
          </span>
        </div>
        <span className="text-[10px] font-sans font-bold px-2 py-0.5 rounded-md bg-accent/15 text-accent">
          {topic.previewData.keyMetric}
        </span>
      </div>

      {topic.previewData.verseOrTopic && (
        <p className="text-xs font-serif font-bold">{topic.previewData.verseOrTopic}</p>
      )}

      <div className="space-y-1.5">
        {topic.previewData.details.map((detail, idx) => (
          <div key={idx} className="p-2 rounded-xl bg-current/5 border border-current/10 flex items-center gap-2 text-xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="text-[11px] font-sans font-medium">{detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminAdStudio() {
  const [selectedTopicId, setSelectedTopicId] = useState<string>('landing-page');
  const [viewMode, setViewMode] = useState<'dual' | 'graphic' | 'script'>('dual');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [adTheme, setAdTheme] = useState<AdTheme>('modern');
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; isRunning: boolean } | null>(null);
  const [editableCaption, setEditableCaption] = useState<string>(() => {
    return AD_TOPICS[0].caption;
  });

  // Written Script States
  const [scriptFormat, setScriptFormat] = useState<ScriptFormat>('60s-commercial');
  const [customScripts, setCustomScripts] = useState<Record<string, string>>({});
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Fullscreen Teleprompter States
  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [prompterFontSize, setPrompterFontSize] = useState(32);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const prompterContentRef = useRef<HTMLDivElement>(null);

  // Gemini AI Customizer States
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiAudience, setAiAudience] = useState<TargetAudience>('general-seekers');
  const [aiTone, setAiTone] = useState<ScriptTone>('inspiring-pastoral');
  const [aiCustomNotes, setAiCustomNotes] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null);

  const adCardRef = useRef<HTMLDivElement>(null);

  const isMasterTopic = selectedTopicId === 'master-all-features';
  const selectedTopic = isMasterTopic
    ? MASTER_AD_TOPIC
    : (AD_TOPICS.find(t => t.id === selectedTopicId) || AD_TOPICS[0]);

  // Resolve current active script item and text
  const defaultScriptItem: AdScriptItem = isMasterTopic
    ? MASTER_ALL_FEATURES_SCRIPT
    : getScriptForTopic(selectedTopicId, scriptFormat);

  const scriptKey = `${selectedTopicId}_${scriptFormat}`;
  const currentScriptText = customScripts[scriptKey] !== undefined
    ? customScripts[scriptKey]
    : defaultScriptItem.fullScript;

  // Cleanup speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Teleprompter Keyboard Shortcuts
  useEffect(() => {
    if (!showTeleprompter) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setIsAutoScrolling(prev => !prev);
      } else if (e.code === 'Escape') {
        setShowTeleprompter(false);
        setIsAutoScrolling(false);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setScrollSpeed(prev => Math.min(prev + 1, 6));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setScrollSpeed(prev => Math.max(prev - 1, 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showTeleprompter]);

  // Teleprompter Auto-scroll Loop
  useEffect(() => {
    if (!showTeleprompter || !isAutoScrolling) return;
    let animId: number;
    const scrollStep = () => {
      if (prompterContentRef.current) {
        prompterContentRef.current.scrollTop += scrollSpeed * 0.7;
      }
      animId = requestAnimationFrame(scrollStep);
    };
    animId = requestAnimationFrame(scrollStep);
    return () => cancelAnimationFrame(animId);
  }, [showTeleprompter, isAutoScrolling, scrollSpeed]);

  const handleSelectTopic = (topic: AdTopicConfig) => {
    setSelectedTopicId(topic.id);
    setEditableCaption(topic.caption);
    if (scriptFormat === 'master-commercial') {
      setScriptFormat('60s-commercial');
    }
  };

  const handleSelectMasterTopic = () => {
    setSelectedTopicId('master-all-features');
    setScriptFormat('master-commercial');
    setEditableCaption(MASTER_AD_TOPIC.caption);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(editableCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    } catch (err) {
      console.error("Failed to copy caption", err);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(currentScriptText);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch (err) {
      console.error("Failed to copy script", err);
    }
  };

  const handleScriptTextChange = (newText: string) => {
    setCustomScripts(prev => ({
      ...prev,
      [scriptKey]: newText
    }));
  };

  const handleResetScript = () => {
    setCustomScripts(prev => {
      const copy = { ...prev };
      delete copy[scriptKey];
      return copy;
    });
  };

  const handleToggleVoiceover = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      alert("Speech synthesis is not supported on this browser.");
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    // Extract spoken narrative text: skip bracketed lines [Visual: ...], [0:00 - 0:10], [Audio: ...]
    // and strip VOICEOVER: / NARRATOR: prefixes
    const lines = currentScriptText.split('\n');
    const spokenLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('[') && line.endsWith(']')) continue;
      if (line.startsWith('[Visual') || line.startsWith('[Audio') || line.startsWith('[Graphic')) continue;

      let clean = line;
      clean = clean.replace(/^(VOICEOVER|NARRATOR|HOST|SPEAKER|PRESENTER):\s*"?/i, '');
      if (clean.endsWith('"')) {
        clean = clean.slice(0, -1);
      }
      clean = clean.replace(/\[.*?\]/g, '').trim();

      if (clean.length > 0) {
        spokenLines.push(clean);
      }
    }

    const fullSpokenText = spokenLines.join(' ');
    if (!fullSpokenText) {
      alert("No spoken lines detected to narrate. Ensure the script contains dialogue lines.");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(fullSpokenText);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Daniel') || v.name.includes('Alex') || v.name.includes('Samantha')));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleDownloadScript = (formatExt: 'txt' | 'md') => {
    const topicTitle = isMasterTopic ? 'XeJesUs Master All-Features Commercial' : selectedTopic.name;
    const cleanFilename = `xejesus-ad-script-${isMasterTopic ? 'master' : selectedTopic.id}-${scriptFormat}.${formatExt}`;

    let content = '';
    const wordCount = currentScriptText.split(/\s+/).filter(Boolean).length;

    if (formatExt === 'md') {
      content = `# XeJesUs Advertising & Narration Script
**Sanctuary Feature:** ${topicTitle}  
**Access Tier:** ${selectedTopic.requiresPremium ? 'XeJesUs Premium Profile Required' : 'Standard / Guest Preview Available'}  
**App Code Version:** v${CURRENT_APP_VERSION}  
**Format:** ${scriptFormat}  
**Estimated Run-Time:** ${defaultScriptItem.durationEstimate}  
**Word Count:** ~${wordCount} words  

---

### Key Features Explained & Highlighted
${defaultScriptItem.keyFeaturesSummary.map((f, i) => `${i + 1}. **${f}**`).join('\n')}

---

### Call To Action
> "${defaultScriptItem.callToAction}"

---

### Production Script (Timestamps, Visual Cues & Spoken Voiceover)
\`\`\`text
${currentScriptText}
\`\`\`

---
*Created with the XeJesUs Admin Marketing & Exegesis Studio*
`;
    } else {
      content = `======================================================================
XEJESUS ADVERTISING & NARRATION SCRIPT
Sanctuary Feature: ${topicTitle}
Access Tier: ${selectedTopic.requiresPremium ? 'XeJesUs Premium Profile Required' : 'Standard / Guest Preview Available'}
App Code Version: v${CURRENT_APP_VERSION}
Format: ${scriptFormat}
Estimated Run-Time: ${defaultScriptItem.durationEstimate}
Word Count: ~${wordCount} words
======================================================================

KEY FEATURES EXPLAINED IN THIS SCRIPT:
${defaultScriptItem.keyFeaturesSummary.map((f, i) => `[${i + 1}] ${f}`).join('\n')}

CALL TO ACTION:
"${defaultScriptItem.callToAction}"

======================================================================
PRODUCTION SCRIPT (TIMESTAMPS, VISUAL CUES & SPOKEN VOICEOVER):
======================================================================
${currentScriptText}

======================================================================
Created with the XeJesUs Admin Marketing & Exegesis Studio
`;
    }

    const blob = new Blob([content], { type: formatExt === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = cleanFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  };

  const handleGenerateAiCustomScript = async () => {
    setIsGeneratingAi(true);
    setAiStatusMessage(null);
    try {
      const topicName = isMasterTopic 
        ? `Complete XeJesUs Sanctuary (All ${AD_TOPICS.length} Features)` 
        : selectedTopic.name;

      const result = await generateAdScript({
        topicName,
        topicCategory: selectedTopic.category,
        format: scriptFormat,
        targetAudience: aiAudience,
        tone: aiTone,
        customInstructions: aiCustomNotes,
        keyFeatures: defaultScriptItem.keyFeaturesSummary,
        requiresPremium: Boolean(selectedTopic.requiresPremium)
      });

      if (result && result.fullScript) {
        setCustomScripts(prev => ({
          ...prev,
          [scriptKey]: result.fullScript
        }));
        setAiStatusMessage("Script tailored successfully with Gemini!");
        setTimeout(() => {
          setShowAiModal(false);
          setAiStatusMessage(null);
        }, 1200);
      } else {
        alert("Could not generate script. Please try again.");
      }
    } catch (err) {
      console.error("AI Script generation error:", err);
      alert("Error generating script with AI. Check console or try again.");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleDownloadSingleImage = async (formatTitle: string) => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const canvas = renderAdToCanvas(selectedTopic, aspectRatio, adTheme);
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const cleanName = selectedTopic.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      link.download = `xejesus-ad-${cleanName}-${aspectRatio.replace(':', 'x')}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to export ad image", error);
      alert("Image export encountered an error.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadAllBundle = async () => {
    if (batchProgress?.isRunning) return;
    setBatchProgress({ current: 0, total: AD_TOPICS.length, isRunning: true });

    for (let i = 0; i < AD_TOPICS.length; i++) {
      const topic = AD_TOPICS[i];
      setSelectedTopicId(topic.id);
      setEditableCaption(topic.caption);
      setBatchProgress({ current: i + 1, total: AD_TOPICS.length, isRunning: true });

      try {
        const canvas = renderAdToCanvas(topic, aspectRatio, adTheme);
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        const cleanName = topic.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
        link.download = `xejesus-ad-${i + 1}-${cleanName}-${aspectRatio.replace(':', 'x')}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (e) {
        console.warn(`Could not export ${topic.name}:`, e);
      }

      await new Promise(r => setTimeout(r, 100));
    }

    setBatchProgress(null);
  };

  // Dynamic styling variables based on theme
  const getThemeClasses = () => {
    switch (adTheme) {
      case 'parchment':
        return {
          cardBg: 'bg-[#f4ebe1] text-[#1c140d] border-[#cbb396]',
          cardHeader: 'bg-[#eadcc9] border-[#d8c5ad]',
          accentText: 'text-[#8b5a2b]',
          accentBg: 'bg-[#8b5a2b]/15 text-[#8b5a2b]',
          badgeBg: 'bg-[#8b5a2b] text-white',
          innerCard: 'bg-[#fdfaf5] border-[#d8c5ad] shadow-sm',
          footerBg: 'bg-[#e4d4bd] border-[#cbb396]'
        };
      case 'midnight':
        return {
          cardBg: 'bg-[#060b19] text-[#f8fafc] border-[#1e293b]',
          cardHeader: 'bg-[#0f172a] border-[#1e293b]',
          accentText: 'text-[#38bdf8]',
          accentBg: 'bg-[#38bdf8]/15 text-[#38bdf8]',
          badgeBg: 'bg-[#38bdf8] text-[#060b19]',
          innerCard: 'bg-[#0b1329] border-[#1e293b] shadow-sm',
          footerBg: 'bg-[#0a1024] border-[#1e293b]'
        };
      case 'modern':
      default:
        return {
          cardBg: 'bg-[#090d16] text-[#ffffff] border-[#cb9f43]/40',
          cardHeader: 'bg-[#111827] border-[#cb9f43]/30',
          accentText: 'text-[#cb9f43]',
          accentBg: 'bg-[#cb9f43]/15 text-[#cb9f43]',
          badgeBg: 'bg-[#cb9f43] text-[#090d16]',
          innerCard: 'bg-[#131b2e] border-[#cb9f43]/20 shadow-sm',
          footerBg: 'bg-[#0d1424] border-[#cb9f43]/30'
        };
    }
  };

  const themeStyle = getThemeClasses();

  // Aspect ratio sizing
  const getAspectClass = () => {
    switch (aspectRatio) {
      case '16:9':
        return 'aspect-[16/9] max-w-4xl';
      case '9:16':
        return 'aspect-[9/16] max-w-sm';
      case '1:1':
      default:
        return 'aspect-square max-w-xl';
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Station Header */}
      <div className="bg-ui-card rounded-[2.5rem] p-8 md:p-10 border border-ui-border shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5">
          <Megaphone className="w-64 h-64 text-accent" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-accent text-bg-primary text-[10px] font-sans font-black uppercase tracking-[0.25em]">
                ADMIN MARKETING & HOW-TO STUDIO
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                {AD_TOPICS.length} LIVE FEATURES • v{CURRENT_APP_VERSION}
              </span>
              <span className="px-3 py-1 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-400 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Scroll className="w-3 h-3" />
                WRITTEN SCRIPTS & AUDIO VOICEOVER
              </span>
            </div>
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-text-primary">
              Advertisement Graphics & Written Script Studio
            </h2>
            <p className="text-sm text-text-primary font-medium max-w-3xl leading-relaxed">
              Dynamically synced with live XeJesUs v{CURRENT_APP_VERSION} features. Generate publication-grade promotional images, step-by-step How-To guides, captions, and written production scripts—automatically noting Premium Profile requirements wherever applicable.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            {/* View Mode Switcher */}
            <div className="bg-ui-sidebar p-1 rounded-2xl border border-ui-border flex items-center gap-1">
              <button
                onClick={() => setViewMode('dual')}
                className={`px-3.5 py-2 rounded-xl text-xs font-sans font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'dual'
                    ? 'bg-accent text-bg-primary shadow-sm'
                    : 'text-text-primary hover:text-accent'
                }`}
                title="View Graphic and Written Script simultaneously"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Dual View</span>
              </button>
              <button
                onClick={() => setViewMode('script')}
                className={`px-3.5 py-2 rounded-xl text-xs font-sans font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'script'
                    ? 'bg-accent text-bg-primary shadow-sm'
                    : 'text-text-primary hover:text-accent'
                }`}
                title="Focus on Written Advertising Script & Voiceover"
              >
                <Scroll className="w-3.5 h-3.5" />
                <span>Written Script</span>
              </button>
              <button
                onClick={() => setViewMode('graphic')}
                className={`px-3.5 py-2 rounded-xl text-xs font-sans font-bold transition-all flex items-center gap-1.5 ${
                  viewMode === 'graphic'
                    ? 'bg-accent text-bg-primary shadow-sm'
                    : 'text-text-primary hover:text-accent'
                }`}
                title="Focus on Visual Graphic & Canvas export"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Visual Graphic</span>
              </button>
            </div>

            <button
              onClick={() => handleDownloadSingleImage('Single')}
              disabled={isExporting || batchProgress?.isRunning}
              className="px-5 py-3 rounded-2xl bg-accent text-bg-primary font-sans font-black text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-accent/25 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Generating...' : 'Download PNG'}</span>
            </button>

            <button
              onClick={handleDownloadAllBundle}
              disabled={batchProgress?.isRunning}
              className="px-5 py-3 rounded-2xl bg-ui-sidebar border border-ui-border text-text-primary font-sans font-bold text-xs uppercase tracking-widest hover:bg-accent hover:text-bg-primary transition-all flex items-center gap-2"
            >
              <Layers className="w-4 h-4 text-accent" />
              <span>{batchProgress?.isRunning ? `(${batchProgress.current}/${batchProgress.total})...` : `All ${AD_TOPICS.length} Ads`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Topic Selector on Left, Interactive Ad Preview & Script on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Master Commercial + Dynamic Live Sanctuary Feature Buttons (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-ui-card rounded-[2rem] border border-ui-border p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-sans font-black text-accent uppercase tracking-[0.3em] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Select Sanctuary Feature
              </h3>
              <span className="text-[10px] text-text-primary font-bold">{AD_TOPICS.length} Live + Master</span>
            </div>

            {/* Master Commercial Highlight Button */}
            <div className="mb-4">
              <button
                onClick={handleSelectMasterTopic}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all relative overflow-hidden group ${
                  isMasterTopic
                    ? 'bg-gradient-to-r from-accent/25 via-accent/15 to-transparent border-accent shadow-md shadow-accent/20'
                    : 'bg-ui-sidebar/80 hover:bg-ui-sidebar border-accent/40 text-text-primary'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-accent text-bg-primary text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    MASTER SHOWCASE
                  </span>
                  <span className="text-[10px] font-mono text-accent font-bold">90-120s</span>
                </div>
                <div className="text-xs font-sans font-bold text-text-primary group-hover:text-accent transition-colors flex items-center justify-between">
                  <span>🌟 Master Sanctuary Commercial</span>
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isMasterTopic ? 'translate-x-1 text-accent' : 'opacity-40'}`} />
                </div>
                <p className="text-[11px] text-text-primary/75 mt-0.5 line-clamp-1">
                  Complete walkthrough covering all {AD_TOPICS.length} live sanctuary features
                </p>
              </button>
            </div>

            {/* Dynamic Topics Grouped by Live Sanctuary Categories */}
            <div className="space-y-6 max-h-[760px] overflow-y-auto pr-1">
              {SANCTUARY_CATEGORIES_ORDER.map(({ category, displayLabel }) => {
                const primaryTopics = AD_TOPICS.filter((t) => t.category === category && !t.isSubTopic);
                const subTopics = AD_TOPICS.filter((t) => t.category === category && t.isSubTopic);
                if (primaryTopics.length === 0 && subTopics.length === 0) return null;

                const renderTopicIcon = (topic: AdTopicConfig, sizeClass = 'w-4 h-4 shrink-0') => {
                  switch (topic.iconKey) {
                    case 'home': return <HomeIcon className={sizeClass} />;
                    case 'monitor': return <Monitor className={sizeClass} />;
                    case 'book-open': return <BookOpen className={sizeClass} />;
                    case 'search': return <Search className={sizeClass} />;
                    case 'compass': return <Compass className={sizeClass} />;
                    case 'layers': return <Layers className={sizeClass} />;
                    case 'users': return <Users className={sizeClass} />;
                    case 'history': return <History className={sizeClass} />;
                    case 'file-text': return <FileText className={sizeClass} />;
                    case 'graduation-cap': return <GraduationCap className={sizeClass} />;
                    case 'settings': return <SettingsIcon className={sizeClass} />;
                    case 'user': return <User className={`${sizeClass} text-accent`} />;
                    case 'mic': return <Mic className={`${sizeClass} text-purple-400`} />;
                    case 'library': return <Library className={`${sizeClass} text-amber-500`} />;
                    case 'globe': return <Globe className={`${sizeClass} text-blue-400`} />;
                    default: return <Sparkles className={sizeClass} />;
                  }
                };

                return (
                  <div key={category}>
                    <p className="text-[10px] font-sans font-black uppercase tracking-wider text-text-primary/70 mb-2 px-2">
                      {displayLabel}
                    </p>
                    <div className="space-y-1.5">
                      {primaryTopics.map((t) => {
                        const active = t.id === selectedTopicId;
                        return (
                          <button
                            key={t.id}
                            onClick={() => handleSelectTopic(t)}
                            className={`w-full text-left px-4 py-3 rounded-xl transition-all flex items-center justify-between gap-2 group ${
                              active
                                ? 'bg-accent text-bg-primary font-bold shadow-md shadow-accent/20 translate-x-1'
                                : 'bg-ui-sidebar/50 hover:bg-ui-sidebar border border-ui-border text-text-primary'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {renderTopicIcon(t)}
                              <span className="text-xs font-sans tracking-tight truncate">{t.name}</span>
                              {t.requiresPremium && (
                                <span
                                  title="Requires XeJesUs Premium Profile"
                                  className={`px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider inline-flex items-center gap-0.5 shrink-0 ${
                                    active
                                      ? 'bg-bg-primary/20 text-bg-primary'
                                      : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                                  }`}
                                >
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                  PREMIUM
                                </span>
                              )}
                            </div>
                            <ChevronRight className={`w-3.5 h-3.5 shrink-0 transition-transform ${active ? 'translate-x-1' : 'opacity-40 group-hover:opacity-100'}`} />
                          </button>
                        );
                      })}

                      {subTopics.length > 0 && (
                        <div className="pl-4 space-y-1.5 border-l-2 border-accent/20 mt-1">
                          {subTopics.map((t) => {
                            const active = t.id === selectedTopicId;
                            return (
                              <button
                                key={t.id}
                                onClick={() => handleSelectTopic(t)}
                                className={`w-full text-left px-3.5 py-2.5 rounded-xl transition-all flex items-center justify-between group text-xs ${
                                  active
                                    ? 'bg-accent text-bg-primary font-bold shadow-sm translate-x-1'
                                    : 'bg-ui-card hover:bg-ui-sidebar/80 border border-ui-border/60 text-text-primary'
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  {renderTopicIcon(t, 'w-3.5 h-3.5 shrink-0')}
                                  <span className="truncate">{t.name}</span>
                                </div>
                                <ChevronRight className={`w-3 h-3 shrink-0 ${active ? 'opacity-100' : 'opacity-30'}`} />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Graphic Studio and Written Script Studio (8 Cols) */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* 1. VISUAL GRAPHIC & HOW-TO GENERATOR */}
          {(viewMode === 'graphic' || viewMode === 'dual') && (
            <div className="space-y-6">
              {/* Controls Bar: Theme & Aspect Ratio */}
              <div className="bg-ui-card rounded-2xl border border-ui-border p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
            {/* Aspect Ratio Switcher */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-sans font-black uppercase tracking-wider text-text-primary mr-1">
                Format:
              </span>
              <button
                onClick={() => setAspectRatio('1:1')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold flex items-center gap-1.5 transition-all ${
                  aspectRatio === '1:1' 
                    ? 'bg-accent text-bg-primary shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                <span>1:1 Square (Post)</span>
              </button>
              <button
                onClick={() => setAspectRatio('16:9')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold flex items-center gap-1.5 transition-all ${
                  aspectRatio === '16:9' 
                    ? 'bg-accent text-bg-primary shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>16:9 Banner</span>
              </button>
              <button
                onClick={() => setAspectRatio('9:16')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold flex items-center gap-1.5 transition-all ${
                  aspectRatio === '9:16' 
                    ? 'bg-accent text-bg-primary shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>9:16 Story</span>
              </button>
            </div>

            {/* Atmosphere Theme Switcher */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-sans font-black uppercase tracking-wider text-text-primary mr-1">
                Theme:
              </span>
              <button
                onClick={() => setAdTheme('modern')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold transition-all ${
                  adTheme === 'modern' 
                    ? 'bg-accent text-bg-primary shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                Modern
              </button>
              <button
                onClick={() => setAdTheme('parchment')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold transition-all ${
                  adTheme === 'parchment' 
                    ? 'bg-[#8b5a2b] text-white shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                Parchment
              </button>
              <button
                onClick={() => setAdTheme('midnight')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-bold transition-all ${
                  adTheme === 'midnight' 
                    ? 'bg-[#38bdf8] text-[#060b19] shadow-sm' 
                    : 'bg-ui-sidebar border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                Midnight
              </button>
            </div>
          </div>

          {/* Interactive Live Ad Preview Card Container */}
          <div className="flex justify-center bg-bg-primary/60 p-4 md:p-8 rounded-[2.5rem] border border-ui-border overflow-x-auto shadow-inner">
            <div 
              ref={adCardRef}
              className={`w-full ${getAspectClass()} ${themeStyle.cardBg} rounded-[2rem] border-2 shadow-2xl p-6 md:p-8 flex flex-col justify-between relative overflow-hidden select-none transition-all duration-300`}
            >
              {/* Background watermark icon */}
              <div className="absolute top-4 right-4 opacity-5 pointer-events-none">
                <BookOpen className="w-56 h-56" />
              </div>

              {/* Top Ad Header */}
              <div className="relative z-10 flex items-center justify-between pb-4 border-b border-current/15 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-bg-primary font-black shadow-md">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-black text-lg tracking-tight">XeJesUs</span>
                      <span className="text-[10px] uppercase font-sans tracking-widest font-bold px-2 py-0.5 rounded bg-current/10">
                        SANCTUARY HOW-TO
                      </span>
                    </div>
                    <p className="text-[11px] font-sans font-bold opacity-75">Faith through Understanding</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-[10px] font-sans font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${themeStyle.badgeBg} shadow-sm`}>
                    {selectedTopic.badge}
                  </span>
                </div>
              </div>

              {/* Center Ad Hero Section */}
              <div className="relative z-10 py-4 space-y-4 my-auto">
                <div className="space-y-1">
                  <span className={`text-xs font-sans font-black uppercase tracking-[0.25em] ${themeStyle.accentText}`}>
                    {selectedTopic.name} • {selectedTopic.category}
                  </span>
                  <h3 className="text-2xl md:text-3xl font-serif font-bold leading-tight">
                    {selectedTopic.headline}
                  </h3>
                  <p className="text-xs md:text-sm font-sans font-medium opacity-85 leading-relaxed">
                    {selectedTopic.subheadline}
                  </p>
                </div>

                {/* Page-Specific Authentic UX Layout Mockup matching current APP */}
                <AdSectionPageMockup topic={selectedTopic} themeStyle={themeStyle} />

                {/* Step-by-Step "How To" 1-2-3 Guide Badges */}
                <div className="space-y-2 pt-1">
                  <div className="text-[10px] font-sans font-black uppercase tracking-[0.2em] opacity-80">
                    Step-by-Step How To:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {selectedTopic.howToSteps.map((step) => (
                      <div 
                        key={step.step}
                        className={`p-3 rounded-xl ${themeStyle.innerCard} border flex flex-col justify-between gap-1 shadow-sm`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-full ${themeStyle.badgeBg} flex items-center justify-center text-[10px] font-sans font-black`}>
                            {step.step}
                          </span>
                          <span className="text-xs font-sans font-black uppercase tracking-tight">{step.title}</span>
                        </div>
                        <p className="text-[11px] font-sans font-medium opacity-80 leading-snug">
                          {step.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Footer Callout */}
              <div className="relative z-10 pt-4 border-t border-current/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-sans font-black uppercase tracking-wider opacity-75 flex items-center gap-1.5">
                    {selectedTopic.requiresPremium ? (
                      <>
                        <Crown className="w-3 h-3 text-amber-400" />
                        <span>XeJesUs Premium Profile Required</span>
                      </>
                    ) : (
                      <span>Verified Sanctuary Flow</span>
                    )}
                  </span>
                  <p className="font-sans font-bold">
                    {selectedTopic.actionCallout}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-3 py-1.5 rounded-xl bg-accent text-bg-primary font-sans font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                    <span>xejesus.app</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Social Media Caption & Copy Controls */}
          <div className="bg-ui-card rounded-[2rem] border border-ui-border p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs font-sans font-black text-accent uppercase tracking-[0.3em] flex items-center gap-2">
                    <Copy className="w-4 h-4" />
                    Publication Caption & Hashtags
                  </h4>
                  {selectedTopic.requiresPremium && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-500 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Premium Profile Disclosure Included
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-primary font-medium">
                  Pre-formatted for X/Twitter, Instagram, LinkedIn, Facebook, and Church Newsletters.
                </p>
              </div>

              <button
                onClick={handleCopyCaption}
                className={`px-4 py-2 rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm ${
                  copiedCaption 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-accent text-bg-primary hover:scale-105 active:scale-95'
                }`}
              >
                {copiedCaption ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCaption ? 'Copied to Clipboard!' : 'Copy Caption & Tags'}</span>
              </button>
            </div>

            {/* Editable Caption Textarea */}
            <div className="relative">
              <textarea
                value={editableCaption}
                onChange={(e) => setEditableCaption(e.target.value)}
                rows={7}
                className="w-full bg-bg-primary/70 border border-ui-border rounded-2xl p-4 text-xs font-sans text-text-primary focus:outline-none focus:border-accent leading-relaxed shadow-inner"
                placeholder="Enter social media caption..."
              />
            </div>

            {/* Quick Guest Data Summary */}
            <div className="p-4 rounded-xl bg-ui-sidebar/60 border border-ui-border flex items-start gap-3 text-xs">
              <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div>
                <span className="font-sans font-black text-text-primary uppercase tracking-wider text-[10px] block mb-0.5">
                  {selectedTopic.requiresPremium ? 'Premium Profile Access & Snapshot:' : 'Guest Mode Data Snapshot Used:'}
                </span>
                <p className="text-text-primary font-medium text-[11px] leading-relaxed">
                  {selectedTopic.guestModeDataSource}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. WRITTEN ADVERTISING SCRIPT & VOICEOVER GUIDE (Script or Dual) */}
      {/* ========================================================= */}
      {(viewMode === 'script' || viewMode === 'dual') && (
        <div className="bg-ui-card rounded-[2.5rem] border-2 border-accent/40 p-6 md:p-8 shadow-xl space-y-6">
          
          {/* Script Station Header & Title */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-ui-border">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-accent text-bg-primary text-[10px] font-sans font-black uppercase tracking-[0.2em] flex items-center gap-1.5">
                  <Scroll className="w-3.5 h-3.5" />
                  WRITTEN ADVERTISING SCRIPT & VOICEOVER GUIDE
                </span>
                <span className="px-3 py-1 rounded-full bg-ui-sidebar border border-ui-border text-text-primary text-[10px] font-mono font-bold">
                  ⏱️ {defaultScriptItem.durationEstimate}
                </span>
                <span className="px-3 py-1 rounded-full bg-ui-sidebar border border-ui-border text-text-primary text-[10px] font-mono font-bold">
                  📝 ~{currentScriptText.split(/\s+/).filter(Boolean).length} words
                </span>
                {selectedTopic.requiresPremium && (
                  <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/35 text-amber-500 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    PREMIUM PROFILE REQUIRED (STATED IN SCRIPT)
                  </span>
                )}
                {isMasterTopic && (
                  <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-500 text-[10px] font-black uppercase tracking-wider">
                    🌟 ALL {AD_TOPICS.length} SANCTUARY FEATURES INCLUDED
                  </span>
                )}
              </div>
              <h3 className="text-xl md:text-2xl font-serif font-bold text-text-primary">
                {defaultScriptItem.title}
              </h3>
              <p className="text-xs text-text-primary font-medium">
                Comprehensive production script with stage directions, on-screen visual cues, and narration dialogue explaining XeJesUs key features.
              </p>
            </div>

            {/* Script Format Selector Pills (Hidden when Master topic is selected) */}
            {!isMasterTopic && (
              <div className="flex items-center gap-1 bg-ui-sidebar/80 p-1.5 rounded-2xl border border-ui-border flex-wrap shrink-0">
                <button
                  onClick={() => setScriptFormat('60s-commercial')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                    scriptFormat === '60s-commercial'
                      ? 'bg-accent text-bg-primary shadow-sm'
                      : 'text-text-primary hover:text-accent'
                  }`}
                >
                  🎬 60s Commercial
                </button>
                <button
                  onClick={() => setScriptFormat('30s-reel')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                    scriptFormat === '30s-reel'
                      ? 'bg-accent text-bg-primary shadow-sm'
                      : 'text-text-primary hover:text-accent'
                  }`}
                >
                  ⚡ 30s Reel
                </button>
                <button
                  onClick={() => setScriptFormat('2m-tutorial')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                    scriptFormat === '2m-tutorial'
                      ? 'bg-accent text-bg-primary shadow-sm'
                      : 'text-text-primary hover:text-accent'
                  }`}
                >
                  📖 2-Min Walkthrough
                </button>
                <button
                  onClick={() => setScriptFormat('podcast-radio')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-sans font-bold transition-all ${
                    scriptFormat === 'podcast-radio'
                      ? 'bg-accent text-bg-primary shadow-sm'
                      : 'text-text-primary hover:text-accent'
                  }`}
                >
                  🎙️ Radio/Audio
                </button>
              </div>
            )}
          </div>

          {/* Key Features Explained Callout Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-accent/10 via-ui-sidebar/50 to-ui-card border-l-4 border-accent border border-ui-border shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-sans font-black text-accent uppercase tracking-[0.25em] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Key Features Explained in this Script
              </h4>
              <span className="text-[10px] font-sans font-bold text-text-primary/70">
                Targeted Talking Points
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {defaultScriptItem.keyFeaturesSummary.map((feature, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs font-sans text-text-primary">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="font-semibold">{feature}</span>
                </div>
              ))}
            </div>

            {/* Opening Hook and Call to Action */}
            <div className="pt-2 border-t border-ui-border/60 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-mono font-black text-accent uppercase tracking-wider block mb-0.5">
                  Opening Hook Line:
                </span>
                <p className="italic text-text-primary font-serif">
                  "{defaultScriptItem.hook}"
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono font-black text-emerald-500 uppercase tracking-wider block mb-0.5">
                  Call to Action:
                </span>
                <p className="font-medium text-text-primary">
                  "{defaultScriptItem.callToAction}"
                </p>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center justify-between flex-wrap gap-3 p-3 rounded-2xl bg-ui-sidebar/60 border border-ui-border">
            <div className="flex items-center gap-2 flex-wrap">
              {/* Play/Stop Voiceover button */}
              <button
                onClick={handleToggleVoiceover}
                className={`px-4 py-2.5 rounded-xl font-sans font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm ${
                  isSpeaking
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-accent text-bg-primary hover:scale-105 active:scale-95'
                }`}
              >
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{isSpeaking ? 'Stop Voiceover Narration' : 'Listen to Voiceover'}</span>
              </button>

              {/* Teleprompter button */}
              <button
                onClick={() => {
                  setShowTeleprompter(true);
                  setIsAutoScrolling(false);
                }}
                className="px-4 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary font-sans font-bold text-xs uppercase tracking-wider hover:border-accent hover:text-accent transition-all flex items-center gap-2"
              >
                <Maximize2 className="w-4 h-4 text-accent" />
                <span>Launch Teleprompter</span>
              </button>

              {/* Tailor with Gemini AI */}
              <button
                onClick={() => setShowAiModal(true)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-sans font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all flex items-center gap-2 shadow-sm"
              >
                <Wand2 className="w-4 h-4" />
                <span>Customize with Gemini AI</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Copy Script */}
              <button
                onClick={handleCopyScript}
                className={`px-3.5 py-2.5 rounded-xl font-sans font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  copiedScript
                    ? 'bg-emerald-600 text-white'
                    : 'bg-ui-card border border-ui-border text-text-primary hover:border-accent'
                }`}
              >
                {copiedScript ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedScript ? 'Copied!' : 'Copy Script'}</span>
              </button>

              {/* Download TXT */}
              <button
                onClick={() => handleDownloadScript('txt')}
                className="px-3 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent font-sans font-bold text-xs flex items-center gap-1.5"
                title="Download script as clean text file"
              >
                <FileText className="w-4 h-4 text-accent" />
                <span>.TXT</span>
              </button>

              {/* Download Markdown */}
              <button
                onClick={() => handleDownloadScript('md')}
                className="px-3 py-2.5 rounded-xl bg-ui-card border border-ui-border text-text-primary hover:border-accent font-sans font-bold text-xs flex items-center gap-1.5"
                title="Download script as formatted Markdown"
              >
                <FileCode className="w-4 h-4 text-purple-400" />
                <span>.MD</span>
              </button>

              {/* Reset to Default */}
              {customScripts[scriptKey] && (
                <button
                  onClick={handleResetScript}
                  className="px-3 py-2.5 rounded-xl bg-ui-card border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-sans font-bold text-xs flex items-center gap-1"
                  title="Reset to default script"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Formatted Script Editor & Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-sans text-text-primary px-1">
              <span className="font-bold flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-accent" />
                Production Script (Directly Editable with Timestamps & Stage Directions):
              </span>
              <span className="font-mono text-[11px] text-text-primary/75">
                [Visual: ...] = Visual direction • VOICEOVER: "..." = Spoken dialogue
              </span>
            </div>

            <div className="relative rounded-2xl border-2 border-ui-border bg-ui-sidebar/50 focus-within:border-accent transition-colors shadow-inner overflow-hidden">
              <textarea
                value={currentScriptText}
                onChange={(e) => handleScriptTextChange(e.target.value)}
                rows={14}
                className="w-full bg-transparent p-5 font-mono text-xs md:text-sm text-text-primary leading-relaxed focus:outline-none resize-y selection:bg-accent selection:text-bg-primary"
                placeholder="Enter production script with stage directions and spoken lines..."
              />
            </div>
          </div>
        </div>
      )}

        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. FULLSCREEN TELEPROMPTER MODAL */}
      {/* ========================================================= */}
      <AnimatePresence>
        {showTeleprompter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#090d16] text-[#ffffff] flex flex-col select-none"
          >
            {/* Top Floating Control Bar */}
            <div className="p-4 md:px-8 border-b border-white/10 bg-[#060a12]/95 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                <div>
                  <h4 className="font-serif font-bold text-base text-white">
                    XeJesUs Teleprompter Studio
                  </h4>
                  <p className="text-[11px] text-white/60 font-mono">
                    {defaultScriptItem.title} • Spacebar toggles scroll • Esc exits
                  </p>
                </div>
              </div>

              {/* Prompter Controls */}
              <div className="flex items-center gap-2">
                {/* Play/Pause Auto-scroll */}
                <button
                  onClick={() => setIsAutoScrolling(prev => !prev)}
                  className={`px-4 py-2 rounded-xl font-sans font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-md ${
                    isAutoScrolling
                      ? 'bg-amber-500 text-black'
                      : 'bg-emerald-500 text-black hover:scale-105'
                  }`}
                >
                  {isAutoScrolling ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isAutoScrolling ? 'Pause (Space)' : 'Scroll (Space)'}</span>
                </button>

                {/* Speed Controls */}
                <div className="flex items-center bg-white/10 rounded-xl p-1 border border-white/10">
                  <span className="text-[10px] font-mono uppercase px-2 text-white/70">Speed</span>
                  <button
                    onClick={() => setScrollSpeed(prev => Math.max(prev - 1, 1))}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center text-white"
                  >
                    -
                  </button>
                  <span className="px-2 font-mono text-xs font-bold text-accent">{scrollSpeed}x</span>
                  <button
                    onClick={() => setScrollSpeed(prev => Math.min(prev + 1, 6))}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center text-white"
                  >
                    +
                  </button>
                </div>

                {/* Font Size Controls */}
                <div className="flex items-center bg-white/10 rounded-xl p-1 border border-white/10">
                  <span className="text-[10px] font-mono uppercase px-2 text-white/70">Font</span>
                  <button
                    onClick={() => setPrompterFontSize(prev => Math.max(prev - 4, 20))}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center text-white"
                  >
                    A-
                  </button>
                  <span className="px-2 font-mono text-xs font-bold text-accent">{prompterFontSize}px</span>
                  <button
                    onClick={() => setPrompterFontSize(prev => Math.min(prev + 4, 64))}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center text-white"
                  >
                    A+
                  </button>
                </div>

                {/* Close Prompter */}
                <button
                  onClick={() => {
                    setShowTeleprompter(false);
                    setIsAutoScrolling(false);
                  }}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Prompter Text Scroll Area */}
            <div
              ref={prompterContentRef}
              className="flex-1 overflow-y-auto px-8 md:px-32 py-20 font-serif leading-relaxed text-center scroll-smooth focus:outline-none"
              style={{ fontSize: `${prompterFontSize}px` }}
            >
              <div className="max-w-4xl mx-auto space-y-10 pb-40">
                <div className="text-accent text-sm md:text-base font-sans font-black uppercase tracking-[0.3em] pb-4 border-b border-accent/20">
                  {defaultScriptItem.title}
                </div>
                {currentScriptText.split('\n\n').map((paragraph, idx) => {
                  const isStageDirection = paragraph.trim().startsWith('[');
                  return (
                    <div
                      key={idx}
                      className={`transition-all duration-300 ${
                        isStageDirection
                          ? 'text-accent/60 font-mono text-[65%] tracking-normal'
                          : 'text-white font-serif font-medium tracking-wide'
                      }`}
                    >
                      {paragraph}
                    </div>
                  );
                })}
                <div className="pt-20 text-accent/50 text-sm font-sans uppercase tracking-[0.25em]">
                  — END OF SCRIPT —
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 4. GEMINI AI CUSTOMIZER MODAL */}
      {/* ========================================================= */}
      <AnimatePresence>
        {showAiModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-ui-card border-2 border-accent/40 rounded-[2rem] p-6 md:p-8 max-w-xl w-full shadow-2xl space-y-6"
            >
              <div className="flex items-center justify-between pb-3 border-b border-ui-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-600/20 text-purple-400 flex items-center justify-center">
                    <Wand2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-serif font-bold text-text-primary">
                      Customize with Gemini AI
                    </h3>
                    <p className="text-xs text-text-primary font-medium">
                      Tailor advertising lines, stage directions, and audience tone.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAiModal(false)}
                  className="w-8 h-8 rounded-lg bg-ui-sidebar flex items-center justify-center text-text-primary hover:text-accent"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form fields */}
              <div className="space-y-4 text-xs font-sans">
                {/* Target Audience */}
                <div>
                  <label className="font-bold text-text-primary uppercase tracking-wider block mb-1.5">
                    Target Audience
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'general-seekers', label: 'General Seekers' },
                      { id: 'pastors-leaders', label: 'Pastors & Ministry' },
                      { id: 'youth-students', label: 'Youth & Students' },
                      { id: 'scholars-seminary', label: 'Seminary & Scholars' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        onClick={() => setAiAudience(opt.id as TargetAudience)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          aiAudience === opt.id
                            ? 'bg-accent text-bg-primary font-bold border-accent shadow-sm'
                            : 'bg-ui-sidebar border-ui-border text-text-primary hover:border-accent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Script Tone */}
                <div>
                  <label className="font-bold text-text-primary uppercase tracking-wider block mb-1.5">
                    Script Tone
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'inspiring-pastoral', label: 'Inspiring & Pastoral' },
                      { id: 'scholarly-deep', label: 'Scholarly & Deep' },
                      { id: 'dynamic-modern', label: 'Dynamic & Fast' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        onClick={() => setAiTone(opt.id as ScriptTone)}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          aiTone === opt.id
                            ? 'bg-accent text-bg-primary font-bold border-accent shadow-sm'
                            : 'bg-ui-sidebar border-ui-border text-text-primary hover:border-accent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Notes */}
                <div>
                  <label className="font-bold text-text-primary uppercase tracking-wider block mb-1.5">
                    Custom Focus / Specific Instructions (Optional)
                  </label>
                  <textarea
                    value={aiCustomNotes}
                    onChange={(e) => setAiCustomNotes(e.target.value)}
                    rows={3}
                    placeholder="e.g. Emphasize how Guest Mode lets users explore Lazarus in John 11:35 in 10 seconds..."
                    className="w-full bg-ui-sidebar border border-ui-border rounded-xl p-3 text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {aiStatusMessage && (
                <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold text-center">
                  {aiStatusMessage}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowAiModal(false)}
                  disabled={isGeneratingAi}
                  className="px-4 py-2.5 rounded-xl bg-ui-sidebar border border-ui-border text-text-primary text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGenerateAiCustomScript}
                  disabled={isGeneratingAi}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-sans font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all flex items-center gap-2 shadow-lg"
                >
                  <Wand2 className="w-4 h-4" />
                  <span>{isGeneratingAi ? 'Writing with Gemini...' : 'Generate Script'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HomeIcon(props: any) {
  return (
    <svg 
      {...props} 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

interface CanvasThemePalette {
  accentColor: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  badgeText: string;
  tagBg: string;
  chipBg: string;
  chipBorder: string;
  chipText: string;
}

function renderPageSectionToCanvas(
  ctx: CanvasRenderingContext2D,
  topic: AdTopicConfig,
  padX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  theme: AdTheme,
  pal: CanvasThemePalette
) {
  // Draw base inner card container
  ctx.save();
  drawRoundRect(ctx, padX, cardY, cardW, cardH, 24);
  ctx.fillStyle = theme === 'parchment' ? 'rgba(240, 230, 218, 0.85)' : 'rgba(9, 13, 22, 0.85)';
  ctx.fill();
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Top header with pulsing status dot
  let innerY = cardY + 34;
  ctx.beginPath();
  ctx.arc(padX + 28, innerY - 5, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#10b981';
  ctx.fill();

  ctx.fillStyle = pal.textPrimary;
  ctx.font = '900 12px Inter, system-ui, sans-serif';
  const headerTitle = topic.previewData.title.toUpperCase();
  ctx.fillText(headerTitle, padX + 44, innerY);

  // Right tag pill
  ctx.save();
  ctx.font = 'bold 11px Inter, system-ui, sans-serif';
  const tagStr = topic.previewData.tag;
  const tagW = ctx.measureText(tagStr).width + 20;
  const tagX = padX + cardW - tagW - 20;
  drawRoundRect(ctx, tagX, innerY - 16, tagW, 24, 7);
  ctx.fillStyle = pal.tagBg;
  ctx.fill();
  ctx.fillStyle = pal.accentColor;
  ctx.fillText(tagStr, tagX + 10, innerY);
  ctx.restore();

  innerY += 20;

  // Thin separator line
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 20, innerY);
  ctx.lineTo(padX + cardW - 20, innerY);
  ctx.stroke();

  innerY += 24;

  const contentW = cardW - 40;
  const contentX = padX + 20;
  const remainingH = cardH - (innerY - cardY) - 15;
  const id = topic.id;

  // 1. LANDING PAGE
  if (id === 'landing-page') {
    const btnW = (contentW - 16) / 2;
    const btnH = Math.min(remainingH * 0.44, 48);

    // Left Button: Enter the Sanctuary (Google Auth)
    drawRoundRect(ctx, contentX, innerY, btnW, btnH, 12);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#3b82f6';
    ctx.font = '900 14px Inter, system-ui, sans-serif';
    ctx.fillText('G', contentX + 16, innerY + btnH * 0.58);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.fillText('Enter the Sanctuary', contentX + 36, innerY + btnH * 0.45);
    ctx.fillStyle = pal.textSecondary;
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('Sign in with Google Cloud', contentX + 36, innerY + btnH * 0.78);

    // Right Button: Test Drive as Guest
    const rightBtnX = contentX + btnW + 16;
    drawRoundRect(ctx, rightBtnX, innerY, btnW, btnH, 12);
    ctx.fillStyle = pal.accentColor;
    ctx.fill();

    ctx.fillStyle = pal.badgeText;
    ctx.font = '900 12px Inter, system-ui, sans-serif';
    ctx.fillText('🔑 TEST DRIVE AS GUEST', rightBtnX + 16, innerY + btnH * 0.45);
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('Explore Inquiries Read-Only', rightBtnX + 16, innerY + btnH * 0.78);

    // Amber Guest Notice Banner
    const noticeY = innerY + btnH + 8;
    const noticeH = 24;
    drawRoundRect(ctx, contentX, noticeY, contentW, noticeH, 8);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('🔒 Test Drive Notice: Read-only exploration of pre-loaded scrolls & voices', contentX + 10, noticeY + 16);

    // Bottom video banner
    const vidY = noticeY + noticeH + 8;
    const vidH = Math.min(remainingH - btnH - noticeH - 16, 38);
    drawRoundRect(ctx, contentX, vidY, contentW, vidH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText('▶  Guided Sanctuary Orientation Video Tour', contentX + 14, vidY + vidH * 0.62);

    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 11px monospace';
    ctx.fillText('03:15', contentX + contentW - 46, vidY + vidH * 0.62);
    return;
  }

  // 2. DASHBOARD
  if (id === 'dashboard') {
    // Amber banner
    const lockH = 24;
    drawRoundRect(ctx, contentX, innerY, contentW, lockH, 8);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('🔒 Test Drive • Read-Only Mode: Previewing pre-loaded inquiries. Login to seek live.', contentX + 10, innerY + 16);

    const searchY = innerY + lockH + 8;
    const searchH = 28;
    drawRoundRect(ctx, contentX, searchY, contentW, searchH, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.textSecondary;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.fillText('🔍  Search inquiries, passages, or themes...', contentX + 12, searchY + 18);

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 9px Inter, system-ui, sans-serif';
    ctx.fillText('[ALL]  [GOSPELS]  [EPISTLES]', contentX + contentW - 170, searchY + 18);

    const cardsY = searchY + searchH + 8;
    const cardItemW = (contentW - 16) / 2;
    const cardItemH = Math.min(remainingH - lockH - searchH - 16, 76);

    // Inquiry 1
    drawRoundRect(ctx, contentX, cardsY, cardItemW, cardItemH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('John 11:35 • Gospel Narrative', contentX + 12, cardsY + 20);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic bold 12px Cormorant Garamond, Georgia, serif';
    ctx.fillText('"Why did Jesus weep if He knew He would raise Lazarus?"', contentX + 12, cardsY + 38);
    ctx.fillStyle = pal.accentColor;
    ctx.font = '600 9px Inter, system-ui, sans-serif';
    ctx.fillText('• Koine: ἐδάκρυσεν  • Bethany (al-Eizariya)', contentX + 12, cardsY + 58);

    // Inquiry 2
    const c2X = contentX + cardItemW + 16;
    drawRoundRect(ctx, c2X, cardsY, cardItemW, cardItemH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('John 21:11 • Post-Resurrection', c2X + 12, cardsY + 20);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic bold 12px Cormorant Garamond, Georgia, serif';
    ctx.fillText('"The theological symbolism of the 153 fish in Peter\'s net"', c2X + 12, cardsY + 38);
    ctx.fillStyle = pal.accentColor;
    ctx.font = '600 9px Inter, system-ui, sans-serif';
    ctx.fillText('• Patristics & G26  • Sea of Galilee', c2X + 12, cardsY + 58);
    return;
  }

  // 3. EXEGESIS SCROLL / LIBRARY
  if (id === 'library') {
    const pills = ['I. Canon', 'II. Ethiopian 81 Books', 'III. Lexicons', 'IV. Fathers', 'V. Archaeology', 'VI. Web'];
    let pillX = contentX;
    pills.forEach((p, idx) => {
      ctx.font = 'bold 9px Inter, system-ui, sans-serif';
      const pw = ctx.measureText(p).width + 14;
      drawRoundRect(ctx, pillX, innerY, pw, 22, 6);
      ctx.fillStyle = idx === 0 ? pal.tagBg : pal.chipBg;
      ctx.fill();
      ctx.fillStyle = idx === 0 ? pal.accentColor : pal.textSecondary;
      ctx.fillText(p, pillX + 7, innerY + 15);
      pillX += pw + 6;
    });

    const lY = innerY + 30;
    const lH = 64;
    drawRoundRect(ctx, contentX, lY, contentW, lH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 11px monospace';
    ctx.fillText('ἐδάκρυσεν (edakrysen) vs ἔκλαυσεν (eklausen) • John 11:35', contentX + 12, lY + 22);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Christ shed quiet, sorrowful tears of compassion (edakrysen), distinct from loud mourning (eklausen) at Bethany.', contentX + 12, lY + 44);

    const bY = lY + lH + 8;
    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText('🎧  Listen with Scholar Voice (C.S. Lewis / Spurgeon)', contentX, bY + 14);
    ctx.fillStyle = pal.textSecondary;
    ctx.fillText('📥  Export 2-Page PDF Scroll', contentX + contentW - 165, bY + 14);
    return;
  }

  // 4. SEEK THE WORD
  if (id === 'seek-word') {
    const refH = 26;
    drawRoundRect(ctx, contentX, innerY, contentW, refH, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('Scripture Passage: ', contentX + 12, innerY + 17);
    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('Romans 8:28 / John 11:35', contentX + 125, innerY + 17);

    const promptY = innerY + refH + 8;
    const promptH = 44;
    drawRoundRect(ctx, contentX, promptY, contentW, promptH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 9px Inter, system-ui, sans-serif';
    ctx.fillText('Theological Inquiry Query:', contentX + 12, promptY + 16);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic bold 12px Cormorant Garamond, Georgia, serif';
    ctx.fillText('"Why did Jesus weep if He already knew He would raise Lazarus from the dead?"', contentX + 12, promptY + 34);

    const actY = promptY + promptH + 8;
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 9px Inter, system-ui, sans-serif';
    ctx.fillText('Depth: Pastoral  |  Academic Exegesis ✓  |  Levant Historical', contentX, actY + 18);

    const btnW = 165;
    const btnX = contentX + contentW - btnW;
    drawRoundRect(ctx, btnX, actY, btnW, 28, 8);
    ctx.fillStyle = pal.accentColor;
    ctx.fill();
    ctx.fillStyle = pal.badgeText;
    ctx.font = '900 11px Inter, system-ui, sans-serif';
    ctx.fillText('⚡ BEGIN EXEGESIS', btnX + 18, actY + 18);
    return;
  }

  // 5. THEN VS NOW
  if (id === 'then-vs-now') {
    // 4 Category pills
    const cats = ['🏛️ Place', '👥 People', '📜 Event', '✨ Word'];
    let cX = contentX;
    cats.forEach((c, idx) => {
      ctx.font = 'bold 9px Inter, system-ui, sans-serif';
      const cw = (contentW - 24) / 4;
      drawRoundRect(ctx, cX, innerY, cw, 22, 6);
      ctx.fillStyle = idx === 0 ? pal.accentColor : pal.chipBg;
      ctx.fill();
      ctx.fillStyle = idx === 0 ? pal.badgeText : pal.textSecondary;
      ctx.fillText(c, cX + 10, innerY + 15);
      cX += cw + 8;
    });

    const colY = innerY + 30;
    const colW = (contentW - 16) / 2;
    const colH = Math.min(remainingH - 30, 110);

    // Left Column (THEN)
    drawRoundRect(ctx, contentX, colY, colW, colH, 12);
    ctx.fillStyle = theme === 'parchment' ? 'rgba(139, 90, 43, 0.08)' : 'rgba(245, 158, 11, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.font = '900 10px Inter, system-ui, sans-serif';
    ctx.fillText('THEN • 33 A.D. HERODIAN LEVANT', contentX + 12, colY + 20);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 13px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Golgotha outside Gennath Gate', contentX + 12, colY + 38);
    ctx.fillStyle = pal.textSecondary;
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('• Roman public execution site', contentX + 12, colY + 56);
    ctx.fillText('• Imperial terror & Roman occupation', contentX + 12, colY + 72);
    ctx.fillText('• Skull Hill topography & ancient tombs', contentX + 12, colY + 88);

    // Right Column (NOW)
    const rightColX = contentX + colW + 16;
    drawRoundRect(ctx, rightColX, colY, colW, colH, 12);
    ctx.fillStyle = theme === 'parchment' ? 'rgba(56, 189, 248, 0.06)' : 'rgba(56, 189, 248, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 10px Inter, system-ui, sans-serif';
    ctx.fillText('NOW • 21st CENTURY CONTEMPORARY', rightColX + 12, colY + 20);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 13px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Church of the Holy Sepulchre', rightColX + 12, colY + 38);
    ctx.fillStyle = pal.textSecondary;
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('• Global Christian veneration basilica', rightColX + 12, colY + 56);
    ctx.fillText('• Moral mandate: Bearing one\'s cross', rightColX + 12, colY + 72);
    ctx.fillText('• Levant GPS & archaeology verified', rightColX + 12, colY + 88);
    return;
  }

  // 5b. CUE CARDS (PREMIUM SCRIPTURE MEMORY DECKS)
  if (id === 'cue-cards') {
    // Search Bar
    drawRoundRect(ctx, contentX, innerY, contentW, 28, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('🔍  "Where Jesus says He is God or says I Am He"   (Old & New Testaments)', contentX + 12, innerY + 18);

    const colY = innerY + 36;
    const colW = (contentW - 14) / 2;
    const colH = Math.min(remainingH - 36, 106);

    // Left: Curated Verses List
    drawRoundRect(ctx, contentX, colY, colW, colH, 12);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = '900 9px Inter, system-ui, sans-serif';
    ctx.fillText('MATCHED VERSES (OT & NT)', contentX + 12, colY + 18);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText('✓  Exodus 3:14 (OT) — "I AM WHO I AM"', contentX + 12, colY + 40);
    ctx.fillText('✓  John 8:58 (NT) — "Before Abraham was, I AM"', contentX + 12, colY + 62);
    ctx.fillText('✓  John 10:30 (NT) — "I and the Father are one"', contentX + 12, colY + 84);

    // Right: Interactive Flip Cue Card
    const rightX = contentX + colW + 14;
    drawRoundRect(ctx, rightX, colY, colW, colH, 12);
    ctx.fillStyle = pal.tagBg;
    ctx.fill();
    ctx.strokeStyle = pal.accentColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = '900 9px Inter, system-ui, sans-serif';
    ctx.fillText('DIGITAL CUE CARD • PREMIUM PROFILE', rightX + 12, colY + 18);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 14px Cormorant Garamond, Georgia, serif';
    ctx.fillText('John 8:58 • New Testament', rightX + 12, colY + 40);
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('"Before Abraham was, I AM."', rightX + 12, colY + 62);
    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('↻ Flip Card  •  ✓ Track Mastery', rightX + 12, colY + 86);
    return;
  }

  // 6. STUDY GROUPS
  if (id === 'study-groups') {
    const gH = 38;
    drawRoundRect(ctx, contentX, innerY, contentW, gH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 13px Cormorant Garamond, Georgia, serif';
    ctx.fillText('🕊️  Bethany Study Circle', contentX + 12, innerY + 24);
    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('3 Pilgrims Active • Sacred Small Group', contentX + 185, innerY + 24);

    const mY = innerY + gH + 10;
    const members = ['Elder Thomas (Leader)', 'Sister Martha', 'Guest Pilgrim'];
    let mX = contentX;
    members.forEach((m, idx) => {
      ctx.font = 'bold 9px Inter, system-ui, sans-serif';
      const mw = ctx.measureText(m).width + 16;
      drawRoundRect(ctx, mX, mY, mw, 22, 10);
      ctx.fillStyle = idx === 0 ? pal.tagBg : pal.chipBg;
      ctx.fill();
      ctx.fillStyle = idx === 0 ? pal.accentColor : pal.textSecondary;
      ctx.fillText(m, mX + 8, mY + 15);
      mX += mw + 8;
    });

    const sY = mY + 30;
    drawRoundRect(ctx, contentX, sY, contentW, 36, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Shared Exegesis: John 11:35 & The Raising of Lazarus (8 Comments)', contentX + 12, sY + 22);
    return;
  }

  // 7. SAVED CHAT SESSIONS
  if (id === 'saved-chats') {
    const aH = 30;
    drawRoundRect(ctx, contentX, innerY, contentW, aH, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('▶  Playing Charles Spurgeon Voice   ━━━━━●━━━━  02:45 / 05:10', contentX + 12, innerY + 19);

    const qY = innerY + aH + 8;
    const bW = contentW - 30;
    drawRoundRect(ctx, contentX + 30, qY, bW, 32, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Pilgrim: "What is the true distinction between Hebrew hesed and Greek agape?"', contentX + 42, qY + 20);

    const ansY = qY + 38;
    drawRoundRect(ctx, contentX, ansY, bW, 40, 8);
    ctx.fillStyle = pal.tagBg;
    ctx.fill();
    ctx.strokeStyle = pal.cardBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('Scholar: "Hesed denotes covenant faithfulness & loyalty; agape is sacrificial unconditional love."', contentX + 12, ansY + 24);
    return;
  }

  // 8. REPORTS MENU
  if (id === 'reports-menu') {
    const kpiW = (contentW - 16) / 3;
    const kpiH = 44;
    const kpis = [
      { label: 'STUDY TIME', val: '18.5 hrs', col: pal.accentColor },
      { label: 'GROUNDING', val: '100% Score', col: '#10b981' },
      { label: 'CANON BOOKS', val: '81 Books', col: '#a855f7' }
    ];

    kpis.forEach((k, idx) => {
      const kX = contentX + idx * (kpiW + 8);
      drawRoundRect(ctx, kX, innerY, kpiW, kpiH, 8);
      ctx.fillStyle = pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = pal.chipBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = pal.textSecondary;
      ctx.font = '900 8px Inter, system-ui, sans-serif';
      ctx.fillText(k.label, kX + 10, innerY + 15);
      ctx.fillStyle = k.col;
      ctx.font = 'bold 14px monospace';
      ctx.fillText(k.val, kX + 10, innerY + 33);
    });

    const distY = innerY + kpiH + 10;
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('Canonical Balance: Gospels (45%) • Epistles (30%) • Torah/OT (25%)', contentX, distY);

    const barY = distY + 6;
    const barH = 10;
    drawRoundRect(ctx, contentX, barY, contentW, barH, 5);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();

    ctx.fillStyle = pal.accentColor;
    ctx.fillRect(contentX, barY, contentW * 0.45, barH);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(contentX + contentW * 0.45, barY, contentW * 0.30, barH);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(contentX + contentW * 0.75, barY, contentW * 0.25, barH);
    return;
  }

  // 9. LEXICON GLOSSARY
  if (id === 'lexicon-glossary') {
    const sH = 26;
    drawRoundRect(ctx, contentX, innerY, contentW, sH, 7);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textSecondary;
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillText('🔍  Search Strong\'s Hebrew / Greek Concordance...', contentX + 10, innerY + 17);

    const lY = innerY + sH + 8;
    const lH = 72;
    drawRoundRect(ctx, contentX, lY, contentW, lH, 10);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 16px Cormorant Garamond, Georgia, serif';
    ctx.fillText('חֶסֶד  •  Hesed (Strong\'s H2617 & G26)', contentX + 12, lY + 22);
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('chesed (kheh\'-sed) • Noun Masculine • 248 Old Testament passages', contentX + 12, lY + 40);
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'italic 11px Cormorant Garamond, Georgia, serif';
    ctx.fillText('"God\'s unfailing covenant loyal love, steadfast loving-kindness, and mercy."', contentX + 12, lY + 60);
    return;
  }

  // 10. SETTINGS PROFILE
  if (id === 'settings-profile') {
    const thW = (contentW - 16) / 3;
    const thH = 65;
    const themes = [
      { name: 'Modern', sub: 'Ivory & Gold', active: true },
      { name: 'Midnight', sub: 'Obsidian & Gold', active: false },
      { name: 'Parchment', sub: 'Antique Codex', active: false }
    ];

    themes.forEach((t, idx) => {
      const tX = contentX + idx * (thW + 8);
      drawRoundRect(ctx, tX, innerY, thW, thH, 10);
      ctx.fillStyle = t.active ? pal.tagBg : pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = t.active ? pal.accentColor : pal.chipBorder;
      ctx.lineWidth = t.active ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = t.active ? pal.accentColor : pal.textPrimary;
      ctx.font = '900 11px Inter, system-ui, sans-serif';
      ctx.fillText(t.name.toUpperCase(), tX + 10, innerY + 22);
      ctx.fillStyle = pal.textSecondary;
      ctx.font = '500 10px Inter, system-ui, sans-serif';
      ctx.fillText(t.sub, tX + 10, innerY + 38);
      if (t.active) {
        ctx.fillStyle = pal.accentColor;
        ctx.font = 'bold 9px Inter, system-ui, sans-serif';
        ctx.fillText('Selected ✓', tX + 10, innerY + 54);
      }
    });

    const idY = innerY + thH + 8;
    ctx.fillStyle = pal.textSecondary;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('Pilgrim Identity: Guest Mode (Test Drive) • Instant Atmosphere Transition', contentX, idY + 14);
    return;
  }

  // 11. SETTINGS VOICES
  if (id === 'settings-voices') {
    const vW = (contentW - 16) / 3;
    const vH = 65;
    const voices = [
      { name: 'C.S. Lewis', desc: 'Oxford Contemplative', active: true },
      { name: 'C. Spurgeon', desc: 'Victorian Orator', active: false },
      { name: 'P. Shirer', desc: 'Dynamic Exposition', active: false }
    ];

    voices.forEach((v, idx) => {
      const vX = contentX + idx * (vW + 8);
      drawRoundRect(ctx, vX, innerY, vW, vH, 10);
      ctx.fillStyle = v.active ? pal.tagBg : pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = v.active ? pal.accentColor : pal.chipBorder;
      ctx.lineWidth = v.active ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = v.active ? pal.accentColor : pal.textPrimary;
      ctx.font = '900 11px Inter, system-ui, sans-serif';
      ctx.fillText(v.name, vX + 10, innerY + 22);
      ctx.fillStyle = pal.textSecondary;
      ctx.font = '500 9px Inter, system-ui, sans-serif';
      ctx.fillText(v.desc, vX + 10, innerY + 38);
      if (v.active) {
        ctx.fillStyle = pal.accentColor;
        ctx.font = 'bold 9px Inter, system-ui, sans-serif';
        ctx.fillText('Active Voice ✓', vX + 10, innerY + 54);
      }
    });

    const tY = innerY + vH + 8;
    drawRoundRect(ctx, contentX, tY, contentW, 28, 7);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('▶  Sample Voice Audio: Expressive Text-to-Speech Synthesis', contentX + 12, tY + 18);
    return;
  }

  // 12. SETTINGS SOURCES
  if (id === 'settings-sources') {
    const sW = (contentW - 12) / 2;
    const sH = 42;
    const sources = [
      'I. Canonical Bible (Gen-Rev)',
      'II. Ethiopian Canon (81 Books)',
      'III. Original Concordances',
      'IV. Early Church Fathers'
    ];

    sources.forEach((s, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const sX = contentX + col * (sW + 12);
      const curSY = innerY + row * (sH + 6);

      drawRoundRect(ctx, sX, curSY, sW, sH, 8);
      ctx.fillStyle = idx === 1 ? pal.tagBg : pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = idx === 1 ? pal.accentColor : pal.chipBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = idx === 1 ? pal.accentColor : pal.textPrimary;
      ctx.font = 'bold 11px Inter, system-ui, sans-serif';
      ctx.fillText(s, sX + 10, curSY + 26);
    });
    return;
  }

  // 13. SETTINGS CANONICAL LINK
  if (id === 'settings-canonical-link') {
    const bW = (contentW - 24) / 4;
    const bH = 28;
    const presets = ['BibleGateway ✓', 'Blue Letter Bible', 'BibleHub', 'Ethiopian Portal'];

    presets.forEach((p, idx) => {
      const pX = contentX + idx * (bW + 8);
      drawRoundRect(ctx, pX, innerY, bW, bH, 7);
      ctx.fillStyle = idx === 0 ? pal.accentColor : pal.chipBg;
      ctx.fill();
      ctx.fillStyle = idx === 0 ? pal.badgeText : pal.textSecondary;
      ctx.font = 'bold 9px Inter, system-ui, sans-serif';
      ctx.fillText(p, pX + 6, innerY + 18);
    });

    const uY = innerY + bH + 10;
    const uH = 34;
    drawRoundRect(ctx, contentX, uY, contentW, uH, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px monospace';
    ctx.fillText('https://www.biblegateway.com/passage/?search={verse}', contentX + 12, uY + 22);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 9px Inter, system-ui, sans-serif';
    ctx.fillText('Connected ✓', contentX + contentW - 80, uY + 22);
    return;
  }

  // 14. MASTER SANCTUARY COMMERCIAL SHOWCASE
  if (id === 'master-all-features') {
    const gridCols = 3;
    const gridItemW = (contentW - 16) / gridCols;
    const gridItemH = 42;
    const features = [
      { num: '1', title: 'Sanctuary Portal', desc: 'Guest Mode & Google Sign-In' },
      { num: '2', title: 'Exegesis Scrolls', desc: 'John 11:35 & 21:11 (6 Pillars)' },
      { num: '3', title: 'Then vs Now', desc: '33 A.D. Herodian to 21st C.' },
      { num: '4', title: 'Scholar AI Audio', desc: 'C.S. Lewis & Spurgeon Voices' },
      { num: '5', title: 'Study Groups', desc: 'Bethany Circle & Discussions' },
      { num: '6', title: 'Concordance', desc: 'Strong\'s H2617 & G26 Roots' }
    ];

    features.forEach((f, idx) => {
      const col = idx % gridCols;
      const row = Math.floor(idx / gridCols);
      const fX = contentX + col * (gridItemW + 8);
      const fY = innerY + row * (gridItemH + 6);

      drawRoundRect(ctx, fX, fY, gridItemW, gridItemH, 8);
      ctx.fillStyle = pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = pal.chipBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = pal.accentColor;
      ctx.font = '900 10px Inter, system-ui, sans-serif';
      ctx.fillText(`${f.num}. ${f.title}`, fX + 10, fY + 18);
      ctx.fillStyle = pal.textSecondary;
      ctx.font = '500 9px Inter, system-ui, sans-serif';
      ctx.fillText(f.desc, fX + 10, fY + 32);
    });

    const bannerY = innerY + (gridItemH * 2) + 14;
    const bannerH = 26;
    drawRoundRect(ctx, contentX, bannerY, contentW, bannerH, 7);
    ctx.fillStyle = pal.tagBg;
    ctx.fill();
    ctx.strokeStyle = pal.accentColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = pal.accentColor;
    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.fillText('📜  Source II: Asher Wilson\'s Ethiopian Canon (81 Books preserving Enoch & Jubilees) Included', contentX + 10, bannerY + 17);
    return;
  }

  // Sanctuary Settings Hub (4 settings cards)
  if (id === 'sanctuary-settings') {
    const cardItemW = (contentW - 14) / 2;
    const cardItemH = 46;
    const hubCards = [
      'Pilgrim Profile & 3 Atmosphere Themes',
      'Scholars Voices (AI Audio Narration)',
      '6 Primary Sources Framework (81 Books)',
      'Bible Canonical Link Gateways'
    ];

    hubCards.forEach((h, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const hX = contentX + col * (cardItemW + 14);
      const curHY = innerY + row * (cardItemH + 8);

      drawRoundRect(ctx, hX, curHY, cardItemW, cardItemH, 10);
      ctx.fillStyle = pal.chipBg;
      ctx.fill();
      ctx.strokeStyle = pal.chipBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = pal.textPrimary;
      ctx.font = 'bold 11px Inter, system-ui, sans-serif';
      ctx.fillText(h, hX + 12, curHY + 28);
    });
    return;
  }

  // Dynamic fallback for any newly added Sanctuary feature
  const dynamicDetails = topic.previewData.details.slice(0, 3);
  dynamicDetails.forEach((detail, idx) => {
    const rowY = innerY + idx * 36;
    drawRoundRect(ctx, contentX, rowY, contentW, 28, 8);
    ctx.fillStyle = pal.chipBg;
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = pal.textPrimary;
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText(`✦  ${detail}`, contentX + 12, rowY + 18);
  });
}

function renderAdToCanvas(
  topic: AdTopicConfig,
  aspectRatio: AspectRatio,
  theme: AdTheme
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  let width = 1080;
  let height = 1080;

  if (aspectRatio === '16:9') {
    width = 1920;
    height = 1080;
  } else if (aspectRatio === '9:16') {
    width = 1080;
    height = 1920;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Exact Hex and RGB colors - 100% immune to oklab/oklch parser issues
  let bgGradStart = '#090d16';
  let bgGradEnd = '#0d1424';
  let cardSurface = 'rgba(19, 27, 46, 0.96)';
  let cardBorder = 'rgba(203, 159, 67, 0.35)';
  let accentColor = '#cb9f43';
  let badgeText = '#090d16';
  let textPrimary = '#ffffff';
  let textSecondary = '#cbd5e1';
  let tagBg = 'rgba(203, 159, 67, 0.15)';
  let chipBg = 'rgba(255, 255, 255, 0.05)';
  let chipBorder = 'rgba(255, 255, 255, 0.12)';
  let chipText = '#ffffff';

  if (theme === 'parchment') {
    bgGradStart = '#f5ede3';
    bgGradEnd = '#e8d7c2';
    cardSurface = 'rgba(253, 250, 245, 0.96)';
    cardBorder = 'rgba(139, 90, 43, 0.35)';
    accentColor = '#8b5a2b';
    badgeText = '#ffffff';
    textPrimary = '#1a120b';
    textSecondary = '#423326';
    tagBg = 'rgba(139, 90, 43, 0.15)';
    chipBg = 'rgba(139, 90, 43, 0.06)';
    chipBorder = 'rgba(139, 90, 43, 0.2)';
    chipText = '#1a120b';
  } else if (theme === 'midnight') {
    bgGradStart = '#060b19';
    bgGradEnd = '#0b1633';
    cardSurface = 'rgba(11, 19, 41, 0.96)';
    cardBorder = 'rgba(56, 189, 248, 0.35)';
    accentColor = '#38bdf8';
    badgeText = '#060b19';
    textPrimary = '#f8fafc';
    textSecondary = '#cbd5e1';
    tagBg = 'rgba(56, 189, 248, 0.15)';
    chipBg = 'rgba(255, 255, 255, 0.05)';
    chipBorder = 'rgba(56, 189, 248, 0.2)';
    chipText = '#f8fafc';
  }

  // Draw background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, bgGradStart);
  bgGrad.addColorStop(1, bgGradEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle grid lines
  ctx.save();
  ctx.strokeStyle = theme === 'parchment' ? 'rgba(139, 90, 43, 0.04)' : 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  const gridSize = 60;
  for (let x = 0; x < width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Draw Decorative Outer Frame Card
  const margin = Math.round(width * 0.04);
  const frameW = width - margin * 2;
  const frameH = height - margin * 2;
  const cornerRadius = 36;

  // Outer shadow & fill
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 15;
  drawRoundRect(ctx, margin, margin, frameW, frameH, cornerRadius);
  ctx.fillStyle = cardSurface;
  ctx.fill();
  ctx.restore();

  // Outer border
  ctx.save();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 3;
  drawRoundRect(ctx, margin, margin, frameW, frameH, cornerRadius);
  ctx.stroke();
  ctx.restore();

  // Inner Content Padding
  const padX = margin + 50;
  let currentY = margin + 50;

  // 1. HEADER ROW: Emblem Logo, Title, and Badge Pill
  const logoBoxSize = 64;
  drawRoundRect(ctx, padX, currentY, logoBoxSize, logoBoxSize, 18);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.save();
  ctx.fillStyle = badgeText;
  drawSacredStar(ctx, padX + logoBoxSize / 2, currentY + logoBoxSize / 2, 14, 6);
  ctx.restore();

  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 34px Cormorant Garamond, Georgia, serif';
  ctx.fillText('XeJesUs', padX + logoBoxSize + 18, currentY + 30);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 13px Inter, system-ui, sans-serif';
  ctx.fillText('SANCTUARY HOW-TO GUIDE', padX + logoBoxSize + 20, currentY + 52);

  // Top Right Badge Pill
  ctx.save();
  ctx.font = '900 13px Inter, system-ui, sans-serif';
  const badgeTextStr = topic.requiresPremium && !/premium/i.test(topic.badge)
    ? `★ PREMIUM • ${topic.badge}`
    : topic.badge;
  const badgeMetrics = ctx.measureText(badgeTextStr);
  const badgeW = badgeMetrics.width + 36;
  const badgeH = 38;
  const badgeX = margin + frameW - 50 - badgeW;
  const badgeY = currentY + 12;

  drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 19);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.fillStyle = badgeText;
  ctx.fillText(badgeTextStr, badgeX + 18, badgeY + 24);
  ctx.restore();

  currentY += logoBoxSize + 30;

  // Thin separator rule
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, currentY);
  ctx.lineTo(margin + frameW - 50, currentY);
  ctx.stroke();

  currentY += 35;

  // 2. HERO FEATURE TITLE & SUBTITLE
  ctx.fillStyle = accentColor;
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  ctx.fillText(`${topic.name.toUpperCase()}  •  ${topic.category.toUpperCase()}`, padX, currentY);

  currentY += 40;

  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 44px Cormorant Garamond, Georgia, serif';
  const titleMaxWidth = frameW - 100;
  const titleLines = getWrappedLines(ctx, topic.headline, titleMaxWidth);
  titleLines.slice(0, 2).forEach(line => {
    ctx.fillText(line, padX, currentY);
    currentY += 48;
  });

  currentY += 5;
  ctx.fillStyle = textSecondary;
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  const subLines = getWrappedLines(ctx, topic.subheadline, titleMaxWidth);
  subLines.slice(0, 2).forEach(line => {
    ctx.fillText(line, padX, currentY);
    currentY += 26;
  });

  currentY += 20;

  // 3. PAGE-SPECIFIC AUTHENTIC SECTIONAL SHOWCASE CARD
  const guestCardW = frameW - 100;
  const guestCardH = aspectRatio === '9:16' ? 330 : (aspectRatio === '16:9' ? 210 : 250);
  const guestCardY = currentY;

  renderPageSectionToCanvas(
    ctx,
    topic,
    padX,
    guestCardY,
    guestCardW,
    guestCardH,
    theme,
    {
      accentColor,
      cardBorder,
      textPrimary,
      textSecondary,
      badgeText,
      tagBg,
      chipBg,
      chipBorder,
      chipText
    }
  );

  currentY = guestCardY + guestCardH + 30;

  // 4. STEP-BY-STEP HOW-TO 1-2-3 CARDS
  ctx.fillStyle = textSecondary;
  ctx.font = '900 13px Inter, system-ui, sans-serif';
  ctx.fillText('STEP-BY-STEP HOW TO:', padX, currentY);

  currentY += 20;

  const stepCount = topic.howToSteps.length;
  const stepGap = 18;
  const stepW = (frameW - 100 - stepGap * (stepCount - 1)) / stepCount;
  const stepH = aspectRatio === '9:16' ? 180 : (aspectRatio === '16:9' ? 130 : 155);

  topic.howToSteps.forEach((st, i) => {
    const sX = padX + i * (stepW + stepGap);

    drawRoundRect(ctx, sX, currentY, stepW, stepH, 20);
    ctx.fillStyle = theme === 'parchment' ? 'rgba(253, 250, 245, 0.9)' : 'rgba(19, 27, 46, 0.7)';
    ctx.fill();
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Step number circle
    const badgeR = 14;
    ctx.beginPath();
    ctx.arc(sX + 24, currentY + 28, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = accentColor;
    ctx.fill();

    ctx.fillStyle = badgeText;
    ctx.font = '900 13px Inter, system-ui, sans-serif';
    ctx.fillText(String(st.step), sX + 20, currentY + 33);

    // Step title
    ctx.fillStyle = textPrimary;
    ctx.font = '900 15px Inter, system-ui, sans-serif';
    ctx.fillText(st.title, sX + 48, currentY + 33);

    // Step description
    ctx.fillStyle = textSecondary;
    ctx.font = '500 13px Inter, system-ui, sans-serif';
    const sDescMaxWidth = stepW - 36;
    const descLines = getWrappedLines(ctx, st.desc, sDescMaxWidth);
    let descY = currentY + 65;
    descLines.slice(0, 3).forEach(l => {
      ctx.fillText(l, sX + 18, descY);
      descY += 20;
    });
  });

  // 5. BOTTOM FOOTER BAR
  const footerY = margin + frameH - 75;
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 20);
  ctx.lineTo(margin + frameW - 50, footerY - 20);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.font = '900 11px Inter, system-ui, sans-serif';
  ctx.fillText('VERIFIED GUEST MODE WORKFLOW', padX, footerY + 5);

  ctx.fillStyle = textPrimary;
  ctx.font = 'bold 15px Inter, system-ui, sans-serif';
  ctx.fillText(topic.actionCallout, padX, footerY + 26);

  // Right pill: URL
  const urlBoxW = 160;
  const urlBoxH = 44;
  const urlBoxX = margin + frameW - 50 - urlBoxW;
  const urlBoxY = footerY - 5;

  drawRoundRect(ctx, urlBoxX, urlBoxY, urlBoxW, urlBoxH, 16);
  ctx.fillStyle = accentColor;
  ctx.fill();

  ctx.fillStyle = badgeText;
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  ctx.fillText('xejesus.app  →', urlBoxX + 24, urlBoxY + 28);

  return canvas;
}

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

function getWrappedLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const testLine = currentLine ? currentLine + ' ' + words[i] : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 3 && ctx.measureText(truncated + '…').width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated + '…';
}

function drawSacredStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number) {
  const points = 4;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

