export type SanctuaryFeatureCategory =
  | 'Sanctuary Portal'
  | 'Exegetical Tools'
  | 'Community & Dialogue'
  | 'Scholarship & Analytics'
  | 'Sanctuary Settings';

export type SanctuaryNavPageId =
  | 'dashboard'
  | 'inquiry'
  | 'then-vs-now'
  | 'cue-cards'
  | 'groups'
  | 'saved-chats'
  | 'reports'
  | 'glossary'
  | 'settings';

export type SanctuaryIconKey =
  | 'home'
  | 'monitor'
  | 'book-open'
  | 'search'
  | 'compass'
  | 'layers'
  | 'users'
  | 'history'
  | 'file-text'
  | 'graduation-cap'
  | 'settings'
  | 'user'
  | 'mic'
  | 'library'
  | 'globe'
  | 'share-2';

export interface SanctuaryNavFeatureDef {
  /** Live page ID used in App.tsx navigation */
  pageId: SanctuaryNavPageId;
  /** Corresponding topic ID in AdminAdStudio */
  adTopicId: string;
  /** Display name in the live Sanctuary sidebar */
  label: string;
  /** Ad Studio category grouping */
  category: SanctuaryFeatureCategory;
  /** Icon identifier shared across App navigation and Ad Studio */
  iconKey: SanctuaryIconKey;
  /** Authoritative flag: true when this feature requires a XeJesUs Premium Profile */
  isPremiumFeature: boolean;
  /** Whether the Tutee role has access to this page */
  tuteeAllowed: boolean;
  /** Short feature summary used for dynamic Ad Studio syncing */
  summary: string;
  /** Default talking points if no bespoke script override exists yet */
  defaultTalkingPoints: string[];
}

export interface SanctuaryStudioFeatureDef {
  id: string;
  name: string;
  category: SanctuaryFeatureCategory;
  iconKey: SanctuaryIconKey;
  requiresPremium: boolean;
  isSubTopic?: boolean;
  parentName?: string;
  linkedPageId?: SanctuaryNavPageId;
  summary: string;
  defaultTalkingPoints: string[];
}

/**
 * SINGLE SOURCE OF TRUTH for the live Sanctuary navigation features in the current code version.
 * App.tsx renders its sidebar from this list, and AdminAdStudio dynamically builds its feature
 * selector, Premium access notices, captions, and scripts from this same list.
 */
