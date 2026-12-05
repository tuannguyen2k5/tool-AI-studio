export type NicheId =
  | 'history'
  | 'science'
  | 'finance'
  | 'psychology'
  | 'story'
  | 'tech';

export type AspectRatio = '16:9' | '9:16';
export type ArtStyle = 'handdrawn' | 'flat' | 'paper' | 'comic';
export type TransitionType =
  | 'cut'
  | 'fade'
  | 'fade-black'
  | 'flash-white'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'wipe-left'
  | 'iris-in'
  | 'zoom'
  | 'zoom-out'
  | 'curtain'
  | 'spin-zoom'
  | 'glitch';
export type AtmosphereEffect =
  | 'none'
  | 'sunbeams'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'sparkles'
  | 'bokeh'
  | 'data_rain';

export type BgmPreset =
  | 'none'
  | 'gentle_folk'
  | 'epic_history'
  | 'playful'
  | 'mystery'
  | 'lofi_study'
  | 'upbeat_pop'
  | 'emotional_piano'
  | 'tech_pulse';

export type SfxId =
  | 'none'
  | 'pop'
  | 'whoosh'
  | 'coin'
  | 'stamp'
  | 'drum'
  | 'ding'
  | 'alert'
  | 'paper';

export type EmotionId =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'thinking'
  | 'worried'
  | 'smug';

export type AnimationId =
  | 'idle'
  | 'talk'
  | 'walk'
  | 'wave'
  | 'point'
  | 'think'
  | 'shock'
  | 'celebrate'
  | 'bow'
  | 'run'
  | 'jump'
  | 'clap'
  | 'shrug'
  | 'dance'
  | 'nod'
  | 'facepalm';

export type OutfitId =
  | 'ao_ba_ba'
  | 'long_bao'
  | 'ao_quan'
  | 'ao_giap'
  | 'ao_dai_the'
  | 'vest'
  | 'blouse'
  | 'hoodie'
  | 'toga'
  | 'robot_body'
  | 'casual';

export type HeadwearId =
  | 'none'
  | 'non_la'
  | 'mu_vua'
  | 'mu_quan'
  | 'khan_xep'
  | 'mu_linh'
  | 'vong_nguyet_que'
  | 'mu_phi_hanh_gia'
  | 'mu_tham_tu'
  | 'tai_nghe'
  | 'mu_tuong'
  | 'mu_thanh'
  | 'khan_vanh'
  | 'mu_su_than';

export type HairStyleId =
  | 'short'
  | 'side_part'
  | 'bun_old'
  | 'long'
  | 'bob'
  | 'spiky'
  | 'bald'
  | 'ponytail';

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  niche?: NicheId;
  gender: 'male' | 'female' | 'robot';
  skinColor: string;
  hairStyle: HairStyleId;
  hairColor: string;
  outfit: OutfitId;
  outfitColor: string;
  outfitAccentColor: string;
  headwear: HeadwearId;
  glasses: boolean;
  beard: 'none' | 'goatee' | 'full' | 'mustache';
  cheekBlush: boolean;
  voiceId: string;
  voiceRate: number;   // 0.75..1.4
  voicePitch: number;  // -20..20 (Hz/percent offset)
  scaleDefault: number; // 0.7..1.4
}

export interface WordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface SceneActor {
  id: string;
  characterId: string;
  x: number;         // normalized 0..1
  y: number;         // normalized 0..1 (foot anchor)
  scale: number;     // 0.4..2.0
  flipX: boolean;
  emotion: EmotionId;
  animation: AnimationId;
}

export interface TextClip {
  id: string;
  text: string;
  startTime: number; // relative to scene start (sec)
  duration: number;
  x: number;         // normalized 0..1
  y: number;         // normalized 0..1
  fontSize: number;  // base px at 1080p height
  color: string;
  bgColor: string;   // 'transparent' or hex
  style: 'banner' | 'callout' | 'stamp' | 'title';
  effect: 'pop' | 'fade' | 'slide-up' | 'typewriter';
  /** Tiếng động phát khi chữ xuất hiện */
  sfx?: SfxId;
}

export interface DialogueClip {
  id: string;
  characterId: string; // 'narrator' or character id
  speakerName: string;
  text: string;
  startTime: number;   // relative to scene start (sec)
  duration: number;    // estimated or exact audioDuration
  voiceId?: string;
  rate?: number;
  pitch?: number;
  audioHash?: string;
  audioUrl?: string;
  audioDuration?: number;
  wordTimings?: WordTiming[];
  /** 'recorded' = giọng người dùng tự thu/tải lên — không bị tạo lại bằng TTS */
  voiceSource?: 'tts' | 'recorded';
  /** Lời thoại lúc thu âm (để cảnh báo khi lời đã sửa mà chưa thu lại) */
  recordedText?: string;
}

