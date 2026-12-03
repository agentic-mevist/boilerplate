#!/usr/bin/env python3
"""Build the winter quiz trainer: data/*.json + content/*.md -> site/.

- data/q_*.json      question sets from each research area -> site/questions.json
- data/songs.json    winter songs with YouTube ids          -> site/songs.json
- data/paintings.json winter paintings (images in site/img) -> site/paintings.json
- data/films.json    winter films and series                -> site/films.json
- content/cheat_*.md + research/chgk_winter_digest.md       -> site/cheat.html
- content/format.md                                          -> site/format.html
"""
import json, re, sys, html
from pathlib import Path
import markdown

ROOT = Path(__file__).resolve().parent.parent
DATA, CONTENT, SITE = ROOT / 'data', ROOT / 'content', ROOT / 'site'
TOURS = {'text', 'facts3', 'picture', 'music', 'mechanic', 'blitz'}
TOUR_FIX = {'music': 'text'}  # non-audio questions about music live in the text tour

# order of sets in the question bank and the cheat sheet
SETS = [('nature', 'Природа, наука, география, история'), ('culture', 'Праздники, традиции, еда, мультфильмы'),
        ('film', 'Кино и сериалы'), ('art', 'Картины и литература'), ('sport', 'Зимний спорт и Олимпиада-2026'),
        ('news', 'Итоги 2026 года'), ('music', 'Музыка'), ('chgk', 'Из базы ЧГК')]
# hand-written cheat files; after them come sections generated from the data (see auto_cheats)
CHEATS = [('cheat_top.md', 'Самое важное')]
DIGEST = ('../research/chgk_winter_digest.md', 'Вечнозелёные зимние факты из базы ЧГК')

problems = []


def load(p, default=None):
    try:
        return json.loads(Path(p).read_text(encoding='utf-8'))
    except FileNotFoundError:
        return default
    except json.JSONDecodeError as e:
        problems.append(f'{p}: bad JSON ({e})')
        return default


def norm_q(q, set_id):
    q = dict(q)
    q['set'] = set_id
    t = q.get('tour', 'text')
    t = TOUR_FIX.get(t, t)
    if t not in TOURS:
        problems.append(f"{q.get('id')}: unknown tour {t!r}")
        t = 'text'
    q['tour'] = t
    try:
        q['level'] = int(q.get('level') or 2)
    except (TypeError, ValueError):
        q['level'] = 2
    for k in ('q', 'a', 'accept', 'hint', 'fact', 'src', 'topic'):
        q[k] = (q.get(k) or '').strip() if isinstance(q.get(k), str) or q.get(k) is None else str(q.get(k))
    if not q['topic']:
        q['topic'] = 'разное'
    q['topic'] = q['topic'].lower()
    if q.get('img'):
        if not (SITE / 'img' / q['img']).exists():
            problems.append(f"{q['id']}: image {q['img']} missing")
            q['img'] = None
    if q['tour'] == 'picture' and not q.get('img'):
        problems.append(f"{q['id']}: picture question without image dropped")
        return None  # it refers to «этот рисунок», so it makes no sense as text
    if not q['q'] or not q['a']:
        problems.append(f"{q.get('id')}: empty question or answer")
        return None
    return {k: q.get(k) for k in ('id', 'set', 'tour', 'topic', 'level', 'q', 'a', 'accept', 'hint', 'fact', 'src', 'img', 'img_credit')}


def questions():
    out, seen = [], set()
    for set_id, _ in SETS:
        for q in load(DATA / f'q_{set_id}.json', []) or []:
            n = norm_q(q, set_id)
            if not n:
                continue
            if n['id'] in seen:
                problems.append(f"duplicate id {n['id']}")
                n['id'] = n['id'] + '-b'
            seen.add(n['id'])
            out.append(n)
    # manual fixes win
    fixes = load(DATA / 'q_fixes.json', {}) or {}
    drop = set(fixes.get('drop', []))
    out = [q for q in out if q['id'] not in drop]
    for q in out:
        q.update(fixes.get('patch', {}).get(q['id'], {}))
    return out


def slug(s):
    s = re.sub(r'<[^>]+>', '', s)
    s = re.sub(r'[^\w\s-]', '', s.lower(), flags=re.U).strip()
    return re.sub(r'[\s_]+', '-', s)[:60] or 'sec'


def md_html(text):
    return markdown.markdown(text, extensions=['tables', 'sane_lists'])


def md_file(fn):
    p = CONTENT / fn
    if not p.exists():
        return None
    text = p.read_text(encoding='utf-8')
    # each file becomes one big section; its own headings shift one level down
    text = re.sub(r'^# .*\n', '', text, count=1, flags=re.M)
    text = re.sub(r'^(#{2,5}) ', lambda m: '#' + m.group(1) + ' ', text, flags=re.M)
    return md_html(text)


E = html.escape


