import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '../shared/demos/sampleProjects.js';
import {
  applyVisualDesignToProject,
  buildVisualDesignPrompt,
  parseVisualDesignReply,
} from '../shared/director/aiVisualDesigner.js';
import { BRAND_OUTRO_ID } from '../shared/brand/brandKit.js';
import { renderMovieFrame } from '../shared/engine/renderFrame.js';
import type { ArtStyle, ScenicMotif } from '../shared/types.js';

const ALL_MOTIFS: ScenicMotif[] = [
  'mountain_range',
  'cloud',
  'tree',
  'building',
  'pagoda',
  'lantern',
  'water',
  'archway',
  'window',
  'bookshelf',
  'spotlight',
  'grid_floor',
  'fire_torch',
  'ship',
];

describe('AI Visual Designer (tự vẽ nhân vật & bối cảnh từ kịch bản)', () => {
  it('buildVisualDesignPrompt đưa đủ lời thoại cảnh và danh sách 14 motif', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    const prompt = buildVisualDesignPrompt(proj, {
      scope: 'both',
      styleHint: 'Cổ trang sử Việt',
    });
    expect(prompt).toContain(proj.title);
    expect(prompt).toContain(proj.scenes[0].id);
    expect(prompt).toContain('Cổ trang sử Việt');
    for (const m of ALL_MOTIFS) {
      expect(prompt).toContain(m);
    }
  });

  it('parseVisualDesignReply đọc JSON lỏng, kẹp tọa độ an toàn và lọc enum hợp lệ', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    const raw = `Đây là bản vẽ:
    \`\`\`json
    {
      "characters": [
        {
          "id": "nv_su_viet",
          "replacesId": "${proj.characters[0].id}",
          "name": "Sử Gia Minh",
          "role": "Người kể chuyện",
          "gender": "male",
          "outfit": "ao_dai_the",
          "headwear": "khan_xep",
          "hairStyle": "bun_old",
          "skinColor": "not-a-color",
          "outfitColor": "#1e3a8a",
          "customLayers": [
            {"anchor": "back", "op": "polygon", "points": [[-0.2,-0.6],[0.2,-0.6],[0.3,0],[-0.3,0]], "fill": "#b91c1c"},
            {"anchor": "body", "op": "circle", "x": 0, "y": -0.45, "r": 0.05, "fill": "#facc15"},
            {"anchor": "head", "op": "arc", "x": 0, "y": -0.82, "r": 0.14, "startDeg": 180, "endDeg": 360, "stroke": "#fbbf24"}
          ],
        }
      ],
      "backgrounds": [
        {
          "id": "ai_bg_test",
          "name": "Kinh Thành Cổ",
          "skyTop": "#0f172a",
          "skyBottom": "#38bdf8",
          "horizonY": 9.9,
          "groundTop": "#334155",
          "groundBottom": "#0f172a",
          "celestial": {"kind": "moon", "x": 0.8, "y": 0.2, "radius": 0.06},
          "layers": [
            {"op": "motif", "motif": "pagoda", "x": 0.3, "y": 0.68, "w": 0.25, "h": 0.3, "color": "#7f1d1d", "accent": "#f59e0b"},
            {"op": "rect", "x": 0.5, "y": 0.7, "w": 0.2, "h": 0.1, "fill": "#1e293b"},
          ]
        }
      ],
      "sceneAssignments": [
        {"sceneId": "${proj.scenes[0].id}", "backgroundId": "ai_bg_test", "timeOfDay": "night", "atmosphere": "sparkles"}
      ]
    }
    \`\`\``;

    const design = parseVisualDesignReply(raw, proj);
    expect(design.characters).toHaveLength(1);
    expect(design.characters[0].skinColor).toBe(proj.characters[0].skinColor);
    expect(design.characters[0].customLayers).toHaveLength(3);
    expect(design.backgrounds).toHaveLength(1);
    expect(design.backgrounds[0].horizonY).toBeLessThanOrEqual(0.88);
    expect(design.backgrounds[0].layers).toHaveLength(2);
  });

  it('applyVisualDesignToProject gán bối cảnh AI và bỏ qua màn kết brand_outro', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    proj.scenes.push({
      ...proj.scenes[0],
      id: BRAND_OUTRO_ID,
      title: 'Màn kết',
    });

    const design = parseVisualDesignReply(
      JSON.stringify({
        characters: [
          {
            id: proj.characters[0].id,
            name: 'Nhân Vật AI',
            role: 'Chủ xị',
            gender: 'female',
            outfit: 'ao_dai_the',
            headwear: 'khan_vanh',
            customLayers: [{ anchor: 'body', op: 'circle', x: 0, y: -0.45, r: 0.04, fill: '#facc15' }],
          },
        ],
        backgrounds: [
          {
            id: 'ai_bg_custom',
            name: 'Cảnh AI Riêng',
            skyTop: '#1e1b4b',
            skyBottom: '#818cf8',
            horizonY: 0.66,
            groundTop: '#312e81',
            groundBottom: '#0f172a',
            layers: [{ op: 'motif', motif: 'lantern', x: 0.5, y: 0.3, w: 0.08, h: 0.12, anim: 'sway' }],
          },
        ],
        sceneAssignments: [
          { sceneId: proj.scenes[0].id, backgroundId: 'ai_bg_custom', timeOfDay: 'sunset', atmosphere: 'bokeh' },
        ],
      }),
      proj
    );

    const { project: updated, summary } = applyVisualDesignToProject(proj, design, { scope: 'both' });
    expect(summary.charactersCount).toBe(1);
    expect(summary.backgroundsCount).toBe(1);
    expect(updated.customBackgrounds?.ai_bg_custom?.name).toBe('Cảnh AI Riêng');
    expect(updated.scenes[0].backgroundId).toBe('ai_bg_custom');
    expect(updated.scenes[0].timeOfDay).toBe('sunset');
    const outro = updated.scenes.find((s) => s.id === BRAND_OUTRO_ID)!;
    expect(outro.backgroundId).not.toBe('ai_bg_custom');
  });

  it('renderMovieFrame vẽ sạch tất cả 14 motif, primitive ops và customLayers trên 16:9 & 9:16 với 4 artStyle', () => {
    const proj = JSON.parse(JSON.stringify(DEMO_PROJECTS[0]));
    proj.characters[0].customLayers = [
      { anchor: 'back', op: 'polygon', points: [[-0.22, -0.58], [0.22, -0.58], [0.3, -0.05], [-0.3, -0.05]], fill: '#dc2626' },
      { anchor: 'body', op: 'rect', x: -0.05, y: -0.46, w: 0.1, h: 0.08, fill: '#facc15' },
      { anchor: 'head', op: 'circle', x: 0, y: -0.96, r: 0.05, fill: '#38bdf8' },
    ];
    proj.customBackgrounds = {
      ai_all_motifs: {
        id: 'ai_all_motifs',
        name: 'Tổng hợp 14 motif',
        skyTop: '#0f172a',
        skyMid: '#1e3a5f',
        skyBottom: '#38bdf8',
        horizonY: 0.65,
        groundTop: '#334155',
        groundBottom: '#0f172a',
        lighting: 'dramatic',
        celestial: { kind: 'planet', x: 0.82, y: 0.2, radius: 0.07, color: '#fbbf24' },
        layers: [
          ...ALL_MOTIFS.map((m, i) => ({
            op: 'motif' as const,
            motif: m,
            x: 0.1 + (i % 7) * 0.13,
            y: i < 7 ? 0.55 : 0.72,
            w: 0.14,
            h: 0.18,
            color: '#475569',
            accent: '#f59e0b',
            anim: 'sway' as const,
          })),
          { op: 'text', x: 0.5, y: 0.15, text: 'CỐ ĐÔ', size: 32, bg: '#1e293b', fill: '#fde047' },
        ],
      },
    };
    proj.scenes[0].backgroundId = 'ai_all_motifs';

    const styles: ArtStyle[] = ['handdrawn', 'flat', 'paper', 'comic'];
    for (const aspectRatio of ['16:9', '9:16'] as const) {
      const w = aspectRatio === '16:9' ? 640 : 360;
      const h = aspectRatio === '16:9' ? 360 : 640;
      const cvs = createCanvas(w, h);
      const ctx = cvs.getContext('2d');
      for (const artStyle of styles) {
        proj.aspectRatio = aspectRatio;
        proj.artStyle = artStyle;
        expect(() =>
          renderMovieFrame(ctx as any, proj, 0.8, { width: w, height: h, interactive: false })
        ).not.toThrow();
      }
    }
  });
});
