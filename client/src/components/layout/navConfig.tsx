import React from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarDays,
  Clapperboard,
  Layers,
  FileText,
  Home,
  Rocket,
  Sparkles,
  Users,
} from 'lucide-react';
import type { MainTab } from '../../store/useStudioStore';

export interface NavItem {
  id: MainTab;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Tổng quan',
    items: [
      {
        id: 'home',
        label: 'Trang chủ',
        description: 'Dự án, lịch sản xuất và các bước tiếp theo',
        icon: <Home className="w-[18px] h-[18px]" />,
      },
    ],
  },
  {
    title: 'Sản xuất video',
    items: [
      {
        id: 'create',
        label: 'Tạo video mới',
        description: 'Chọn chủ đề, AI viết kịch bản có nguồn',
        icon: <Sparkles className="w-[18px] h-[18px]" />,
      },
      {
        id: 'script',
        label: 'Kịch bản & Chấm điểm',
        description: 'Sửa lời thoại, tạo giọng đọc, chấm điểm 4 nền tảng',
        icon: <FileText className="w-[18px] h-[18px]" />,
      },
      {
        id: 'studio',
        label: 'Studio dựng phim',
        description: 'Sân khấu, timeline, nhân vật, đạo cụ',
        icon: <Clapperboard className="w-[18px] h-[18px]" />,
      },
      {
        id: 'characters',
        label: 'Xưởng nhân vật',
        description: 'Dựng nhân vật & MC cố định cho kênh',
        icon: <Users className="w-[18px] h-[18px]" />,
      },
      {
        id: 'batch',
        label: 'Sản xuất hàng loạt',
        description: 'Xếp nhiều chủ đề, máy tự viết – dựng – đọc – xuất MP4 lần lượt',
        icon: <Layers className="w-[18px] h-[18px]" />,
      },
      {
        id: 'autopilot',
        label: 'Tự động hóa khép kín',
        description: 'Tự học số liệu, sinh ý tưởng, sản xuất, kiểm duyệt & đẩy Webhook',
        icon: <Bot className="w-[18px] h-[18px]" />,
      },
    ],
  },
  {
    title: 'Phát triển kênh',
    items: [
      {
        id: 'onboarding',
        label: 'Khởi đầu kênh',
        description: 'Trả lời vài câu hỏi để nhận kế hoạch xây kênh riêng',
        icon: <Rocket className="w-[18px] h-[18px]" />,
      },
      {
        id: 'playbook',
        label: 'Cẩm nang & Lịch đăng',
        description: 'Lộ trình 30 ngày, công thức Hook, lịch sản xuất',
        icon: <BookOpen className="w-[18px] h-[18px]" />,
      },
      {
        id: 'calendar',
        label: 'Lịch tháng',
        description: 'Kéo thả ý tưởng vào ngày đăng, nhìn cả tháng một lần',
        icon: <CalendarDays className="w-[18px] h-[18px]" />,
      },
      {
        id: 'analytics',
        label: 'Số liệu sau đăng',
        description: 'Ghi lượt xem, tỷ lệ xem hết, so sánh nền tảng & rút kinh nghiệm',
        icon: <BarChart3 className="w-[18px] h-[18px]" />,
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function getNavItem(id: MainTab): NavItem {
  return NAV_ITEMS.find((i) => i.id === id) ?? NAV_ITEMS[0];
}

/** Các trang làm việc trực tiếp trên dự án đang mở. */
export const PROJECT_TABS: MainTab[] = ['script', 'studio'];
