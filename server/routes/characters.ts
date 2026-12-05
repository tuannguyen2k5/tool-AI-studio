import { Router } from 'express';
import type { CharacterDef } from '../../shared/types.js';
import { listCharacters, saveCharacters } from '../utils/storage.js';

export const charactersRouter = Router();

charactersRouter.get('/', async (_req, res) => {
  const characters = await listCharacters();
  res.json({ characters });
});

charactersRouter.post('/', async (req, res) => {
  const char = req.body as CharacterDef;
  if (!char?.id || !char?.name) {
    return res.status(400).json({ error: 'Thiếu id hoặc tên nhân vật.' });
  }
  const current = await listCharacters();
  const idx = current.findIndex((c) => c.id === char.id);
  if (idx >= 0) current[idx] = char;
  else current.unshift(char);
  await saveCharacters(current);
  res.json({ character: char, characters: current });
});

charactersRouter.delete('/:id', async (req, res) => {
  const current = await listCharacters();
  const next = current.filter((c) => c.id !== req.params.id);
  await saveCharacters(next);
  res.json({ characters: next });
});
