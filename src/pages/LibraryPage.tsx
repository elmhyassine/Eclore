import { ArrowLeft, Clock, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ARTICLES, CATEGORIES, DID_YOU_KNOW, type Article } from '../content/articles';
import { hasIBD } from '../domain/types';
import { useDerived } from '../state/context';
import { Empty, PageHead } from '../ui/components';

export function LibraryPage() {
  const d = useDerived();
  const [q, setQ] = useState('');
  const ibd = hasIBD(d.profile);
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const visible = ARTICLES.filter((a) => (!a.tags?.includes('ibd') || ibd) && (!q || norm(a.title + a.summary + a.body).includes(norm(q))));
  const cats = Object.keys(CATEGORIES) as Article['category'][];
  return (
    <div className="stack-lg">
      <PageHead eyebrow="Bibliothèque" title="Comprendre" />
      <label className="row card flat" style={{ padding: '6px 14px' }}>
        <Search size={18} className="faint" />
        <input className="input" style={{ border: 0, boxShadow: 'none', background: 'transparent' }} placeholder="Rechercher un sujet" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
      </label>
      {cats.map((c) => {
        const items = visible.filter((a) => a.category === c);
        if (!items.length) return null;
        return (
          <section key={c} className="stack">
            <h2>{CATEGORIES[c]}</h2>
            {items.map((a) => (
              <Link key={a.slug} to={`/comprendre/${a.slug}`} className="card card-link">
                <div className="stack" style={{ gap: 4 }}>
                  <h3>{a.title}</h3>
                  <p className="small muted">{a.summary}</p>
                  <span className="tiny faint">
                    <Clock size={11} style={{ verticalAlign: '-1px' }} /> {a.readMinutes} min · {a.sources.length} source{a.sources.length > 1 ? 's' : ''}
                  </span>
                </div>
              </Link>
            ))}
          </section>
        );
      })}
      {!visible.length && <Empty title="Aucun article trouvé" />}
      <section className="stack">
        <h2>Le savais-tu ?</h2>
        {DID_YOU_KNOW.map((x) => (
          <div key={x.text} className="card tint-gold small">
            {x.text}{' '}
            <a href={x.source.url} target="_blank" rel="noreferrer" className="tiny">
              Source
            </a>
          </div>
        ))}
      </section>
      <p className="tiny faint">Contenus rédigés à partir des sources citées, à titre d’information générale. Ils ne remplacent pas une consultation.</p>
    </div>
  );
}

export function renderBody(body: string): ReactNode[] {
  const blocks = body.split(/\n\s*\n/);
  const out: ReactNode[] = [];
  blocks.forEach((b, i) => {
    const lines = b.split('\n');
    let para: string[] = [];
    let list: string[] = [];
    const flush = (k: string) => {
      if (para.length) out.push(<p key={k + 'p'}>{para.join(' ')}</p>);
      if (list.length) out.push(<ul key={k + 'u'}>{list.map((l) => <li key={l}>{l}</li>)}</ul>);
      para = [];
      list = [];
    };
    lines.forEach((l, j) => {
      if (l.startsWith('## ')) {
        flush(`${i}-${j}`);
        out.push(<h2 key={`${i}-${j}h`}>{l.slice(3)}</h2>);
      } else if (l.startsWith('- ')) {
        if (para.length) flush(`${i}-${j}a`);
        list.push(l.slice(2));
      } else para.push(l);
    });
    flush(`${i}-end`);
  });
  return out;
}

export function ArticlePage() {
  const { slug } = useParams();
  const a = ARTICLES.find((x) => x.slug === slug);
  if (!a) return <Empty title="Article introuvable" />;
  return (
    <article className="stack-lg">
      <Link to="/comprendre" className="btn ghost small" style={{ alignSelf: 'flex-start' }}>
        <ArrowLeft size={14} /> Comprendre
      </Link>
      <header className="stack">
        <span className="badge rose" style={{ alignSelf: 'flex-start' }}>
          {CATEGORIES[a.category]}
        </span>
        <h1>{a.title}</h1>
        <p className="muted">{a.summary}</p>
      </header>
      <div className="card article">{renderBody(a.body)}</div>
      <div className="card sources stack">
        <strong>Sources</strong>
        <ul className="bullets">
          {a.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
