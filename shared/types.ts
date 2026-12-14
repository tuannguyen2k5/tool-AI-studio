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
  | 'glitch'
  /** Tua lại (băng hình chạy ngược, sọc nhiễu) — mở đầu POV: cao trào rồi quay về quá khứ */
  | 'rewind';
export type AtmosphereEffect =
  | 'none'
  | 'sunbeams'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'sparkles'
  | 'bokeh'
  | 'data_rain'
  | 'smoke'
  | 'embers';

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
  | 'paper'
  | 'footsteps'
  | 'sword'
  | 'cheer'
  | 'boom'
  | 'sting'
  | 'march'
  | 'gasp';

/** Tâm trạng nhạc của trường đoạn (GĐ6: nhạc đổi theo cảm xúc) */
export type MusicMood = 'calm' | 'tense' | 'epic' | 'sad' | 'mystery' | 'joyful' | 'silence';

/** Tiếng nền theo cảnh (lặp suốt cảnh, nhỏ dưới giọng) */
export type AmbienceKind = 'fire' | 'crowd' | 'battle' | 'water' | 'night' | 'wind' | 'rain';

export interface SoundDesignSettings {
  /** Nhạc nền đổi theo tâm trạng từng trường đoạn (mặc định bật) */
  adaptiveMusic?: boolean;
  /** Tiếng động theo hành động nhân vật/quần chúng (mặc định bật) */
  actionSfx?: boolean;
  /** Tiếng nền theo cảnh: lửa, đám đông, sông nước, đêm… (mặc định bật) */
  ambience?: boolean;
  /** Giọng kể đổi nhịp/cao độ theo cảm xúc cảnh (mặc định bật) */
  expressiveVoice?: boolean;
}

export type EmotionId =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'thinking'
  | 'worried'
  | 'smug'
  /** Gồng sức, nghiến răng (kéo, đẩy, xung trận) */
  | 'determined';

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
  | 'facepalm'
  /** Cầm đồ vật trước người */
  | 'hold'
  /** Giơ cao đồ vật (đuốc, cờ, kiếm) */
  | 'raise'
  /** Ngả người kéo (dây, thuyền, pháo) */
  | 'pull'
  /** Chồm người đẩy */
  | 'push'
  /** Quỳ gối (lạy, xin hàng, bái kiến) */
  | 'kneel'
  /** Xông tới chém / đâm */
  | 'strike'
  /** Đưa đồ vật cho người đối diện */
  | 'give'
  /** Ôm người đối diện */
  | 'hug'
  /** Bắt tay */
  | 'handshake'
  /** Đặt tay lên vai an ủi */
  | 'comfort';

/** Đồ vật nhân vật cầm trên tay (vẽ theo tay, cử động theo tay) */
export type HeldItemId =
  | 'spear'
  | 'sword'
  | 'flag'
  | 'torch'
  | 'lantern'
  | 'scroll'
  | 'book'
  | 'hoe'
  | 'brush'
  | 'rope'
  /** Ấn vàng / ngọc tỷ */
  | 'seal'
  /** Tấm bản đồ */
  | 'map';

/** Chi tiết khuôn mặt giúp nhân vật khác nhau rõ hơn */
export type FaceDetailId = 'wrinkles' | 'eye_bags' | 'stubble' | 'scar' | 'freckles' | 'mole';
export type CharacterAge = 'child' | 'young' | 'adult' | 'elder';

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
  /** Tuổi: elder tự thêm nếp nhăn, quầng mắt; child đầu to, người thấp */
  age?: CharacterAge;
  faceDetails?: FaceDetailId[];
  /** Màu quần (mặc định: tối hơn màu áo) */
  pantsColor?: string;
  /** Tên gọi khác / danh xưng để nhận ra nhân vật trong lời kể (vd "Quang Trung", "vua Quang Trung") */
  aliases?: string[];
  /** Phe trong truyện: ta (đứng trái) / địch (đứng phải, đối mặt) / trung lập */
  side?: CharacterSide;
  voiceId: string;
  voiceRate: number;   // 0.75..1.4
  voicePitch: number;  // -20..20 (Hz/percent offset)
  scaleDefault: number; // 0.7..1.4
  /** Các lớp vẽ vector bổ sung do AI thiết kế riêng (phụ kiện, áo choàng, huy hiệu...) */
  customLayers?: CharacterCustomLayer[];
}