export const SANCTUARY_NAV_FEATURES: SanctuaryNavFeatureDef[] = [
  {
    pageId: 'dashboard',
    adTopicId: 'library',
    label: 'Exegesis Library',
    category: 'Sanctuary Portal',
    iconKey: 'book-open',
    isPremiumFeature: false,
    tuteeAllowed: true,
    summary: 'Sacred Scroll Archives & 6-Source Theological Synthesis',
    defaultTalkingPoints: [
      '6 foundational authorities including Asher Wilson 81-book Ethiopian Bible',
      'Original Hebrew, Greek, and Ge\'ez word nuances',
      'Audio Scholar narration & 2-page PDF exegesis export',
    ],
  },
  {
    pageId: 'inquiry',
    adTopicId: 'seek-word',
    label: 'Seek the Word',
    category: 'Exegetical Tools',
    iconKey: 'search',
    isPremiumFeature: false,
    tuteeAllowed: false,
    summary: 'Multi-Perspective Exegesis Engine for Any Scripture or Theological Question',
    defaultTalkingPoints: [
      'Ask any verse or theological inquiry across Old & New Testaments',
      'Standard Pastoral and Deep Academic Exegetical depth modes',
      'Historical Levant context & contemporary moral living application',
    ],
  },
  {
    pageId: 'then-vs-now',
    adTopicId: 'then-vs-now',
    label: 'Then vs Now',
    category: 'Exegetical Tools',
    iconKey: 'compass',
    isPremiumFeature: true,
    tuteeAllowed: false,
    summary: 'Bridging Ancient Levant History with 21st Century Living',
    defaultTalkingPoints: [
      'Side-by-side "Then" (Biblical Era) vs "Now" (21st Century) comparisons',
      'Explore places, peoples, events, and timeless biblical words',
      'Requires a XeJesUs Premium Profile for full comparative exploration & PDF export',
    ],
  },
  {
    pageId: 'cue-cards',
    adTopicId: 'cue-cards',
    label: 'Cue Cards',
    category: 'Exegetical Tools',
    iconKey: 'layers',
    isPremiumFeature: true,
    tuteeAllowed: false,
    summary: 'Search Any Biblical Subject Across Old & New Testaments and Generate Digital Study Cue Cards',
    defaultTalkingPoints: [
      'Search any theological subject across Old & New Testaments (e.g. where Jesus says "I Am" / He is God)',
      'Review curated scripture matches before generating an interactive digital Cue Card deck',
      'Flip cards, practice verse memorization, track mastery progress, and save decks to your Sanctuary',
      'Exclusively available with a XeJesUs Premium Profile',
    ],
  },
  {
    pageId: 'groups',
    adTopicId: 'study-groups',
    label: 'My Study Groups',
    category: 'Community & Dialogue',
    iconKey: 'users',
    isPremiumFeature: false,
    tuteeAllowed: true,
    summary: 'Collaborative Scripture Communions & Shared Exegesis Scrolls',
    defaultTalkingPoints: [
      'Create private study circles and invite fellow Pilgrims or Tutees',
      'Share exegesis scrolls directly into your communion',
      'Guided fellowship discussion threads rooted in scripture',
    ],
  },
  {
    pageId: 'saved-chats',
    adTopicId: 'saved-chats',
    label: 'Saved Chat Sessions',
    category: 'Community & Dialogue',
    iconKey: 'history',
    isPremiumFeature: false,
    tuteeAllowed: true,
    summary: 'Archive, Extend, Rename & Listen to Your Sanctuary Scholar Dialogues',
    defaultTalkingPoints: [
      'Extend any saved conversation with follow-up questions and save directly back onto that session',
      'Rename session titles inline anytime to keep your studies organized',
      'Listen aloud with Scholar Voices or export Literary Work PDFs (Premium)',
    ],
  },
  {
    pageId: 'reports',
    adTopicId: 'reports-menu',
    label: 'Reports Menu',
    category: 'Scholarship & Analytics',
    iconKey: 'file-text',
    isPremiumFeature: true,
    tuteeAllowed: true,
    summary: 'Comprehensive Exegetical Audits & Biblical Coverage Analytics',
    defaultTalkingPoints: [
      'Visual breakdown of Old Testament, Gospels, and Epistles study balance',
      'Thematic focus tracking and 6-source citation integrity',
      'Requires a XeJesUs Premium Profile for full Pilgrim analytics access',
    ],
  },
  {
    pageId: 'glossary',
    adTopicId: 'lexicon-glossary',
    label: 'Lexicon Glossary',
    category: 'Scholarship & Analytics',
    iconKey: 'graduation-cap',
    isPremiumFeature: true,
    tuteeAllowed: true,
    summary: 'Hebrew, Greek, Ge\'ez & Aramaic Concordance with Highlight-to-Lookup',
    defaultTalkingPoints: [
      'Highlight any word or phrase in XeJesUs to look up original roots and save to your Lexicon',
      'Strong\'s Concordance numbers, transliterations, and theological definitions',
      'Requires a XeJesUs Premium Profile',
    ],
  },
  {
    pageId: 'settings',
    adTopicId: 'sanctuary-settings',
    label: 'Sanctuary Settings',
    category: 'Sanctuary Settings',
    iconKey: 'settings',
    isPremiumFeature: false,
    tuteeAllowed: true,
    summary: 'Customize Atmosphere Themes, Scholar Voices, Foundational Sources & Bible Gateways',
    defaultTalkingPoints: [
      'Modern, Traditional Parchment, and Midnight Exegesis atmospheres',
      'Male & Female AI Scholar Voice Personas with audition controls',
      'Primary Foundational Sources & external Bible Canonical Link presets',
    ],
  },
];

