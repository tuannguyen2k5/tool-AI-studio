import { describe, expect, it } from 'vitest';
import { planCaptionChunks } from '../shared/engine/captions';

const pages = (text: string, max = 6) => {
  const w = text.split(/\s+/);
  const st = planCaptionChunks(w, max);
  return st.map((s, k) => w.slice(s, st[k + 1] ?? w.length).join(' '));
};

describe('chia trang phụ đề chữ chạy', () => {
  it('phủ đủ mọi từ, theo thứ tự, không trang nào quá max+1', () => {
    const text = 'Chính vì thế, thái tử Thoát Hoản đã tự tay viết thư dụ ông sang làm vương đất Bắc, hứa hẹn vinh hoa phú quý ngập tràn để đổi lấy một câu đầu hàng.';
    const p = pages(text);
    expect(p.join(' ')).toBe(text);
    for (const x of p) expect(x.split(' ').length).toBeLessThanOrEqual(7);
    expect(planCaptionChunks([], 6)).toEqual([]);
  });

  it('không cắt giữa tên riêng, giữa số và đơn vị; ưu tiên ngắt sau dấu câu', () => {
    const p = pages('tướng Trần Bình Trọng đã không may sa cơ lọt vào vòng vây. Vào tháng 2 năm 1285, ông tròn 26 tuổi');
    const joined = p.map((x) => `[${x}]`).join('');
    expect(joined).toContain('Trần Bình Trọng');
    expect(joined).not.toMatch(/Trần\]|Bình\]/);
    expect(joined).not.toMatch(/năm\]\[1285/);
    expect(joined).not.toMatch(/26\]\[tuổi/);
    expect(p.some((x) => x.endsWith('vây.'))).toBe(true);
  });

  it('từ nối không treo cuối trang', () => {
    const p = pages('quân giặc đã tìm mọi cách dụ dỗ ông sang làm vương của đất Bắc và ban cho ông những bổng lộc');
    for (const x of p.slice(0, -1)) expect(x).not.toMatch(/ (của|và|những|cho)$/);
  });
});