export type VectorAnim = 'none' | 'float' | 'sway' | 'pulse' | 'drift' | 'flicker';
export type ScenicMotif =
  | 'mountain_range'
  | 'cloud'
  | 'tree'
  | 'building'
  | 'pagoda'
  | 'lantern'
  | 'water'
  | 'archway'
  | 'window'
  | 'bookshelf'
  | 'spotlight'
  | 'grid_floor'
  | 'fire_torch'
  | 'ship'
  | 'fort'
  | 'war_flag'
  | 'tent'
  | 'city_gate'
  | 'smoke_column'
  | 'bamboo'
  | 'bridge';

export interface VectorDrawOp {
  op: 'rect' | 'circle' | 'ellipse' | 'polygon' | 'line' | 'arc' | 'text' | 'motif';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: [number, number][];
  startDeg?: number;
  endDeg?: number;
  fill?: string;
  stroke?: string;
  lineWidth?: number;
  radius?: number;
  dashed?: boolean;
  alpha?: number;
  text?: string;
  size?: number;
  bg?: string;
  rotateDeg?: number;
  motif?: ScenicMotif;
  variant?: string;
  color?: string;
  accent?: string;
  count?: number;
  anim?: VectorAnim;
  /** Lớp chiều sâu: far (xa, sau sương chân trời) | mid (mặc định) | near (tiền cảnh, đậm) */
  depth?: 'far' | 'mid' | 'near';
}

/** Sắc màu phủ lên bối cảnh để 2 nơi dùng chung bối cảnh vẽ sẵn trông khác nhau */
export type BackgroundTint = 'none' | 'warm' | 'cool' | 'ember' | 'mist' | 'dawn' | 'gold' | 'dusk';

/** Biến thể của một bối cảnh vẽ sẵn cho từng địa điểm: sắc màu + vật mốc phủ thêm (motif) */
export interface BackgroundVariant {
  tint?: BackgroundTint;
  /** Chỉ các lớp "op":"motif" ở xa (sát chân trời, hai bên khung) để không che nhân vật */
  landmarks?: VectorDrawOp[];
}

export interface CustomBackgroundSpec {
  id: string;
  name: string;
  description?: string;
  skyTop: string;
  skyMid?: string;
  skyBottom: string;
  horizonY: number;
  groundTop: string;
  groundBottom: string;
  lighting?: 'warm' | 'cool' | 'dramatic' | 'neon' | 'vintage' | 'natural';
  /** Chất liệu mặt đất vẽ thêm (cỏ, đất, đá, nước, cát, sàn gỗ, sàn gạch, tuyết) */
  groundDetail?: 'grass' | 'dirt' | 'stone' | 'water' | 'sand' | 'wood_floor' | 'tile_floor' | 'snow' | 'none';
  /** Độ sương chân trời 0..0.6 (phối cảnh khí quyển: vật ở xa mờ dần) */
  haze?: number;
  celestial?: {
    kind: 'sun' | 'moon' | 'planet' | 'stars' | 'none';
    x: number;
    y: number;
    radius: number;
    color?: string;
  };
  layers: VectorDrawOp[];
}