const EXTRA_PORTAL_FEATURES: SanctuaryStudioFeatureDef[] = [
  {
    id: 'landing-page',
    name: 'Landing Page',
    category: 'Sanctuary Portal',
    iconKey: 'home',
    requiresPremium: false,
    summary: 'One-Tap Guest Mode Test Drive or Secure Google Sign-In',
    defaultTalkingPoints: [
      'Instant "Test Drive as Guest" entry without registration',
      'Animated "Play How To" guided video tour',
      'Recommended desktop/tablet experience for full study depth',
    ],
  },
  {
    id: 'dashboard',
    name: 'XeJesUs Dashboard',
    category: 'Sanctuary Portal',
    iconKey: 'monitor',
    requiresPremium: false,
    summary: 'Your Pilgrim Exegesis Headquarters & Recent Seekings',
    defaultTalkingPoints: [
      'Pre-loaded foundational Guest Mode seekings (John 11:35 & John 21:11)',
      'Direct access to exegesis scrolls and original Greek lemmas',
      'Launch new inquiries or revisit saved studies in one click',
    ],
  },
];

const SETTINGS_SUB_FEATURES: SanctuaryStudioFeatureDef[] = [
  {
    id: 'settings-profile',
    name: "Pilgrim's Profile",
    category: 'Sanctuary Settings',
    iconKey: 'user',
    requiresPremium: false,
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    summary: 'Personalize Identity, Avatar & Sanctuary Atmosphere Themes',
    defaultTalkingPoints: [
      'Modern Sanctuary, Midnight Exegesis & Traditional Parchment themes',
      'Pilgrim account status and viewing experience guidance',
    ],
  },
  {
    id: 'settings-voices',
    name: 'Scholars Voices',
    category: 'Sanctuary Settings',
    iconKey: 'mic',
    requiresPremium: false,
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    summary: 'High-Fidelity AI Scholar Voice Narration & Audition Controls',
    defaultTalkingPoints: [
      'Male & Female historical scholar voice personas',
      'One-tap auditioning and custom preacher voice selection',
    ],
  },
  {
    id: 'settings-sources',
    name: 'Primary Foundational Sources',
    category: 'Sanctuary Settings',
    iconKey: 'library',
    requiresPremium: false,
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    summary: '6 Academic & Spiritual Pillars Anchoring Every XeJesUs Exegesis',
    defaultTalkingPoints: [
      'Canonical Scriptures & Asher Wilson 81-Book Ethiopian Bible',
      'Original Lexicons, Early Church Fathers, Archaeology & Web Grounding',
    ],
  },
  {
    id: 'settings-canonical-link',
    name: 'Bible Canonical Link',
    category: 'Sanctuary Settings',
    iconKey: 'globe',
    requiresPremium: false,
    isSubTopic: true,
    parentName: 'Sanctuary Settings',
    summary: 'Connect Exegesis Scrolls Directly to Online Bible Gateways',
    defaultTalkingPoints: [
      'Quick presets for BibleGateway, Blue Letter Bible, BibleHub & Ethiopian Canon',
      'Seamless in-text scripture hyperlinking',
    ],
  },
];

/**
 * Dynamically assembled Sanctuary Studio Registry synchronized directly with SANCTUARY_NAV_FEATURES.
 * Whenever a feature is added to SANCTUARY_NAV_FEATURES (such as Cue Cards), it automatically
 * appears here with its live Premium Profile requirement.
 */
