# Зимняя классика — подготовка к Мозгобойне (Бали, декабрь 2026)

Закрытый сайт-тренажёр команды к игре «Мозгобойня Бали — Зимняя Классика»: классика обо всём с зимними вопросами в каждом туре.
Сайт на Cloudflare Pages, закрыт паролем (секрет `SITE_PASSWORD`, проверка в `functions/_middleware.js`) и от индексации (`noindex`, `robots.txt`).

Вкладки:

- **Вопросы** — банк зимних вопросов в форматах MozgoQuiz (текст, три факта, механика, картинки, блиц), фильтры по туру, теме, сложности; отметки «знал / не знал» хранятся в браузере.
- **Игра 7×7** — собирает полную тренировочную игру: разминка, три факта, музыка, механика, картинки, текст, блиц со ставками; подсчёт очков.
- **Музыка** — зимние и новогодние песни, классика и саундтреки вслепую (YouTube, звук без картинки).
- **Картины** — зимняя живопись для тура с картинками (Wikimedia Commons).
- **Кино** — зимние и новогодние фильмы и сериалы с квизовыми фактами, цитатами и трейлерами.
- **Шпаргалка** — все разделы с «Самым важным» и поиском.
- **Формат** — устройство игры, механики 4-го тура, ставки, роли, план подготовки.

## Структура

```
data/q_*.json       вопросы по областям (nature, culture, film, art, sport, news, music, chgk)
data/songs.json     песни с YouTube id
data/paintings.json картины (файлы в site/img)
data/films.json     фильмы и сериалы
data/q_fixes.json   ручные правки и удаления вопросов (необязательно)
content/*.md        шпаргалки и формат
research/           бриф, образцы вопросов MozgoQuiz, дайджест базы ЧГК
scripts/q_written.py, q_written_more.py   вопросы по природе, спорту, итогам года, кино, картинам, музыке → data/q_*.json
scripts/songs_catalog.py     песни → data/songs.json (YouTube id проверены через oEmbed)
scripts/films_catalog.py     фильмы → data/films.json (трейлеры и сцены)
scripts/paintings_catalog.py картины → data/paintings.json (только те, чьи файлы есть в site/img)
scripts/build.py    data + content → site/*.json, site/cheat.html, site/format.html
site/               статический сайт
functions/          парольная защита (Pages Functions)
```

## Сборка и деплой

```bash
pip install markdown
cd scripts && python3 q_written.py && cd ..
python3 scripts/paintings_catalog.py
python3 scripts/build.py
npx wrangler pages deploy site --project-name zima-study --branch main   # из корня проекта, чтобы подхватилась папка functions/
```

Неофициальный учебный проект, не связан с «Мозгобойней» / MozgoQuiz.
