import React from 'react';
import { Drama, Lightbulb, Trash2, Users } from 'lucide-react';
import { findNarratorId, resolveStagingMode } from '@shared/director/storyCast';
import { useShallow } from 'zustand/react/shallow';
import { useStudioStore } from '../../store/useStudioStore';
import type { AnimationId, CrowdGroup, EmotionId, HeldItemId, SceneLight, SceneLightKind } from '@shared/types';
import { CHARACTER_PRESETS } from '@shared/engine/characters';
import { LIGHT_KIND_LABELS } from '@shared/engine/lighting';
import { HELD_ITEMS, HELD_ITEM_LABELS, LIGHT_KINDS } from '@shared/utils/stagingSchema';

const CROWD_ACTIONS: { id: AnimationId; label: string; emotions: EmotionId[]; rope?: boolean }[] = [
  { id: 'idle', label: 'Đứng chờ', emotions: ['neutral', 'thinking'] },
  { id: 'pull', label: 'Kéo dây (pháo, thuyền…)', emotions: ['determined', 'determined', 'angry'], rope: true },
  { id: 'push', label: 'Đẩy', emotions: ['determined', 'worried'] },
  { id: 'walk', label: 'Hành quân / đi', emotions: ['determined', 'neutral'] },
  { id: 'celebrate', label: 'Reo hò ăn mừng', emotions: ['happy', 'surprised'] },
  { id: 'raise', label: 'Giơ cao (đuốc, kiếm)', emotions: ['determined', 'angry'] },
  { id: 'hold', label: 'Cầm đồ vật', emotions: ['neutral', 'happy'] },
  { id: 'shock', label: 'Hoảng sợ', emotions: ['worried', 'surprised', 'sad'] },
  { id: 'clap', label: 'Vỗ tay', emotions: ['happy'] },
];

const inputCls = 'w-full bg-[#0b0e14] border border-slate-700 rounded px-1.5 py-1 text-[11px]';