export const SANCTUARY_STUDIO_REGISTRY: SanctuaryStudioFeatureDef[] = [
  ...EXTRA_PORTAL_FEATURES,
  ...SANCTUARY_NAV_FEATURES.map((nav) => ({
    id: nav.adTopicId,
    name: nav.label === 'Exegesis Library' ? 'XeJesUs Library' : nav.label,
    category: nav.category,
    iconKey: nav.iconKey,
    requiresPremium: nav.isPremiumFeature,
    linkedPageId: nav.pageId,
    summary: nav.summary,
    defaultTalkingPoints: nav.defaultTalkingPoints,
  })),
  ...SETTINGS_SUB_FEATURES,
];

export const SANCTUARY_CATEGORIES_ORDER: {
  category: SanctuaryFeatureCategory;
  displayLabel: string;
}[] = [
  { category: 'Sanctuary Portal', displayLabel: 'Portal & Headquarters' },
  { category: 'Exegetical Tools', displayLabel: 'Exegetical Query Tools' },
  { category: 'Community & Dialogue', displayLabel: 'Community & Dialogue' },
  { category: 'Scholarship & Analytics', displayLabel: 'Scholarship & Analytics' },
  { category: 'Sanctuary Settings', displayLabel: 'Sanctuary Settings & Pillars' },
];

export function isPremiumSanctuaryTopic(topicId: string): boolean {
  const found = SANCTUARY_STUDIO_REGISTRY.find((f) => f.id === topicId);
  return Boolean(found?.requiresPremium);
}

/**
 * Ensures any Premium-only feature's Publication Caption & Hashtags explicitly states
 * that a XeJesUs Premium Profile is required to access the feature.
 */
export function ensurePremiumCaptionNotice(
  caption: string,
  featureName: string,
  requiresPremium: boolean
): string {
  if (!requiresPremium) return caption;

  const alreadyMentionsPremium = /premium\s+profile/i.test(caption);
  let updated = caption.trim();

  if (!alreadyMentionsPremium) {
    const noticeLine = `⭐ Premium Profile Required: "${featureName}" can only be accessed using a XeJesUs Premium Profile. Upgrade your Pilgrim profile inside XeJesUs to unlock full access!`;
    const hashtagMatch = updated.match(/\n(#[^\n]+)$/);
    if (hashtagMatch && hashtagMatch.index !== undefined) {
      const body = updated.slice(0, hashtagMatch.index).trimEnd();
      const tags = hashtagMatch[1];
      updated = `${body}\n\n${noticeLine}\n\n${tags}`;
    } else {
      updated = `${updated}\n\n${noticeLine}`;
    }
  }

  if (!/#XeJesUsPremium\b/i.test(updated)) {
    updated = `${updated} #XeJesUsPremium`;
  }

  return updated;
}

/**
 * Ensures any Premium-only feature's Production Script explicitly states in both
 * stage directions and spoken voiceover that it requires a XeJesUs Premium Profile.
 */
export function ensurePremiumScriptNotice(
  fullScript: string,
  featureName: string,
  requiresPremium: boolean
): string {
  if (!requiresPremium) return fullScript;
  if (/premium\s+profile/i.test(fullScript)) return fullScript;

  const trimmed = fullScript.trim();
  const isRadioPlain = !trimmed.includes('VOICEOVER:') && trimmed.startsWith('"');

  if (isRadioPlain) {
    const notice = `Please note: ${featureName} is an exclusive tool that can only be accessed using a XeJesUs Premium Profile. Upgrade your Pilgrim profile inside the Sanctuary to unlock it.`;
    if (trimmed.endsWith('"')) {
      return `${trimmed.slice(0, -1)}\n\n${notice}"`;
    }
    return `${trimmed}\n\n${notice}`;
  }

  const premiumBlock = `[ACCESS REQUIREMENT — PREMIUM PROFILE ONLY]
[Visual: Radiant gold badge highlights "XeJesUs Premium Profile Required" beside ${featureName}]
VOICEOVER: "Please note: ${featureName} can only be accessed using a XeJesUs Premium Profile. Upgrade your Pilgrim profile inside the Sanctuary to unlock full access."`;

  return `${trimmed}\n\n${premiumBlock}`;
}