export interface CharacterCustomLayer {
  anchor: 'back' | 'body' | 'head';
  op: 'rect' | 'circle' | 'ellipse' | 'polygon' | 'line' | 'arc';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: [number, number][];
  startDeg?: number;
  endDeg?: number;
  fill?: string;
  stroke?: string;
  lineWidth?: number;
  radius?: number;
  alpha?: number;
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
  /** Đồ vật cầm trên tay */
  holding?: HeldItemId;
  /** Góc xoay 3/4 (2.5D): 0 = nhìn thẳng, 1 = nghiêng hẳn về phía mặt quay. Không đặt = tự chọn */
  yaw?: number;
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
  /** hud: bảng thông số kiểu game, chữ dạng "NHÃN|GIÁ TRỊ" */
  style: 'banner' | 'callout' | 'stamp' | 'title' | 'hud';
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
  /** true = voiceId/rate/pitch do app ghi lại sau khi tạo giọng (không phải người dùng tự đặt) */
  voiceAuto?: boolean;
  audioHash?: string;
  audioUrl?: string;
  audioDuration?: number;
  wordTimings?: WordTiming[];
  /** 'recorded' = giọng người dùng tự thu/tải lên — không bị tạo lại bằng TTS */
  voiceSource?: 'tts' | 'recorded';
  /** Lời thoại lúc thu âm (để cảnh báo khi lời đã sửa mà chưa thu lại) */
  recordedText?: string;
  /** Kiểu phụ đề riêng cho câu thoại này (bỏ trống = theo mặc định phim) */
  captionStyle?: CaptionStyle;
  /** Nói với ai (nhân vật trong truyện) — người nghe quay sang, người nói hướng về họ */
  toCharacterId?: string;
  /** Lời đối đáp do AI kịch hóa từ lời kể (không phải trích dẫn lịch sử) */
  dramatized?: boolean;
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
  /** Cầm đồ vật trong lúc diễn (ghi đè holding của diễn viên) */
  holding?: HeldItemId;
  /** Bước tới vị trí x mới trong lúc diễn và đứng luôn ở đó sau khi xong */
  moveTo?: number;
  /** Nhìn về phía diễn viên này (id hoặc characterId) trong lúc diễn */
  lookAt?: string;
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
  /** Ảnh tư liệu tải lên (PNG/JPG dạng data URL) */
  imageDataUrl?: string;
  /** photo: lồng vào khung ảnh tư liệu (viền trắng, băng dính, chú thích & nguồn) */
  frame?: 'photo';
  caption?: string;
  source?: string;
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
  /** Góc máy nhập vai: 'hands' = thấy hai tay nhân vật chính cầm đồ (góc nhìn thứ nhất); 'behind' = từ sau lưng nhân vật chính */
  pov?: 'hands' | 'behind';
  /** Diễn viên nhân vật chính (bị thay bằng tay / lưng trong góc POV) */
  heroActorId?: string;
  /** Đồ trên tay trong góc 'hands' */
  heroItem?: HeldItemId;
}

/** Nhóm quần chúng: nhiều người cùng làm một việc, mỗi người một nét (sinh từ 1 nhân vật gốc) */
export interface CrowdGroup {
  id: string;
  /** Nhân vật gốc (trang phục chung), vd lính, dân làng */
  characterId: string;
  /** 2..14 người */
  count: number;
  /** Dải đứng theo chiều ngang (0..1) */
  x0: number;
  x1: number;
  /** Chân hàng đầu (0..1) */
  y: number;
  /** 1..3 hàng (hàng sau nhỏ & cao hơn) */
  rows?: number;
  scale?: number;
  animation?: AnimationId;
  /** Nét mặt trộn ngẫu nhiên trong nhóm */
  emotions?: EmotionId[];
  holding?: HeldItemId;
  /** Hướng nhìn: right = quay sang phải */
  facing?: 'left' | 'right' | 'mixed';
  /** Kéo dây: dây nối tay cả nhóm tới điểm x này (vd khẩu pháo, con thuyền) */
  ropeToX?: number;
  startTime?: number;
  duration?: number;
}

export type SceneLightKind = 'lamp' | 'candle' | 'fire' | 'torch' | 'window' | 'moon';

/** Nguồn sáng trong cảnh: quầng sáng ấm + phần còn lại tối dần */
export interface SceneLight {
  id: string;
  kind: SceneLightKind;
  x: number;
  y: number;
  /** Bán kính quầng sáng theo chiều rộng khung (mặc định theo loại) */
  radius?: number;
  color?: string;
  /** 0..1 */
  intensity?: number;
  /** Vẽ cả vật phát sáng (đèn dầu, nến, đống lửa…). Mặc định có, trừ window/moon */
  showSource?: boolean;
}

