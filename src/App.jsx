import { useEffect, useMemo, useState } from 'react'
import data from './data/lumi.json'

const BASE = import.meta.env.BASE_URL
const asset = (p) => `${BASE}assets/${p}`
const LUMI = data.lumi
const ELEMENTS = data.elements
const CHART = data.type_chart

/* Display labels for elements, matching the game */
const DISPLAY = {
  Neutral: 'Normal',
  Lighting: 'Electric',
  Fly: 'Flying',
  Bright: 'Light',
  Fight: 'Brawler',
  King: 'Royal',
  God: 'Divine',
}
const displayEl = (n) => DISPLAY[n] || n
const elFile = (n) => n.toLowerCase()
/* Rarity quality "Color" is displayed as "Rainbow" */
const qlabel = (q) => (q === 'Color' ? 'Rainbow' : q)

const MISSING_SKILL_ICONS = new Set([
  'Bright_1002901',
  'Dark_1002501',
  'Fairy_1002602',
  'Fairy_1003001',
  'Fight_1002801',
  'Ice_1002701',
  'Netral_1002301',
  'Neutral_1002401',
])

const byId = new Map(LUMI.map((l) => [l.id, l]))
const byName = new Map(LUMI.map((l) => [l.name_en, l]))
/* Level + cost of an evolution live on the source Lumi's evolves_to entry */
const EVOLVE_INTO = new Map()
LUMI.forEach((l) => {
  ;(l.evolution?.evolves_to || []).forEach((e) => {
    if (e.to_lumi_id && byId.get(e.to_lumi_id)) {
      EVOLVE_INTO.set(`${l.id}:${e.to_lumi_id}`, { level: e.evo_level, cost: e.cost || [] })
    }
  })
})
const CAPY = byId.get(100101)

/* Editorial masthead portraits: Capy large, plus four more Lumi */
const MASTHEAD_IDS = [100101, 106501, 101701, 108501, 100801]
const MASTHEAD_ACCENTS = ['sage', 'peach', 'lavender', 'mint', 'butter']