def auto_cheats(qs, songs, arts, films):
    """Sections built from the data: every answer with its fact, plus films, songs and paintings tables."""
    out = []
    for set_id, title in SETS:
        items = [q for q in qs if q['set'] == set_id]
        if not items:
            continue
        by_topic = {}
        for q in items:
            by_topic.setdefault(q['topic'], []).append(q)
        body = []
        for topic, lst in sorted(by_topic.items(), key=lambda kv: -len(kv[1])):
            lis = ''.join(f"<li><b>{E(q['a'])}</b>{' — ' + E(q['fact']) if q['fact'] else ''}</li>" for q in lst)
            body.append(f'<h4>{E(topic.capitalize())}</h4><ul>{lis}</ul>')
        out.append((f'{title}: ответы и факты', ''.join(body)))
    rows = ''.join(f"<tr><td><b>{E(f['title_ru'])}</b>{'<br><span class=muted>' + E(f['title_orig']) + '</span>' if f.get('title_orig') else ''}</td>"
                   f"<td>{f['year']}</td><td>{E(f.get('director') or '')}</td><td>{E(f.get('hook') or '')}"
                   f"{''.join('<br>«' + E(c) + '»' for c in f.get('quotes') or [])}</td></tr>" for f in films)
    out.append(('Фильмы и сериалы: кратко', f'<table><thead><tr><th>Фильм</th><th>Год</th><th>Режиссёр</th><th>О чём и цитаты</th></tr></thead><tbody>{rows}</tbody></table>'))
    rows = ''.join(f"<tr><td><b>{E(s['artist'])}</b></td><td>{E(s.get('title_ru') or s['title'])}{'<br><span class=muted>' + E(s['title']) + '</span>' if s.get('title_ru') and s['title_ru'] != s['title'] else ''}</td>"
                   f"<td>{s.get('year') or ''}</td><td>{E(s.get('film') or '')}</td></tr>" for s in sorted(songs, key=lambda s: (s.get('artist') or '').lower()))
    out.append(('Песни и музыка: кто исполняет', f'<table><thead><tr><th>Исполнитель / композитор</th><th>Песня</th><th>Год</th><th>Фильм</th></tr></thead><tbody>{rows}</tbody></table>'))
    rows = ''.join(f"<tr><td><b>{E(a['author_ru'])}</b></td><td>{E(a['title_ru'])}</td><td>{a['year']}</td><td>{E(a.get('museum') or '')}</td></tr>" for a in arts)
    out.append(('Картины: кто написал', f'<table><thead><tr><th>Художник</th><th>Картина</th><th>Год</th><th>Где</th></tr></thead><tbody>{rows}</tbody></table>'))
    return out


def cheat(qs, songs, arts, films):
    sections = [(title, md_file(fn)) for fn, title in CHEATS]
    sections += auto_cheats(qs, songs, arts, films)
    sections.append((DIGEST[1], md_file(DIGEST[0])))
    parts, toc = [], []
    for title, body in sections:
        if not body:
            continue
        sid = slug(title)
        toc.append(f'<a href="#{sid}">{E(title)}</a>')
        parts.append(f'<h2 id="{sid}">{E(title)}</h2>\n{body}')
    head = '<h1>Шпаргалка: зима обо всём</h1>\n<nav class="toc">' + ''.join(toc) + '</nav>\n'
    return head + '\n'.join(parts)


def main():
    qs = questions()
    (SITE / 'questions.json').write_text(json.dumps(qs, ensure_ascii=False), encoding='utf-8')

    songs = [s for s in (load(DATA / 'songs.json', []) or []) if s.get('yt')]
    over = load(DATA / 'songs_fixes.json', {}) or {}
    songs = [dict(s, **over.get(s['id'], {})) for s in songs if not over.get(s['id'], {}).get('drop')]
    (SITE / 'songs.json').write_text(json.dumps(songs, ensure_ascii=False), encoding='utf-8')

    arts = []
    for a in load(DATA / 'paintings.json', []) or []:
        if a.get('img') and (SITE / 'img' / a['img']).exists():
            arts.append(a)
        else:
            problems.append(f"painting {a.get('id')}: image missing")
    (SITE / 'paintings.json').write_text(json.dumps(arts, ensure_ascii=False), encoding='utf-8')

    films = load(DATA / 'films.json', []) or []
    (SITE / 'films.json').write_text(json.dumps(films, ensure_ascii=False), encoding='utf-8')

    (SITE / 'cheat.html').write_text(cheat(qs, songs, arts, films), encoding='utf-8')
    if (CONTENT / 'format.md').exists():
        (SITE / 'format.html').write_text(md_html((CONTENT / 'format.md').read_text(encoding='utf-8')), encoding='utf-8')

    from collections import Counter
    print(f'questions {len(qs)}:', dict(Counter(q["set"] for q in qs)), dict(Counter(q["tour"] for q in qs)))
    print(f'songs {len(songs)}, paintings {len(arts)}, films {len(films)}')
    if problems:
        print('PROBLEMS:', *problems, sep='\n  ')


if __name__ == '__main__':
    main()
