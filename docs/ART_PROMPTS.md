# ART_PROMPTS.md — иллюстрации для Nano Banana

> **Статус:** иллюстрации уже сгенерированы и интегрированы. 40 изображений из Drive обработаны в WebP с прозрачностью и лежат в `src/assets/art/`: обложки кейсов (`cases/starter`, `neon`, `legend`, `mythic`), обложки игр (`games/karma`, `duel`, `mines`, `upgrade`), 14 печатей черепов (`skulls/*`) и набор `props/*` (кольца, портал награды, гем, клевер, куб с пламенем, корона, кубки, призрак, плитка Dice of Karma). Промты ниже пригодятся для перегенерации или новых ассетов; готовый текст одним сообщением — в `ART_PROMPTS_ALL.txt`.

Промты под **Nano Banana / Nano Banana Pro** (Google Gemini Image). Генерируйте по одному изображению за раз, в формате из таблицы, затем сохраняйте файлы в `src/assets/art/...` — игра подхватит их автоматически (Vite `import.meta.glob`), без правок кода и без пересборки логики. Пока файла нет, на его месте показывается векторный фолбэк.

## Куда класть файлы

```
src/assets/art/
  cases/   starter.png  neon.png  legend.png  mythic.png      (3:2, 1200×800 или больше)
  games/   karma.png    duel.png  mines.png                  (3:2 или 16:9, 1200×800+)
  skulls/  pilgrim.png  six.png   pair.png   odd.png  gambler.png  straight.png
           low.png      full.png  four.png   even.png  hand.png     mirror.png
           karma.png    gate.png                            (1:1, 512×512 или 1024×1024)
```

Допустимы `.png`, `.webp`, `.jpg`. Для `skulls` имя `karma.png` не конфликтует с `games/karma.png` — это разные папки. После добавления файлов dev-сервер сам перерисует обложки (при необходимости обновите страницу).

## Общий стиль (добавляйте к каждому промту)

```text
Style: premium collectible game illustration for a dark mobile roguelike. Near-black charcoal background (#0D0F11), centered composition with generous empty padding around the subject, bold chunky 3D toy-like shapes with a glossy painted finish, hard clean silhouettes, low-key studio lighting, one acid-lime rim light (#D8FF3F) plus warm bone-white highlights, rich saturated colors only on the subject, crisp edges, high detail, no background gradient, no fog, no glow bloom, no text, no letters, no numbers, no logos, no watermarks, no frames, no UI elements.
```

**Негативный промт (если поле есть):**

```text
text, letters, numbers except dice pips, logo, watermark, signature, UI, buttons, frame, border, busy background, gradient background, neon fog, bloom, purple fog, extra limbs, deformed dice, blurry, low contrast, oversaturated rainbow, white background, light background.
```

---

## 1. Обложки кейсов (3:2)

Обложка занимает верхнюю часть плитки кейса: важно, чтобы главный объект был по центру и не обрезался по краям (вёрстка кадрирует `object-fit: cover`).

**`cases/starter.png` — кейс «Старт»**

```text
A small opened starter treasure chest made of warm wood and brushed steel, slightly worn, with a parchment map, two cream-colored dice with black pips, a lit birthday candle and a tiny colorful jester hat peeking out. The chest glows softly from inside with warm amber light; a thin acid-lime rim light touches the metal edge. Friendly, inviting, first-step adventure mood. [STYLE]
```

**`cases/neon.png` — кейс «Неон»**

```text
A sleek black-and-chrome chest with curved neon tubes in electric violet and cyan, a crystal ball with a tiny ghost inside sitting on top, a chrome eternal rose and a small pink teddy bear charm beside it. Cool electric light spills from the open lid, with a single acid-lime highlight on the chrome edge. Modern, pricey, nightlife mood. [STYLE]
```

**`cases/legend.png` — кейс «Легенда»**

```text
An ornate black-and-gold chest with a heavy crown-shaped lid and engraved filigree, a graceful black cat with huge bright green eyes sitting next to it, a ruby heart-shaped locket with gold details and a golden Spartan-style helmet resting by the chest. Regal, mysterious, slightly dangerous treasure mood, warm gold interior light and one acid-lime rim highlight. [STYLE]
```

**`cases/mythic.png` — кейс «Мифический»**

```text
A mythic obsidian chest wrapped in dark vines and cracked gold trim. On top sits a cheerful bright green frog king wearing a small golden crown and holding a pink heart gem; nearby are a dark cap with a silver paper-plane emblem and a glowing golden hourglass. A thin acid-lime arc of sparks circles the chest. Luxurious, eerie, legendary collectible mood. [STYLE]
```

---

## 2. Обложки игр (3:2 или 16:9)

**`games/karma.png` — Dice of Karma**

