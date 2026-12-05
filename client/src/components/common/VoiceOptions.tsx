import React from 'react';
import { getVoice, groupVoices } from '@shared/audio/voices';

/** Các <option> giọng đọc, chia nhóm; giữ được giọng cũ không còn trong danh mục. */
export const VoiceOptions: React.FC<{ current?: string }> = ({ current }) => (
  <>
    {current && !getVoice(current) && <option value={current}>{current}</option>}
    {groupVoices().map((g) => (
      <optgroup key={g.group} label={g.group}>
        {g.voices.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </optgroup>
    ))}
  </>
);