export interface ActionClip {
  id: string;
  actorId: string;     // matches SceneActor.id or SceneActor.characterId
  animation: AnimationId;
  emotion?: EmotionId;
  startTime: number;
  duration: number;
  targetX?: number;
  targetY?: number;
  /** Vị trí bắt đầu (đi vào khung hình): di chuyển từ fromX/fromY về vị trí gốc của diễn viên */
  fromX?: number;
  fromY?: number;
}

export interface PropClip {
  id: string;
  propId: string;
  label?: string;
  chartData?: number[];
  x: number;
  y: number;
  scale: number;
  rotation?: number;
  startTime: number;
  duration: number;
  sfx: SfxId;
  entrance: 'pop' | 'slide-up' | 'fade' | 'none';
}

export interface CameraKeyframe {
  startZoom: number;
  endZoom: number;
  panX: number; // -0.2..0.2
  panY: number; // -0.2..0.2
}

/**
 * Một góc máy trong cảnh (do Đạo diễn tự động tạo hoặc người dùng chỉnh).
 * focusX/focusY là điểm (0..1) được đưa vào giữa khung; zoom > 1 là cận cảnh.
 */
export interface CameraShot {
  startTime: number;
  duration: number;
  zoomFrom: number;
  zoomTo: number;
  focusX: number;
  focusY: number;
  /** Điểm focus lúc bắt đầu (để lia máy); mặc định = focusX/focusY */
  focusFromX?: number;
  focusFromY?: number;
  ease?: 'linear' | 'smooth' | 'punch';
  /** Rung máy 0..1 cho khoảnh khắc kịch tính */
  shake?: number;
  label?: string;
}

export interface Scene {
  id: string;
  chapterId?: string;
  title: string;
  duration: number;
  backgroundId: string;
  timeOfDay: 'day' | 'sunset' | 'night';
  atmosphere?: AtmosphereEffect;
  camera: CameraKeyframe;
  /** Nếu có, thay thế camera đơn: danh sách góc máy theo thời gian */
  shots?: CameraShot[];
  transition?: TransitionType;
  transitionDuration?: number;
  notes?: string;
  actors: SceneActor[];
  texts: TextClip[];
  dialogues: DialogueClip[];
  actions: ActionClip[];
  props: PropClip[];
}

export interface Chapter {
  id: string;
  title: string;
  summary?: string;
}

export type FactVerdict = 'ok' | 'doubtful' | 'wrong' | 'unverifiable';
export interface FactCheckItem {
  ref: string;
  sceneId: string;
  dialogueId: string;
  /** Khóa đầu câu để biết câu đã bị sửa sau lần kiểm */
  key: string;
  text: string;
  verdict: FactVerdict;
  note: string;
  correction: string;
  source: string;
  /** Người dùng đã xử lý (sửa / xác nhận) */
  resolved?: boolean;
}
export interface FactCheckReport {
  checkedAt: string;
  items: FactCheckItem[];
}

export interface SourceCitation {
  title: string;
  url?: string;
  snippet?: string;
}

export type CaptionStyle = 'classic' | 'karaoke' | 'bounce';
export type DirectorIntensity = 'calm' | 'balanced' | 'energetic';

export interface DirectorSettings {
  enabled: boolean;
  intensity: DirectorIntensity;
  lastRunAt?: string;
  /** Dấu vân tay nội dung mỗi mục Đạo diễn tạo (id → chữ ký) — để nhận ra mục người dùng đã sửa tay */
  signatures?: Record<string, string>;
  /** Id mục Đạo diễn mà người dùng đã xóa/sửa — lần dựng sau không tạo lại */
  suppressed?: string[];
  /** Kế hoạch góc máy do AI đọc kịch bản đề xuất (dùng lại mỗi lần dựng, kể cả sau TTS) */
  aiPlan?: AiShotPlan;
}

export type ShotHint = 'wide' | 'medium' | 'close' | 'push' | 'prop' | 'two';

/** Gợi ý của AI cho 1 nhịp (câu) — khớp với nhịp bằng chỉ số + "khóa" đầu câu */
export interface AiBeatHint {
  /** Chỉ số nhịp trong cảnh */
  i: number;
  /** Khóa đầu câu đã chuẩn hóa, để bỏ qua gợi ý khi lời thoại đã bị sửa */
  key: string;
  /** Loại nhịp (BeatType) AI hiểu từ ý câu */
  type?: string;
  camera?: ShotHint;
  /** Đạo cụ nên hiện; null = không cần đạo cụ */
  propId?: string | null;
  /** Cụm chữ nhấn ngắn in lên màn hình */
  text?: string;
  emotion?: EmotionId;
  animation?: AnimationId;
  /** Mô tả hình ảnh AI hình dung (hiển thị cho người dùng) */
  visual?: string;
}