/** Quần chúng & ánh sáng của cảnh đang chọn (mục dir_ là do Đạo diễn tự thêm) */
export const SceneDressingPanel: React.FC = () => {
  const { project, idx, mutateProject } = useStudioStore(
    useShallow((s) => ({ project: s.project, idx: s.selectedSceneIndex, mutateProject: s.mutateProject }))
  );
  const scene = project.scenes[idx];
  if (!scene) return null;
  const crowd = scene.crowd ?? [];
  const lights = scene.lights ?? [];
  const chars = [
    ...project.characters.map((c) => ({ id: c.id, name: c.name })),
    ...CHARACTER_PRESETS.filter((p) => !project.characters.some((c) => c.id === p.id)).map((c) => ({ id: c.id, name: c.name })),
  ];

  const editCrowd = (id: string, fn: (g: CrowdGroup) => void, history = true) =>
    mutateProject((d) => {
      const g = d.scenes[idx]?.crowd?.find((x) => x.id === id);
      if (g) fn(g);
    }, history);
  const editLight = (id: string, fn: (l: SceneLight) => void, history = true) =>
    mutateProject((d) => {
      const l = d.scenes[idx]?.lights?.find((x) => x.id === id);
      if (l) fn(l);
    }, history);

  const narratorId = findNarratorId(project);
  const storyMode = resolveStagingMode(project) === 'story';
  const castable = project.characters.filter((c) => c.id !== narratorId);
  const cast = scene.cast ?? [];
  const toggleCast = (id: string) =>
    mutateProject((d) => {
      const sc = d.scenes[idx];
      const cur = sc.cast ?? [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-3);
      if (next.length) sc.cast = next;
      else delete sc.cast;
    });

  return (
    <div className="space-y-2 rounded-lg border border-slate-800 p-2">
      {storyMode && castable.length > 0 && (
        <div className="space-y-1">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
            <Drama className="w-3.5 h-3.5" /> Nhân vật diễn
          </span>
          <div className="flex flex-wrap gap-1">
            {castable.map((c) => (
              <button
                key={c.id}
                onClick={() => toggleCast(c.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                  cast.includes(c.id) ? 'border-violet-400 bg-violet-500/20 text-violet-100' : 'border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 leading-snug">
            Luôn có mặt cả cảnh (tối đa 3). Ngoài ra Đạo diễn tự đưa lên người được nhắc trong lời kể. Dựng lại bằng Đạo diễn để áp dụng.
          </p>
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
          <Users className="w-3.5 h-3.5" /> Quần chúng
        </span>
        <button
          className="text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
          onClick={() =>
            mutateProject((d) => {
              const sc = d.scenes[idx];
              const soldier = d.characters.find((c) => /linh|binh/.test(c.id))?.id ?? (d.niche === 'history' ? 'linh_co' : 'nhan_vien_vp');
              (sc.crowd ??= []).push({
                id: `crowd_${Date.now().toString(36)}`,
                characterId: soldier,
                count: 5,
                x0: 0.45,
                x1: 0.92,
                y: 0.8,
                scale: 0.72,
                animation: 'idle',
                facing: 'mixed',
              });
            })
          }
        >
          + Thêm nhóm
        </button>
      </div>
      {crowd.length === 0 && <p className="text-[10px] text-slate-500">Chưa có. Đạo diễn tự thêm khi lời kể nói về đoàn quân, dân làng…</p>}
      {crowd.map((g) => (
        <div key={g.id} className="space-y-1 rounded border border-slate-800 p-1.5">
          <div className="flex items-center gap-1">
            <select value={g.characterId} onChange={(e) => editCrowd(g.id, (x) => (x.characterId = e.target.value))} className={inputCls}>
              {chars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              title="Xóa nhóm"
              className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
              onClick={() => mutateProject((d) => (d.scenes[idx].crowd = d.scenes[idx].crowd?.filter((x) => x.id !== g.id)))}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {g.id.startsWith('dir_') && <p className="text-[10px] text-sky-400">Do Đạo diễn thêm — sửa thì Đạo diễn sẽ giữ bản của bạn.</p>}
          <div className="grid grid-cols-2 gap-1">
            <select
              value={g.animation ?? 'idle'}
              onChange={(e) =>
                editCrowd(g.id, (x) => {
                  const act = CROWD_ACTIONS.find((a) => a.id === e.target.value)!;
                  x.animation = act.id;
                  x.emotions = act.emotions;
                  if (act.rope) {
                    x.ropeToX ??= x.x0 > 0.5 ? 1.04 : -0.04;
                    delete x.facing;
                  } else delete x.ropeToX;
                })
              }
              className={inputCls}
            >
              {CROWD_ACTIONS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            <select
              value={g.holding ?? ''}
              onChange={(e) =>
                editCrowd(g.id, (x) => {
                  if (e.target.value) x.holding = e.target.value as HeldItemId;
                  else delete x.holding;
                })
              }
              className={inputCls}
            >
              <option value="">Tay không</option>
              {HELD_ITEMS.filter((h) => h !== 'rope').map((h) => (
                <option key={h} value={h}>
                  {HELD_ITEM_LABELS[h]}
                </option>
              ))}
            </select>
          </div>
          <label className="block text-[10px] text-slate-400">
            Số người: {g.count}
            <input type="range" min={2} max={14} value={g.count} onChange={(e) => editCrowd(g.id, (x) => (x.count = Number(e.target.value)), false)} className="w-full accent-amber-400" />
          </label>
          <label className="block text-[10px] text-slate-400">
            Đứng từ {Math.round(g.x0 * 100)}% đến {Math.round(g.x1 * 100)}% khung
            <div className="flex gap-1">
              <input type="range" min={0} max={1} step={0.01} value={g.x0} onChange={(e) => editCrowd(g.id, (x) => (x.x0 = Math.min(Number(e.target.value), x.x1 - 0.05)), false)} className="w-full accent-amber-400" />
              <input type="range" min={0} max={1} step={0.01} value={g.x1} onChange={(e) => editCrowd(g.id, (x) => (x.x1 = Math.max(Number(e.target.value), x.x0 + 0.05)), false)} className="w-full accent-amber-400" />
            </div>
          </label>
          <div className="grid grid-cols-2 gap-1">
            <label className="block text-[10px] text-slate-400">
              Xa – gần
              <input type="range" min={0.6} max={0.98} step={0.01} value={g.y} onChange={(e) => editCrowd(g.id, (x) => (x.y = Number(e.target.value)), false)} className="w-full accent-amber-400" />
            </label>
            <label className="block text-[10px] text-slate-400">
              Hàng: {g.rows ?? 1}
              <input type="range" min={1} max={3} value={g.rows ?? 1} onChange={(e) => editCrowd(g.id, (x) => (x.rows = Number(e.target.value)), false)} className="w-full accent-amber-400" />
            </label>
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between pt-1">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
          <Lightbulb className="w-3.5 h-3.5" /> Ánh sáng
        </span>
        <button
          className="text-[10px] text-amber-300 hover:text-amber-200 cursor-pointer"
          onClick={() =>
            mutateProject((d) => {
              (d.scenes[idx].lights ??= []).push({ id: `light_${Date.now().toString(36)}`, kind: 'lamp', x: 0.25, y: 0.84 });
            })
          }
        >
          + Thêm nguồn sáng
        </button>
      </div>
      {lights.length === 0 && <p className="text-[10px] text-slate-500">Chưa có. Thêm đèn dầu / nến / đống lửa để có quầng sáng ấm và góc tối.</p>}
      {lights.map((l) => (
        <div key={l.id} className="space-y-1 rounded border border-slate-800 p-1.5">
          <div className="flex items-center gap-1">
            <select value={l.kind} onChange={(e) => editLight(l.id, (x) => (x.kind = e.target.value as SceneLightKind))} className={inputCls}>
              {LIGHT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LIGHT_KIND_LABELS[k]}
                </option>
              ))}
            </select>
            <button
              title="Xóa nguồn sáng"
              className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
              onClick={() => mutateProject((d) => (d.scenes[idx].lights = d.scenes[idx].lights?.filter((x) => x.id !== l.id)))}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <label className="block text-[10px] text-slate-400">
              Ngang
              <input type="range" min={0} max={1} step={0.01} value={l.x} onChange={(e) => editLight(l.id, (x) => (x.x = Number(e.target.value)), false)} className="w-full accent-amber-400" />
            </label>
            <label className="block text-[10px] text-slate-400">
              Dọc
              <input type="range" min={0} max={1} step={0.01} value={l.y} onChange={(e) => editLight(l.id, (x) => (x.y = Number(e.target.value)), false)} className="w-full accent-amber-400" />
            </label>
          </div>
        </div>
      ))}
      {lights.length > 0 && (
        <label className="block text-[10px] text-slate-400">
          Độ tối phần còn lại: {Math.round((scene.darkness ?? (scene.timeOfDay === 'night' ? 0.72 : 0.42)) * 100)}%
          <input
            type="range"
            min={0}
            max={0.9}
            step={0.02}
            value={scene.darkness ?? (scene.timeOfDay === 'night' ? 0.72 : 0.42)}
            onChange={(e) => mutateProject((d) => (d.scenes[idx].darkness = Number(e.target.value)), false)}
            className="w-full accent-amber-400"
          />
        </label>
      )}
    </div>
  );
};