export interface Scene {
  id: string;
  chapterId?: string;
  title: string;
  duration: number;
  backgroundId: string;
  timeOfDay: 'day' | 'sunset' | 'night';
  atmosphere?: AtmosphereEffect;
  /** Biến thể bối cảnh theo địa điểm (sắc màu, vật mốc) — do sổ địa điểm đặt */
  backgroundVariant?: BackgroundVariant;
  camera: CameraKeyframe;
  /** Nếu có, thay thế camera đơn: danh sách góc máy theo thời gian */
  shots?: CameraShot[];
  transition?: TransitionType;
  transitionDuration?: number;
  notes?: string;
  /** Địa điểm của trường đoạn (vd "Điện Thái Hòa, Phú Xuân") — cùng địa điểm thì giữ bối cảnh & cắt thẳng */
  location?: string;
  /** Cảnh quay ngược về quá khứ sau đoạn mở đầu cao trào (vd "3 năm trước") → chuyển cảnh tua lại + nhãn */
  rewindLabel?: string;
  actors: SceneActor[];
  texts: TextClip[];
  dialogues: DialogueClip[];
  actions: ActionClip[];
  props: PropClip[];
  /** Quần chúng theo nhóm */
  crowd?: CrowdGroup[];
  /** Nguồn sáng (đèn, nến, lửa, cửa sổ) */
  lights?: SceneLight[];
  /** Độ tối phần ngoài quầng sáng 0..1 (mặc định theo giờ trong ngày) */
  darkness?: number;
  /** Nhân vật diễn trong trường đoạn (chế độ "Nhân vật tự diễn") — luôn có mặt cả cảnh */
  cast?: string[];
  /** Tâm trạng nhạc người dùng chọn (không đặt = tự nhận theo lời kể) */
  musicMood?: MusicMood;
  /** Tiếng nền người dùng chọn ([] = tắt; không đặt = tự nhận) */
  ambience?: AmbienceKind[];
}