export interface AiShotPlan {
  generatedAt: string;
  scenes: Record<string, AiBeatHint[]>;
}

export interface MovieProject {
  id: string;
  title: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  artStyle: ArtStyle;
  bgm: BgmPreset;
  bgmVolume: number;
  defaultTransition: TransitionType;
  language: 'vi' | 'en';
  narratorVoice: string;
  narratorRate: number;
  showSubtitles: boolean;
  /** classic = cả câu; karaoke = tô sáng từng chữ đang đọc; bounce = cụm 3–5 chữ to, nảy theo nhịp (hợp video ngắn) */
  captionStyle?: CaptionStyle;
  director?: DirectorSettings;
  /** Bộ nhận diện kênh đã gắn vào phim (logo chìm + màn kết) */
  brand?: BrandKit;
  /** Caption riêng từng nền tảng do AI viết (xem shared/utils/platformCaptions.ts) */
  platformCaptions?: import('./utils/platformCaptions.js').PlatformCaptions;
  /** Kết quả kiểm chứng sự kiện gần nhất (shared/factcheck/factCheck.ts) */
  factCheck?: FactCheckReport;
  updatedAt: string;
  notes: string;
  sources: SourceCitation[];
  characters: CharacterDef[];
  chapters: Chapter[];
  scenes: Scene[];
}

export interface QaIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  sceneId?: string;
  sceneTitle?: string;
  code:
    | 'DIALOGUE_OVERFLOW'
    | 'MISSING_AUDIO'
    | 'ACTOR_OVERLAP'
    | 'TEXT_CLIPPING_9_16'
    | 'STATIC_LONG_SCENE'
    | 'REPETITIVE_BACKGROUND'
    | 'EMPTY_SCENE'
    | 'MISSING_SOURCES'
    | 'FACT_UNCHECKED'
    | 'FACT_DISPUTED'
    | 'VOICE_STALE';
  message: string;
  suggestion: string;
  autoFixable: boolean;
}

export interface EvaluationDimension {
  key: 'hook' | 'pacing' | 'duration' | 'structure' | 'monetization';
  label: string;
  score: number; // 0..100
  feedback: string;
}

export type ImprovementActionType =
  | 'STRENGTHEN_HOOK_YT'
  | 'TIGHTEN_HOOK_TIKTOK'
  | 'ADD_VISUAL_PROP'
  | 'SPLIT_OR_SPEEDUP_TIKTOK'
  | 'ADD_CTA_ENDING'
  | 'ADD_RELATED_VIDEO_CTA'
  | 'ADD_SHARE_CTA_FACEBOOK'
  | 'ENABLE_SUBTITLES'
  | 'DIVERSIFY_BACKGROUNDS'
  | 'CREATE_SHORT_CUT_9_16';

export interface ChannelImprovement {
  id: string;
  sceneId?: string;
  sceneTitle?: string;
  text: string;
  action: ImprovementActionType;
  actionLabel: string;
}

export type PlatformId = 'youtube' | 'youtube_shorts' | 'tiktok' | 'facebook_reels';

export interface PlatformEvaluation {
  platform: PlatformId;
  overallScore: number; // 0..100
  verdict: 'Xuất sắc' | 'Khá tốt' | 'Cần cải thiện' | 'Chưa đạt';
  dimensions: EvaluationDimension[];
  strengths: string[];
  improvements: ChannelImprovement[];
}

export interface SeoPackaging {
  titleIdeas: string[];
  thumbnailConcept: string;
  descriptionTemplate: string;
  hashtags: string[];
  chaptersText: string;
  shortsPackaging: {
    title: string;
    hashtags: string[];
    relatedVideoHook: string;
  };
  facebookPackaging: {
    caption: string;
    hashtags: string[];
    shareHook: string;
  };
}

export interface ChannelEvaluation {
  youtube: PlatformEvaluation;
  youtubeShorts: PlatformEvaluation;
  tiktok: PlatformEvaluation;
  facebookReels: PlatformEvaluation;
  stats: {
    totalDurationSec: number;
    sceneCount: number;
    avgSceneDurationSec: number;
    totalWords: number;
    wpm: number;
    patternInterruptPerMin: number;
    uniqueBackgrounds: number;
  };
  packaging: SeoPackaging;
}

export type ContentFormat = 'yt_long' | 'yt_short' | 'tiktok' | 'fb_reel';