function Masthead({ onOpen }) {
  const portraits = MASTHEAD_IDS.map((id) => byId.get(id)).filter(Boolean)
  const [hero, ...rest] = portraits
  return (
    <section className="masthead" aria-label="LumiDex masthead">
      <div className="masthead-title">
        <p className="masthead-kicker">A picture encyclopedia for Lumi Master</p>
        <h1 className="masthead-wordmark">LumiDex</h1>
        <p className="masthead-sub">
          Every Lumi, their skills, evolutions, teams and where to find them —
          built from the game&apos;s own data and art.
        </p>
      </div>
      <div className="masthead-portraits" aria-label="Featured portraits">
        {hero && (
          <button
            type="button"
            className="masthead-hero"
            onClick={() => onOpen(hero.id)}
            aria-label={`Open ${hero.name_en}`}
          >
            <img src={asset(`avatar/${hero.id}.webp`)} alt={`${hero.name_en} portrait`} />
            <span>{hero.name_en}</span>
          </button>
        )}
        {rest.map((l, i) => (
          <button
            key={l.id}
            type="button"
            className={`masthead-mini accent-${MASTHEAD_ACCENTS[(i + 1) % MASTHEAD_ACCENTS.length]}`}
            onClick={() => onOpen(l.id)}
            aria-label={`Open ${l.name_en}`}
          >
            <img src={asset(`avatar/${l.id}.webp`)} alt={`${l.name_en} portrait`} loading="lazy" />
            <span>{l.name_en}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

const ACQ_LABELS = {
  spin: 'Spin / Gacha',
  pokedex: 'Pokedex Completion',
  wild: 'Wild Catch',
  evolution: 'Evolution',
  season_limited: 'Season-Limited',
  unknown: 'Unknown',
}
const ACQ_ORDER = ['spin', 'pokedex', 'wild', 'evolution', 'season_limited', 'unknown']

function ElIcon({ name }) {
  return (
    <span className="el-icon" aria-hidden="true">
      <img className="el-bg" src={asset(`element_bg/${elFile(name)}.webp`)} alt="" loading="lazy" />
      <img className="el-fg" src={asset(`element/${elFile(name)}.webp`)} alt="" loading="lazy" />
    </span>
  )
}

function TypePill({ name }) {
  return (
    <span className="type-pill">
      <ElIcon name={name} />
      {displayEl(name)}
    </span>
  )
}

function SkillIcon({ icon, name }) {
  const [err, setErr] = useState(false)
  if (!icon || MISSING_SKILL_ICONS.has(icon) || err) {
    return (
      <span className="skill-icon-fallback" aria-hidden="true">
        {(name || 'S').charAt(0)}
      </span>
    )
  }
  return (
    <img
      src={asset(`skill_icon/${icon}.webp`)}
      alt=""
      loading="lazy"
      onError={() => setErr(true)}
    />
  )
}

function skillRows(l) {
  const rows = []
  const push = (group, s) => {
    if (!s) return
    rows.push({ group, ...s })
  }
  push('Normal Attack', l.normal_attack)
  push('Active Skill', l.active_skill)
  ;(l.skill_pool1 || []).forEach((s) => push('Skill Pool 1', s))
  ;(l.skill_pool2 || []).forEach((s) => push('Skill Pool 2', s))
  ;(l.skill_pool3 || []).forEach((s) => push('Skill Pool 3', s))
  push('Battle Passive', l.battle_passive)
  push('Home Passive', l.home_passive)
  return rows.filter(
    (r) => r.name_en || r.des_en || (r.power && r.power.length && r.power[0])
  )
}

function powerText(s) {
  if (!s.power || !s.power.length || !s.power[0]) return '—'
  return String(s.power[0])
}
function costText(s) {
  if (!s.cost || !s.cost.length) return '—'
  const parts = s.cost.filter((c) => c)
  return parts.length ? parts.join(' + ') : '—'
}

function LumiCard({ lumi, onOpen }) {
  return (
    <button type="button" className="lumi-card" onClick={() => onOpen(lumi.id)}>
      <img className="avatar" src={asset(`avatar/${lumi.id}.webp`)} alt={`${lumi.name_en} portrait`} loading="lazy" />
      <h3>{lumi.name_en}</h3>
      <div className="type-row">
        {lumi.types.map((t) => (
          <TypePill key={t} name={t} />
        ))}
      </div>
      <div className="rarity-chips">
        {(lumi.rarity?.qualities || []).map((q) => (
          <span key={q.quality_id} className={`qchip q-${qlabel(q.quality)}`}>
            {qlabel(q.quality)}
          </span>
        ))}
      </div>
      <div className="bst">BST {lumi.bst_max}</div>
    </button>
  )
}

function TeamCard({ team, onOpen }) {
  return (
    <div className="team-card">
      <b>Official recommended team</b>
      <div className="team-members">
        {team.members.map((m) => {
          const ml = byId.get(m.id)
          return ml ? (
            <button key={m.id} type="button" className="mini-lumi" onClick={() => onOpen(m.id)}>
              <img src={asset(`avatar/${m.id}.webp`)} alt="" loading="lazy" />
              {m.name_en} · {m.skill_name_en}
            </button>
          ) : (
            <span key={m.id} className="mini-lumi">
              {m.name_en} · {m.skill_name_en}
            </span>
          )
        })}
      </div>
      {team.trainer && (
        <div className="trainer-line">
          <img
            src={asset(`trainer_skill/TrainerSkill_${String(team.trainer.id).padStart(2, '0')}.webp`)}
            alt={`${team.trainer.name_en} icon`}
            loading="lazy"
          />
          <span><b>Trainer Skill: {team.trainer.name_en}</b> — {team.trainer.des_en}</span>
        </div>
      )}
    </div>
  )
}

const TEAM_LUMI = [...LUMI]
  .filter((l) => (l.teams || []).length > 0)
  .sort((a, b) => a.name_en.localeCompare(b.name_en))

function TeamsSection({ onOpen }) {
  const [selId, setSelId] = useState(TEAM_LUMI[0]?.id)
  const sel = TEAM_LUMI.find((l) => l.id === selId) || TEAM_LUMI[0]
  return (
    <section id="teams" aria-label="Teams">
      <h2>Teams</h2>
      <p>
        Official recommended teams from the game — {data.meta?.official_teams_total || 591} teams
        for {TEAM_LUMI.length} Lumi. Pick a Lumi to see its official teams.
      </p>
      <div className="teams-picker">
        <label htmlFor="team-lumi">Lumi</label>
        <select
          id="team-lumi"
          value={sel?.id}
          onChange={(e) => setSelId(Number(e.target.value))}
          aria-label="Pick a Lumi to see its official teams"
        >
          {TEAM_LUMI.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name_en} ({(l.teams || []).length} team{(l.teams || []).length === 1 ? '' : 's'})
            </option>
          ))}
        </select>
        <span className="teams-count">
          {sel ? `${sel.teams.length} team${sel.teams.length === 1 ? '' : 's'} for ${sel.name_en}` : ''}
        </span>
      </div>
      {sel && (
        <div className="teams-showcase">
          <button type="button" className="mini-lumi" onClick={() => onOpen(sel.id)}>
            <img src={asset(`avatar/${sel.id}.webp`)} alt="" loading="lazy" />
            {sel.name_en}
          </button>
          {sel.teams.map((team) => (
            <TeamCard key={team.team_id} team={team} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  )
}

function TrainersSection() {
  return (
    <section id="trainers" aria-label="Trainers">
      <h2>Trainers</h2>
      <p>The 5 Trainer Skills from the game.</p>
      <div className="trainers-grid">
        {(data.trainer_skills || []).map((t) => (
          <div key={t.id} className="trainer-card">
            <img
              src={asset(`trainer_skill/TrainerSkill_${String(t.id).padStart(2, '0')}.webp`)}
              alt={`${t.name_en} icon`}
              loading="lazy"
            />
            <h3>{t.name_en}</h3>
            <p>{t.des_en}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function TypeChart() {
  const names = ELEMENTS.map((e) => e.name)
  return (
    <section id="type-chart" aria-label="Type chart">
      <h2>Type Chart</h2>
      <p>
        How each attacking element fares against each defending element. There
        is no immunity in this chart.
      </p>
      <div className="chart-wrap">
        <table className="chart">
          <thead>
            <tr>
              <th>Attack ↓ / Defend →</th>
              {names.map((n) => (
                <th key={n}>
                  <span className="chart-el">
                    <ElIcon name={n} />
                    {displayEl(n)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {names.map((atk) => (
              <tr key={atk}>
                <th>
                  <span className="chart-el">
                    <ElIcon name={atk} />
                    {displayEl(atk)}
                  </span>
                </th>
                {names.map((def) => {
                  const v = CHART[atk][def]
                  const cls = v === 1.6 ? 'se' : v === 0.625 ? 'res' : 'norm'
                  return (
                    <td key={def} className={cls} title={`${displayEl(atk)} vs ${displayEl(def)}: ${v}×`}>
                      {v === 1 ? '–' : v}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="chart-legend">
        <span><span className="legend-swatch" style={{ background: '#cfe8c6' }} />1.6× Super-effective</span>
        <span><span className="legend-swatch" style={{ background: '#fffdf7', border: '1px solid #e3d9c3' }} />1.0× Normal</span>
        <span><span className="legend-swatch" style={{ background: '#f3d3c8' }} />0.625× Resisted</span>
      </div>
    </section>
  )
}

function DetailView({ lumi, onOpen, onBack }) {
  const rows = skillRows(lumi)
  const r = lumi.rarity || {}
  const bands = (data.meta?.quality_bands || []).map((b) => ({
    ...b,
    label: qlabel(b.quality),
    range: b.score_min < 0 ? 'special, no score band' : `${b.score_min}–${b.score_max}`,
  }))

  const acqGroups = useMemo(() => {
    const groups = {}
    ;(lumi.acquisition_v3 || []).forEach((e) => {
      if (!groups[e.source]) groups[e.source] = []
      groups[e.source].push(e.detail_en)
    })
    return ACQ_ORDER.filter((s) => groups[s]).map((s) => ({ source: s, lines: groups[s] }))
  }, [lumi])

  const evoTargets = []
  ;(lumi.evolution?.evolves_to || []).forEach((e) => {
    if (e.to_lumi_id && byId.get(e.to_lumi_id)) {
      evoTargets.push({ kind: 'to', entry: e, target: byId.get(e.to_lumi_id) })
    } else if (e.gender_evo && Object.keys(e.gender_evo).length) {
      Object.values(e.gender_evo).forEach((name) => {
        const t = byName.get(name)
        if (t) evoTargets.push({ kind: 'gender', entry: e, target: t })
      })
    }
  })
  const evoFrom = (lumi.evolution?.evolves_from || [])
    .map((id) => byId.get(id))
    .filter(Boolean)
  const costTextFor = (e) =>
    (e.cost || []).map((c) => `${c.count}× ${c.name_en}`).join(', ')

  const officialTeams = lumi.teams || []
  const computed = (lumi.cover_partners || [])
    .map((id) => byId.get(id))
    .filter(Boolean)

  return (
    <div className="page">
      <button type="button" className="back-btn" onClick={onBack}>
        ← Back to LumiDex
      </button>
      <div className="detail-hero">
        <figure className="detail-art">
          <img className="ca" src={asset(`ca/${lumi.id}.webp`)} alt={`${lumi.name_en} full-body art`} />
          <img className="avatar" src={asset(`avatar/${lumi.id}.webp`)} alt={`${lumi.name_en} portrait`} />
        </figure>
        <div className="detail-info">
          <h1>{lumi.name_en}</h1>
          <p className="meta-line">
            <b>Pokedex #{lumi.pokedex_id}</b>
            {lumi.model ? ` · ${lumi.model}` : ''}
            {lumi.genius ? ` · ${lumi.genius === 1 || lumi.genius === 'Battle' ? 'Battle' : lumi.genius}` : ''}
          </p>
          <div className="type-row" style={{ justifyContent: 'flex-start' }}>
            {lumi.types.map((t) => (
              <TypePill key={t} name={t} />
            ))}
          </div>
          {lumi.story_en && <p className="story">{lumi.story_en}</p>}
          <p className="meta-line">
            <b>Rarity:</b>{' '}
            {(r.qualities || []).map((q) => (
              <span key={q.quality_id} className={`qchip q-${qlabel(q.quality)}`}>
                {qlabel(q.quality)}
              </span>
            ))}
          </p>
          <p className="meta-line">
            <b>Score range:</b> {r.score_min}–{r.score_max}
            {r.tag ? (
              <>
                {' · '}<b>Tag:</b> {r.tag}
              </>
            ) : null}
            {r.limited_edition ? (
              <>
                {' '}<span className="badge-limited">Limited Edition</span>
              </>
            ) : null}
          </p>
          <p className="meta-line" style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Quality bands —{' '}
            {bands.map((b) => `${b.label} ${b.range}`).join(' · ')}
          </p>
          {(lumi.weak_vs?.length || lumi.resist_vs?.length) ? (
            <p className="meta-line">
              {lumi.weak_vs?.length ? (
                <>
                  <b>Weak vs:</b> {lumi.weak_vs.map(displayEl).join(', ')}
                </>
              ) : null}
              {lumi.resist_vs?.length ? (
                <>
                  {' · '}<b>Resists:</b> {lumi.resist_vs.map(displayEl).join(', ')}
                </>
              ) : null}
            </p>
          ) : null}
          <div className="stat-boxes">
            <div className="stat-box"><b>{lumi.hp?.join('–') || '—'}</b><span>HP</span></div>
            <div className="stat-box"><b>{lumi.atk?.join('–') || '—'}</b><span>Attack</span></div>
            <div className="stat-box"><b>{lumi.def?.join('–') || '—'}</b><span>Defense</span></div>
            <div className="stat-box"><b>{lumi.bst_max}</b><span>Max BST</span></div>
          </div>
        </div>
      </div>

      <div className="detail-sections">
        <section aria-label="Skills">
          <h2>Skills</h2>
          <div className="tablewrap">
            <table className="skills">
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Description</th>
                  <th>Power</th>
                  <th>Cost</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={`${s.id}-${i}`}>
                    <td>
                      <div className="skill-cell">
                        <SkillIcon icon={s.icon} name={s.name_en} />
                        <span>
                          <span className="skill-name">{s.name_en || s.group}</span>
                          <br />
                          <span className="skill-group">{s.group}</span>
                        </span>
                      </div>
                    </td>
                    <td>{s.des_en || '—'}</td>
                    <td className="num">{powerText(s)}</td>
                    <td className="num">{costText(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-label="Evolution">
          <h2>Evolution</h2>
          {evoFrom.length === 0 && evoTargets.length === 0 ? (
            <p>This Lumi does not evolve.</p>
          ) : (
            <>
              {evoFrom.map((f) => {
                const info = EVOLVE_INTO.get(`${f.id}:${lumi.id}`)
                return (
                  <p key={f.id} className="evo-row">
                    Evolves from{' '}
                    <button type="button" onClick={() => onOpen(f.id)}>
                      <img src={asset(`avatar/${f.id}.webp`)} alt="" loading="lazy" />
                      {f.name_en}
                    </button>
                    {info?.level ? ` at Lv ${info.level}` : ''}
                    {info?.cost?.length
                      ? ` · Cost: ${info.cost.map((c) => `${c.count}× ${c.name_en}`).join(', ')}`
                      : ''}
                  </p>
                )
              })}
              {evoTargets.map(({ kind, entry, target }) => (
                <p key={`${kind}-${target.id}`} className="evo-row">
                  {kind === 'gender' ? 'Gender evolution to ' : 'Evolves to '}
                  <button type="button" onClick={() => onOpen(target.id)}>
                    <img src={asset(`avatar/${target.id}.webp`)} alt="" loading="lazy" />
                    {target.name_en}
                  </button>
                  {entry.evo_level ? ` at Lv ${entry.evo_level}` : ''}
                  {costTextFor(entry) ? ` · Cost: ${costTextFor(entry)}` : ''}
                </p>
              ))}
            </>
          )}
        </section>

        <section aria-label="How to Obtain">
          <h2>How to Obtain</h2>
          {acqGroups.length === 0 ? (
            <p>No acquisition recorded in the extracted 2.0.0 data</p>
          ) : (
            acqGroups.map((g) => (
              <div key={g.source} className="acq-group">
                <span className="acq-label">{ACQ_LABELS[g.source]}</span>
                {g.lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            ))
          )}
        </section>

        <section aria-label="Teams">
          <h2>Teams</h2>
          {officialTeams.length > 0 ? (
            officialTeams.map((team) => (
              <TeamCard key={team.team_id} team={team} onOpen={onOpen} />
            ))
          ) : (
            <>
              <p className="computed-note">
                No official recommended team for this Lumi. These are computed
                partner suggestions based on type coverage, not official teams.
              </p>
              <div className="team-members">
                {computed.map((p) => (
                  <button key={p.id} type="button" className="mini-lumi" onClick={() => onOpen(p.id)}>
                    <img src={asset(`avatar/${p.id}.webp`)} alt="" loading="lazy" />
                    {p.name_en}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function parseHash() {
  const m = window.location.hash.match(/#\/lumi\/(\d+)/)
  return m ? Number(m[1]) : null
}

export default function App() {
  const [dusk, setDusk] = useState(false)
  const [detailId, setDetailId] = useState(parseHash)
  const [search, setSearch] = useState('')
  const [elementFilter, setElementFilter] = useState('All')
  const [rarityFilter, setRarityFilter] = useState('All')
  const [sort, setSort] = useState('name')
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    const onHash = () => setDetailId(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openDetail = (id) => {
    window.location.hash = `#/lumi/${id}`
    setDetailId(id)
    window.scrollTo(0, 0)
  }
  const goList = () => {
    window.location.hash = ''
    setDetailId(null)
  }

  const featured = useMemo(
    () => [...LUMI].sort((a, b) => b.bst_max - a.bst_max).slice(0, 8),
    []
  )
  const wildCount = useMemo(
    () =>
      LUMI.filter((l) => (l.acquisition_v3 || []).some((e) => e.source === 'wild'))
        .length,
    []
  )
  const rarityCounts = useMemo(() => {
    const counts = {}
    LUMI.forEach((l) =>
      (l.rarity?.qualities || []).forEach((q) => {
        counts[q.quality] = (counts[q.quality] || 0) + 1
      })
    )
    return counts
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = LUMI.filter((l) => {
      if (q && !l.name_en.toLowerCase().includes(q)) return false
      if (elementFilter !== 'All' && !l.types.includes(elementFilter)) return false
      if (
        rarityFilter !== 'All' &&
        !(l.rarity?.qualities || []).some((x) => x.quality === rarityFilter)
      )
        return false
      return true
    })
    if (sort === 'name') list = [...list].sort((a, b) => a.name_en.localeCompare(b.name_en))
    if (sort === 'bst') list = [...list].sort((a, b) => b.bst_max - a.bst_max)
    if (sort === 'pokedex') list = [...list].sort((a, b) => a.pokedex_id - b.pokedex_id)
    return list
  }, [search, elementFilter, rarityFilter, sort])

  const pickElement = (name) => {
    setElementFilter(name)
    setFiltersOpen(false)
    document.getElementById('lumidex')?.scrollIntoView({ behavior: 'smooth' })
  }

  const detailLumi = detailId ? byId.get(detailId) : null

  return (
    <div className={dusk ? 'app dusk' : 'app'}>
      <header className="topnav">
        <button type="button" className="logo" onClick={goList} aria-label="LumiDex home">
          <img src={CAPY ? asset(`avatar/${CAPY.id}.webp`) : ''} alt="" />
          <span>LumiDex</span>
        </button>
        <nav className="nav-links" aria-label="Sections">
          <a href="#lumidex">LumiDex</a>
          <a href="#type-chart">Type Chart</a>
          <a href="#teams">Teams</a>
          <a href="#trainers">Trainers</a>
        </nav>
        <button
          type="button"
          className="theme-toggle"
          onClick={() => setDusk((d) => !d)}
          aria-label={dusk ? 'Switch to light theme' : 'Switch to Dusk theme'}
        >
          {dusk ? '☀ Light' : '☾ Dusk'}
        </button>
      </header>

      {detailLumi ? (
        <DetailView lumi={detailLumi} onOpen={openDetail} onBack={goList} />
      ) : (
        <main className="page">
          <Masthead onOpen={openDetail} />
          <section className="welcome" aria-label="Welcome">
            <div className="welcome-text">
              <h1>Welcome to the World of Lumia!</h1>
              <p>LumiDex is a picture encyclopedia for Lumi Master.</p>
              <div className="search-row">
                <input
                  type="search"
                  placeholder="Search a Lumi…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      document.getElementById('lumidex')?.scrollIntoView({ behavior: 'smooth' })
                    }
                  }}
                  aria-label="Search Lumi"
                />
                <button
                  type="button"
                  className="btn"
                  onClick={() => document.getElementById('lumidex')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Search
                </button>
              </div>
              <div className="stats-row">
                <div className="stat"><b>{LUMI.length}</b><span>Lumi</span></div>
                <div className="stat"><b>{ELEMENTS.length}</b><span>Elements</span></div>
                <div className="stat"><b>{data.meta?.official_teams_total || 591}</b><span>Official Teams</span></div>
                <div className="stat"><b>{wildCount}</b><span>Wild Catch</span></div>
              </div>
              <p className="strip-label">Browse by element</p>
              <div className="element-strip" aria-label="Browse by element">
                {ELEMENTS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={`el-chip${elementFilter === e.name ? ' active' : ''}`}
                    onClick={() => pickElement(elementFilter === e.name ? 'All' : e.name)}
                    title={`Filter by ${displayEl(e.name)}`}
                  >
                    <ElIcon name={e.name} />
                    {displayEl(e.name)}
                  </button>
                ))}
              </div>
            </div>
            {CAPY && (
              <figure className="welcome-hero">
                <button type="button" onClick={() => openDetail(CAPY.id)} aria-label="Open Capy">
                  <img src={asset(`avatar/${CAPY.id}.webp`)} alt="Capy portrait" />
                </button>
                <figcaption>Meet Capy — tap to open</figcaption>
              </figure>
            )}
          </section>

          <section id="featured" aria-label="Featured Lumi">
            <h2>Featured Lumi</h2>
            <p>The 8 highest-BST Lumi in the extracted 2.0.0 data.</p>
            <div className="featured-grid">
              {featured.map((l) => (
                <LumiCard key={l.id} lumi={l} onOpen={openDetail} />
              ))}
            </div>
          </section>

          <section id="lumidex" aria-label="LumiDex">
            <h2>LumiDex</h2>
            <button
              type="button"
              className="btn filters-toggle"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
            >
              {filtersOpen ? 'Hide Filters' : 'Filters & Search'}
            </button>
            <div className="dex-layout">
              <aside className={`sidebar${filtersOpen ? ' open' : ''}`} aria-label="Filters">
                <h3>Search</h3>
                <input
                  type="search"
                  placeholder="Search a Lumi…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search Lumi"
                />
                <h3>Type</h3>
                <div className="pill-wrap type-grid">
                  <button
                    type="button"
                    className={`pill${elementFilter === 'All' ? ' active' : ''}`}
                    onClick={() => pickElement('All')}
                  >
                    All
                  </button>
                  {ELEMENTS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`pill${elementFilter === e.name ? ' active' : ''}`}
                      onClick={() => pickElement(e.name)}
                    >
                      <ElIcon name={e.name} />
                      {displayEl(e.name)}
                    </button>
                  ))}
                </div>
                <h3>Rarity</h3>
                <div className="pill-wrap">
                  <button
                    type="button"
                    className={`pill${rarityFilter === 'All' ? ' active' : ''}`}
                    onClick={() => { setRarityFilter('All'); setFiltersOpen(false) }}
                  >
                    All
                  </button>
                  {(data.meta?.quality_bands || []).map((b) => (
                    <button
                      key={b.quality_id}
                      type="button"
                      className={`pill${rarityFilter === b.quality ? ' active' : ''}`}
                      onClick={() => { setRarityFilter(b.quality); setFiltersOpen(false) }}
                    >
                      {qlabel(b.quality)} ({rarityCounts[b.quality] || 0})
                    </button>
                  ))}
                </div>
                <h3>Sort</h3>
                <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort Lumi">
                  <option value="name">Name (A–Z)</option>
                  <option value="bst">Highest BST</option>
                  <option value="pokedex">Pokedex #</option>
                </select>
              </aside>
              <div className="dex-main">
                <p className="result-line">
                  {filtered.length} Lumi
                  {elementFilter !== 'All' ? ` · ${displayEl(elementFilter)}` : ''}
                  {rarityFilter !== 'All' ? ` · ${qlabel(rarityFilter)}` : ''}
                  {search ? ` · matching “${search}”` : ''}
                </p>
                {filtered.length === 0 ? (
                  <p className="empty">No Lumi match these filters.</p>
                ) : (
                  <div className="lumi-grid">
                    {filtered.map((l) => (
                      <LumiCard key={l.id} lumi={l} onOpen={openDetail} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <TypeChart />
          <TeamsSection onOpen={openDetail} />
          <TrainersSection />
        </main>
      )}

      <footer>Built from data mined from the Lumi Master app.</footer>
    </div>
  )
}