export type LocationMatchConfidence = 'high' | 'medium' | 'low';
export interface LocationEntry {
  /** Tên địa điểm đã chuẩn hóa (khóa so khớp với scene.location) */
  key: string;
  name: string;
  backgroundId: string;
  confidence: LocationMatchConfidence;
  /** match = máy khớp theo tên; ai = giữ lựa chọn của AI viết kịch bản; custom = AI vẽ riêng; user = người dùng chọn (không bị ghi đè) */
  source: 'match' | 'ai' | 'custom' | 'user';
  timeOfDay?: 'day' | 'sunset' | 'night';
  /** Bối cảnh AI viết kịch bản chọn lúc đầu — để nút "Về bối cảnh gốc" */
  originalBackgroundId?: string;
  /** Biến thể đang dùng cho địa điểm (máy tự chọn) */
  variant?: BackgroundVariant;
  /** Người dùng tắt biến thể cho địa điểm này */
  variantOff?: boolean;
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

/** AI soát hình (GĐ4): AI nhìn các khung hình chính và chỉ lỗi hình */
export type VisualIssueType =
  | 'motion_glitch'
  | 'background_mismatch'
  | 'character_mismatch'
  | 'text_overlap'
  | 'prop_mismatch'
  | 'prop_overlap'
  | 'cropped'
  | 'empty_frame'
  | 'cluttered'
  | 'low_contrast'
  | 'other';

export type VisualFixAction =
  /** Làm mượt chuyển động trong khoảng dải khung (zoom/lia/đi/chữ chớp) */
  | { action: 'smooth_motion' }
  | { action: 'move_text'; textId: string; y: number }
  | { action: 'remove_text'; textId: string }
  | { action: 'edit_text'; textId: string; text: string }
  | { action: 'move_prop'; propId: string; x: number; y?: number }
  | { action: 'remove_prop'; propId: string }
  | { action: 'move_actor'; actorId: string; x: number }
  | { action: 'set_emotion'; actorId: string; emotion: EmotionId }
  | { action: 'widen_shot' }
  | { action: 'change_background'; backgroundId: string }
  | { action: 'redraw_background' }
  | { action: 'set_time_of_day'; timeOfDay: 'day' | 'sunset' | 'night' }
  | { action: 'set_atmosphere'; atmosphere: AtmosphereEffect };

export interface VisualReviewIssue {
  id: string;
  type: VisualIssueType;
  severity: 'high' | 'medium' | 'low';
  detail: string;
  fix?: VisualFixAction;
  applied?: boolean;
  dismissed?: boolean;
}

export interface VisualReviewFrame {
  /** "F1", "F2"… (khung) hoặc "M1"… (dải chuyển động) */
  ref: string;
  /** frame: 1 khung; motion: dải khung liên tiếp (times) */
  kind?: 'frame' | 'motion';
  /** Các thời điểm trong cảnh của dải chuyển động */
  times?: number[];
  sceneId: string;
  /** Thời điểm trong cảnh (giây) */
  localT: number;
  label: string;
  /** Dấu vân tay phần hình của cảnh lúc soát — khác đi nghĩa là cảnh đã sửa, kết quả cũ */
  signature: string;
  /** 1..10 */
  score: number;
  comment: string;
  issues: VisualReviewIssue[];
}

export interface VisualReviewReport {
  reviewedAt: string;
  /** 1..10, trung bình các khung */
  overall: number;
  summary: string;
  frames: VisualReviewFrame[];
}

export interface SourceCitation {
  title: string;
  url?: string;
  snippet?: string;
}

export type CaptionStyle =
  | 'classic'
  | 'karaoke'
  | 'bounce'
  | 'highlight_box'
  | 'cinema_bar'
  | 'comic_bubble'
  | 'neon_glow'
  | 'typewriter';
export type CaptionPosition = 'bottom' | 'middle' | 'top';
export type CaptionSize = 'sm' | 'md' | 'lg';
export interface CaptionConfig {
  position?: CaptionPosition;
  size?: CaptionSize;
  /** Màu nhấn cho từ đang đọc / hộp sáng / hào quang (mặc định #facc15) */
  accentColor?: string;
}
export type DirectorIntensity = 'calm' | 'balanced' | 'energetic';

export type CharacterSide = 'ally' | 'enemy' | 'neutral';

/** presenter = người dẫn đứng kể; story = nhân vật trong truyện tự diễn, người dẫn lồng tiếng ngoài khung */
export type StagingMode = 'presenter' | 'story';

export interface DirectorSettings {
  enabled: boolean;
  intensity: DirectorIntensity;
  /** Cách dàn dựng (mặc định: kênh lịch sử = story, còn lại = presenter) */
  staging?: StagingMode;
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
  /** Nhân vật có mặt trên sân khấu ở câu này (id), người đầu tiên là người đang hành động */
  cast?: string[];
}

/** Nhân vật AI đề xuất thêm để diễn (dựng từ một nhân vật mẫu) */
export interface AiExtraCharacter {
  id: string;
  name: string;
  role: string;
  baseId: string;
  side?: CharacterSide;
  aliases?: string[];
}

export interface AiShotPlan {
  generatedAt: string;
  /** Nhân vật được nhắc trong truyện mà dự án chưa có — Đạo diễn tự thêm khi dựng */
  extraCharacters?: AiExtraCharacter[];
  scenes: Record<string, AiBeatHint[]>;
}

/** Kể kiểu POV nhập vai */
export interface PovSettings {
  /** Nhân vật người xem nhập vai (luôn có mặt, máy quay theo góc nhìn của họ) */
  characterId: string;
  /** Ngôi kể: 'second' = "Bạn là…", 'first' = "Ta là…" */
  person: 'second' | 'first';
  /** Mở bằng khoảnh khắc cao trào rồi tua lại */
  coldOpen?: boolean;
}

export interface MovieProject {
  id: string;
  title: string;
  niche: NicheId;
  aspectRatio: AspectRatio;
  artStyle: ArtStyle;
  bgm: BgmPreset;
  bgmVolume: number;
  /** Nhạc nền tải lên riêng (URL /media/bgm/...) */
  customBgmUrl?: string;
  customBgmName?: string;
  /** Tự thêm hiệu ứng âm thanh lướt khi chuyển cảnh */
  transitionSfx?: boolean;
  /** Thiết kế âm thanh theo cảm xúc (GĐ6) */
  soundDesign?: SoundDesignSettings;
  /** Kiểu hình: '2.5d' (mặc định: nhân vật xoay 3/4, quay đầu nhìn nhau, nền trôi chậm hơn nhân vật) | 'flat' */
  depthMode?: '2.5d' | 'flat';
  /** Kể kiểu POV nhập vai: người xem "là" một nhân vật */
  pov?: PovSettings;
  defaultTransition: TransitionType;
  language: 'vi' | 'en';
  narratorVoice: string;
  narratorRate: number;
  /** Phân giọng nhân vật: multilingual = khi nhiều nhân vật cùng giới, mượn thêm giọng đa ngôn ngữ (hơi lơ lớ) */
  voiceCast?: { multilingual?: boolean };
  showSubtitles: boolean;
  /** classic = cổ điển; karaoke; bounce; highlight_box; cinema_bar; comic_bubble; neon_glow; typewriter */
  captionStyle?: CaptionStyle;
  /** Tùy chỉnh vị trí, cỡ chữ và màu nhấn phụ đề */
  captionConfig?: CaptionConfig;
  director?: DirectorSettings;
  /** Bộ nhận diện kênh đã gắn vào phim (logo chìm + màn kết) */
  brand?: BrandKit;
  /** Caption riêng từng nền tảng do AI viết (xem shared/utils/platformCaptions.ts) */
  platformCaptions?: import('./utils/platformCaptions.js').PlatformCaptions;
  /** Kết quả kiểm chứng sự kiện gần nhất (shared/factcheck/factCheck.ts) */
  factCheck?: FactCheckReport;
  /** Kết quả AI soát hình gần nhất */
  visualReview?: VisualReviewReport;
  /** AI soát chuyển động (dải khung liên tiếp) */
  motionReview?: VisualReviewReport;
  /** Bối cảnh vector do AI tự phân tích kịch bản và vẽ riêng cho phim */
  customBackgrounds?: Record<string, CustomBackgroundSpec>;
  /** Sổ địa điểm: mỗi địa điểm trong truyện dùng một bối cảnh (gán tự động hoặc người dùng chọn) */
  locations?: LocationEntry[];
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
    | 'VOICE_STALE'
    | 'LOCATION_WEAK_MATCH'
    | 'LOCATION_INCONSISTENT'
    | 'VISUAL_ISSUE'
    | 'MOTION_ISSUE'
    | 'FOREIGN_CHARS';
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
  /** Logo kênh tải lên (PNG/JPG dạng data URL, resize nhỏ) */
  logoImageDataUrl?: string;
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
  /** Danh sách model Gemini xoay vòng khi model đang dùng hết hạn mức / quá tải (rỗng = dự phòng mặc định) */
  geminiModelPool?: string[];
  /** Model Gemini riêng cho việc vẽ nhân vật & bối cảnh (rỗng = dùng model chính) */
  geminiArtModel?: string;
  claudeApiKey: string;
  claudeModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  /** Giọng máy: edge = Edge TTS miễn phí (không chính thức); azure = Azure Speech; openai = OpenAI TTS; elevenlabs = ElevenLabs */
  ttsProvider?: 'edge' | 'azure' | 'openai' | 'elevenlabs';
  azureSpeechKey?: string;
  azureSpeechRegion?: string;
  openaiTtsVoice?: string;
  elevenlabsApiKey?: string;
  elevenlabsVoiceId?: string;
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

// ── Hệ thống tự động hóa khép kín (Closed-Loop Autopilot) ────────────

export type AutopilotStage =
  | 'idle'
  | 'learning'
  | 'ideating'
  | 'scripting'
  | 'visuals'
  | 'tts'
  | 'visual_review'
  | 'qa_gate'
  | 'exporting'
  | 'shorts'
  | 'packaging'
  | 'delivering'
  | 'done'
  | 'needs_review'
  | 'error'
  | 'cancelled';

export interface AutopilotConfig {
  /** Bật chạy tự động định kỳ theo lịch */
  enabled: boolean;
  /** Chu kỳ chạy (giờ), ví dụ 24 = mỗi ngày 1 tập */
  intervalHours: number;
  /** Số ý tưởng tối thiểu duy trì trong hàng đợi Lịch đăng */
  minQueueSize: number;
  /** Độ dài mỗi tập (giây) */
  durationSec: number;
  /** Tỉ lệ khung hình chính */
  aspectRatio: AspectRatio;
  /** Cường độ đạo diễn AI */
  intensity: DirectorIntensity;
  /** Bật AI tự thiết kế nhân vật & bối cảnh riêng cho từng tập */
  enableAiVisuals: boolean;
  /** Bật tự động sinh lồng tiếng TTS */
  enableTts: boolean;
  /** Tự động co giãn thời lượng cảnh theo giọng đọc TTS */
  autoFitTtsDuration: boolean;
  /** Xuất kèm bản 9:16 hoặc 16:9 đối ứng */
  dualFormat: boolean;
  /** Tự cắt trích đoạn Shorts 9:16 từ tập phim chính */
  enableAutoShorts: boolean;
  /** Số clip Shorts tối đa cắt mỗi tập */
  maxShortClips: number;
  /** Bật đóng gói Publish Kit (.zip) gồm MP4 + SRT + Thumbnail + Metadata */
  enablePublishKit: boolean;
  /** Tự động xóa file xuất cũ quá N ngày để tiết kiệm ổ cứng (0 = tắt) */
  cleanupOldExportsDays: number;
  /** Điểm tối thiểu của Cổng kiểm duyệt chất lượng (0-100) để tự gửi Webhook */
  minQualityScore: number;
  /** Có chặn gửi Webhook nếu QA còn lỗi nghiêm trọng (error) không */
  requireZeroQaErrors: boolean;
  /** Có chạy AI Fact-check kiểm chứng số liệu trước khi xuất bản không */
  enableFactCheck: boolean;
  /** AI xem các khung hình chính, tự sửa lỗi hình (đạo cụ sai, chữ che mặt…) trước khi xuất */
  enableVisualReview: boolean;
  /** Điểm hình tối thiểu (0-10) do AI soát hình chấm; thấp hơn thì giữ lại chờ duyệt (0 = không chặn) */
  minVisualScore: number;
  /** URL Webhook nhận gói xuất bản (hỗ trợ Discord Webhook hoặc n8n / Make / Zapier JSON) */
  webhookUrl?: string;
  /** Secret tùy chọn gửi kèm header X-Autopilot-Secret */
  webhookSecret?: string;
  /** Chỉ chạy tối đa 1 tập mỗi chu kỳ rồi đợi chu kỳ kế tiếp */
  maxVideosPerCycle: number;
}

export interface ChannelLearningBrief {
  generatedAt: string;
  totalEntries: number;
  totalViews: number;
  avgRetentionPercent: number;
  bestPlatform?: PlatformId;
  topTopics: Array<{ title: string; topic?: string; views: number; retentionPercent: number }>;
  weakTopics: Array<{ title: string; topic?: string; views: number; retentionPercent: number }>;
  existingTitles: string[];
  insights: string[];
  summaryPromptText: string;
}

export interface AutopilotStepLog {
  stage: AutopilotStage;
  message: string;
  at: string;
}

export interface AutopilotRunRecord {
  id: string;
  trigger: 'manual' | 'schedule';
  startedAt: string;
  finishedAt?: string;
  stage: AutopilotStage;
  status: 'running' | 'done' | 'needs_review' | 'error' | 'cancelled';
  topic: string;
  planItemId?: string;
  projectId?: string;
  projectTitle?: string;
  qualityScore?: number;
  qaErrorCount?: number;
  qaWarningCount?: number;
  varietyScore?: number;
  factCheckSummary?: string;
  /** Tóm tắt bước AI soát hình */
  visualReviewSummary?: string;
  /** Điểm hình 0-10 của AI soát hình */
  visualScore?: number;
  qualityReasons?: string[];
  mp4Url?: string;
  altMp4Url?: string;
  srtUrl?: string;
  shortMp4Urls?: string[];
  publishKitUrl?: string;
  webhookSent?: boolean;
  webhookStatusCode?: number;
  webhookError?: string;
  error?: string;
  logs: AutopilotStepLog[];
}