export interface ContentPlanItem {
  id: string;
  title: string;
  niche: NicheId;
  format: ContentFormat;
  status: 'idea' | 'scripting' | 'published';
  notes?: string;
  /** Ngày dự kiến đăng (YYYY-MM-DD) — dùng cho lịch tháng */
  scheduledDate?: string;
  /** Dự án phim đã tạo từ ý tưởng này */
  projectId?: string;
}

export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface BrandKit {
  /** Tên hiển thị trên màn kết */
  channelName: string;
  /** @handle hiển thị ở logo chìm */
  handle: string;
  /** 1–3 ký tự in trong logo tròn */
  logoText: string;
  primaryColor: string;
  accentColor: string;
  watermark: boolean;
  watermarkPosition: WatermarkPosition;
  /** Thêm màn kết thương hiệu ở cuối phim */
  outro: boolean;
  outroText: string;
  outroSeconds: number;
}

/** Nhật ký số liệu sau khi đăng (nhập tay từ YouTube Studio / TikTok / Meta) */
export interface AnalyticsEntry {
  id: string;
  projectId?: string;
  title: string;
  platform: PlatformId;
  publishedAt: string;
  url?: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  /** % xem hết / thời gian xem trung bình (%) */
  retentionPct?: number;
  /** CTR ảnh bìa (%) — chỉ YouTube */
  ctrPct?: number;
  subscribersGained?: number;
  notes?: string;
  updatedAt: string;
}

export type BatchItemStatus = 'waiting' | 'writing' | 'voicing' | 'rendering' | 'done' | 'error';

export interface BatchItem {
  id: string;
  topic: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  targetMinutes: number;
  /** Xuất thêm bản khổ còn lại */
  dualFormat: boolean;
  status: BatchItemStatus;
  progress: number;
  message?: string;
  projectId?: string;
  outputs?: { aspectRatio: AspectRatio; mp4Url: string; srtUrl?: string }[];
  error?: string;
  createdAt: string;
}

export interface ChannelProfile {
  channelName: string;
  primaryNiche: NicheId;
  secondaryNiche?: NicheId;
  /** 'both' = YouTube + TikTok (giữ để tương thích), 'all' = YouTube + TikTok + Facebook Reels */
  targetPlatform: 'both' | 'all' | 'youtube' | 'tiktok' | 'facebook';
  mascotCharacterId: string;
  brandColor: string;
  defaultArtStyle: ArtStyle;
  defaultVoice: string;
  weeklyGoalVideos: number;
  completedChecklistIds: string[];
  contentQueue?: ContentPlanItem[];
  /** Câu trả lời bảng hỏi "Khởi đầu kênh" của người mới (để mở lại & chỉnh) */
  beginnerAnswers?: BeginnerAnswers;
  /** Thời điểm áp dụng kế hoạch đề xuất gần nhất */
  beginnerPlanAppliedAt?: string;
  brandKit?: BrandKit;
  analytics?: AnalyticsEntry[];
  notes: string;
  updatedAt: string;
}

export type BeginnerGoal = 'income' | 'fast_growth' | 'brand' | 'hobby';
export type BeginnerAudience = 'teen' | 'young_adult' | 'adult' | 'senior';
export type BeginnerFormatPref = 'short' | 'long' | 'both' | 'unsure';
export type BeginnerPlatform = 'youtube' | 'tiktok' | 'facebook';

export interface BeginnerAnswers {
  interests: NicheId[];
  goal: BeginnerGoal;
  hoursPerWeek: number;
  audience: BeginnerAudience;
  formatPref: BeginnerFormatPref;
  /** Rỗng = chưa biết, để hệ thống tự chọn */
  platforms: BeginnerPlatform[];
  language: 'vi' | 'en';
  hasExperience: boolean;
}

export type AiProviderId = 'gemini' | 'claude' | 'openai';

export interface AiSettings {
  activeProvider: AiProviderId;
  geminiApiKey: string;
  geminiModel: string;
  geminiUseSearch: boolean;
  claudeApiKey: string;
  claudeModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  /** Giọng máy: edge = Edge TTS miễn phí (không chính thức); azure = Azure Speech (có giấy phép dùng thương mại ở gói trả phí) */
  ttsProvider?: 'edge' | 'azure';
  azureSpeechKey?: string;
  azureSpeechRegion?: string;
}

export interface ExportJobState {
  id: string;
  projectId: string;
  status: 'queued' | 'preparing_audio' | 'rendering' | 'encoding' | 'done' | 'error' | 'cancelled';
  percent: number;
  currentSceneIndex: number;
  totalScenes: number;
  currentSceneTitle: string;
  fps: number;
  etaSec: number;
  mp4Url?: string;
  srtUrl?: string;
  mp4Path?: string;
  srtPath?: string;
  aspectRatio?: AspectRatio;
  error?: string;
}
