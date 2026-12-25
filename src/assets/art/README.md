# Иллюстрации для обложек

Сюда уже загружены обработанные иллюстрации из Nano Banana (WebP с прозрачностью):

- `cases/` — `starter.webp`, `neon.webp`, `legend.webp`, `mythic.webp` (3:2);
- `games/` — `karma.webp`, `duel.webp`, `mines.webp`, `upgrade.webp` (2.25:1);
- `skulls/` — 14 печатей 1:1 (`pilgrim`, `six`, `pair`, `odd`, `gambler`, `straight`, `low`, `full`, `four`, `even`, `hand`, `mirror`, `karma`, `gate`);
- `props/` — `ring-lime`, `ring-fire`, `reward-portal`, `gem`, `clover`, `flame-die`, `crown`, `trophy-gold`, `trophy-silver`, `ghost`, `karma-tile`.

Игра подхватывает файлы автоматически через `import.meta.glob` (`src/components/ArtImage.tsx`). Поддерживаются `.png`, `.webp`, `.jpg`. Если файла нет, показывается векторный фолбэк. Промты для перегенерации — в корневом `ART_PROMPTS.md` и `ART_PROMPTS_ALL.txt`.