```text
A large bone-white stylized skull with a small glowing acid-lime diamond on its forehead resting on black velvet, three cream-colored dice with black pips tumbling around it, a thin acid-lime ring behind the skull. Occult but playful tabletop roguelike mood. [STYLE]
```

**`games/duel.png` — Дуэль**

```text
Two collectible gifts facing off on a dark stage: a glossy ruby heart-shaped locket with gold filigree on the left and a dark cap with a silver paper-plane emblem on the right, tilted toward each other. Between them a bold acid-lime circular badge with a black crossed-swords symbol. Symmetrical stand-off, tense but playful. [STYLE]
```

**`games/mines.png` — Мины**

```text
A cute black cat with huge glowing green eyes peeking over a dark 4x4 grid of rounded charcoal tiles. Three tiles are flipped open: two show bright green gems, one shows a small red bomb with a lit fuse. Playful tension, clean geometry, acid-lime rim light on the cat. [STYLE]
```

---

## 3. Печати черепов (1:1, 14 штук)

Печати показываются в квадратной плитке 32–46 px и в карточках выбора ~46 px, поэтому нужен **простой жирный силуэт**, читаемый в малом размере. Используйте этот шаблон:

```text
Game item emblem, square 1:1: a bold flat-3D stylized bone-white skull [MOTIF]. Minimal palette: bone white (#ECE7DA), deep charcoal tile background (#141517), one acid-lime accent (#D8FF3F) and one secondary enamel color if needed. Thick clean shapes, centered, strong silhouette readable at 32 pixels, slight glossy bevel, no text. [STYLE — без фразы про centered composition, если мешает]
```

| Файл | Череп | `[MOTIF]` (вставьте в шаблон) |
|---|---|---|
| `pilgrim.png` | Путник | `wearing a simple traveler's hood, with a small acid-lime compass star glowing on its forehead` |
| `six.png` | Шестёрка | `merged with a rounded die showing six acid-lime pips, one eye socket shaped like a die face` |
| `pair.png` | Близнецы | `two mirrored small skulls facing each other like twins, each with one acid-lime eye, joined at the back` |
| `odd.png` | Нечёт | `with spiky star-shaped sparks around it and three floating acid-lime dots in a triangle` |
| `gambler.png` | Игрок | `wearing a green poker visor and a cocky grin, a black poker chip with an acid-lime edge beside it` |
| `straight.png` | Змей | `with a sleek acid-lime snake winding through its eye sockets in an S-curve, snake tongue out` |
| `low.png` | Пустота | `hollow and mysterious, with a single glowing acid-lime "1" die pip between its eyes and a pale blue inner glow` |
| `full.png` | Очаг | `with a small warm golden hearth flame burning on top of its head like a crown` |
| `four.png` | Владыка | `wearing a sharp golden crown with four points, a four-pointed acid-lime gem set in the crown` |
| `even.png` | Чёт | `with symmetrical pairs of acid-lime dots floating around it like pips: two on each side` |
| `hand.png` | Лишняя рука | `with three tiny cream dice fanned out behind its head like a card hand, acid-lime pips` |
| `mirror.png` | Зеркало | `mirrored in a cracked glass shard behind it, acid-lime cracks running through its forehead` |
| `karma.png` | Кальма | `with small curved horns, surrounded by a stylized flat acid-lime and ember-red flame aura, fierce grin` |
| `gate.png` | Врата | `shaped like an arched stone doorway with a keyhole in its forehead and bright acid-lime light shining through the opening` |

---

## 4. Как получить стабильный результат в Nano Banana

1. Сначала сгенерируйте **одну** обложку кейса (например, `starter`) и добейтесь нужного стиля. Затем прикрепляйте её как style reference к остальным промтам — так серия будет выглядеть единой.
2. Указывайте соотношение сторон в интерфейсе: **3:2** для кейсов и игр, **1:1** для черепов. Не просите модель «нарисовать сетку 2×2» — генерируйте по одному объекту.
3. Для черепов просите «flat 3D emblem, bold silhouette, readable at 32 px» и проверяйте результат, уменьшив до 48×48: мелкие детали (кости, трещины) на таком размере пропадут.
4. Если фон получился светлым или с туманом — усильте негативный промт и добавьте `solid flat near-black #0D0F11 background, no gradient`.
5. Не просите текст, логотипы и надписи: все подписи и цены интерфейс ставит сам. Точные копии подарков Telegram в обложках — только если права на их использование подтверждены (см. `PRODUCT.md`).
6. Сохраняйте PNG без прозрачности для обложек (фон уже тёмный) и PNG с тёмным фоном `#141517` для черепов. После сохранения в `src/assets/art/...` обновите страницу: обложки заменят векторные фолбэки, а вёрстка останется прежней.
