import type { TransitionType } from '../types.js';

export interface TransitionMeta {
  id: TransitionType;
  name: string;
  shortIcon: string;
  category: 'Cơ bản' | 'Trượt & Quét' | 'Hoạt hình' | 'Năng động';
  description: string;
}

export const TRANSITION_CATALOG: TransitionMeta[] = [
  {
    id: 'fade',
    name: 'Hòa mờ (Crossfade)',
    shortIcon: '◐',
    category: 'Cơ bản',
    description: 'Cảnh cũ mờ dần hòa mượt sang cảnh mới',
  },
  {
    id: 'cut',
    name: 'Cắt thẳng (Cut)',
    shortIcon: '❘',
    category: 'Cơ bản',
    description: 'Chuyển cảnh tức thì không hiệu ứng',
  },
  {
    id: 'fade-black',
    name: 'Tối dần qua đen',
    shortIcon: '●',
    category: 'Cơ bản',
    description: 'Chìm sang nền đen rồi mở sáng cảnh mới (hợp chuyển chương)',
  },
  {
    id: 'flash-white',
    name: 'Chớp sáng (Flash)',
    shortIcon: '⚡',
    category: 'Năng động',
    description: 'Lóe sáng trắng nhanh — hợp điểm nhấn cao trào TikTok/Shorts',
  },
  {
    id: 'slide-left',
    name: 'Đẩy sang trái',
    shortIcon: '◧',
    category: 'Trượt & Quét',
    description: 'Cảnh mới trượt từ phải sang đẩy cảnh cũ đi',
  },
  {
    id: 'slide-right',
    name: 'Đẩy sang phải',
    shortIcon: '◨',
    category: 'Trượt & Quét',
    description: 'Cảnh mới trượt từ trái sang đẩy cảnh cũ đi',
  },
  {
    id: 'slide-up',
    name: 'Trượt từ dưới lên',
    shortIcon: '⬒',
    category: 'Trượt & Quét',
    description: 'Lật cảnh theo chiều dọc — rất hợp video 9:16',
  },
  {
    id: 'wipe-left',
    name: 'Quét màn (Wipe)',
    shortIcon: '◫',
    category: 'Trượt & Quét',
    description: 'Lớp màn quét mượt từ trái qua phải hé lộ cảnh mới',
  },
  {
    id: 'iris-in',
    name: 'Vòng tròn Hoạt hình (Iris)',
    shortIcon: '◎',
    category: 'Hoạt hình',
    description: 'Vòng tròn mở rộng từ tâm — phong cách hoạt hình kinh điển',
  },
  {
    id: 'curtain',
    name: 'Mở màn sân khấu',
    shortIcon: '⫼',
    category: 'Hoạt hình',
    description: 'Tách đôi khung hình từ giữa sang hai bên',
  },
  {
    id: 'zoom',
    name: 'Phóng vào (Zoom In)',
    shortIcon: '⊕',
    category: 'Năng động',
    description: 'Phóng cận vào cảnh mới đầy kịch tính',
  },
  {
    id: 'zoom-out',
    name: 'Thu ra (Zoom Out)',
    shortIcon: '⊖',
    category: 'Năng động',
    description: 'Thu nhỏ cảnh cũ lùi lại để lộ toàn cảnh mới',
  },
  {
    id: 'spin-zoom',
    name: 'Xoay phóng (Spin)',
    shortIcon: '↻',
    category: 'Năng động',
    description: 'Xoay nhẹ kết hợp phóng to cực bắt mắt cho Shorts/TikTok',
  },
  {
    id: 'glitch',
    name: 'Nhiễu số (Glitch)',
    shortIcon: '≋',
    category: 'Năng động',
    description: 'Cắt lát rung kỹ thuật số — hợp chủ đề Công nghệ, Tài chính, Bí ẩn',
  },
  {
    id: 'rewind',
    name: 'Tua lại (Rewind)',
    shortIcon: '⏪',
    category: 'Năng động',
    description: 'Băng hình chạy ngược có sọc nhiễu — mở đầu bằng cao trào rồi quay về quá khứ (kiểu POV nhập vai)',
  },
];

export const AUTO_MIX_TRANSITIONS: TransitionType[] = [
  'fade',
  'wipe-left',
  'slide-left',
  'iris-in',
  'zoom',
  'curtain',
  'slide-up',
  'flash-white',
];

export function getTransitionMeta(id?: TransitionType): TransitionMeta {
  return TRANSITION_CATALOG.find((t) => t.id === id) ?? TRANSITION_CATALOG[0];
}
