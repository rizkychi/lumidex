import { useEffect, useMemo, useState } from 'react'
import data from './data/lumi.json'

const BASE = import.meta.env.BASE_URL
const asset = (p) => `${BASE}assets/${p}`
const LUMI = data.lumi
const ELEMENTS = data.elements
const CHART = data.type_chart
const TRAINERS = data.trainer_skills || []
const PAGE = 48
const QUALITIES = ['White', 'Green', 'Blue', 'Purple', 'Gold', 'Color']

/* Display labels for elements, matching the game UI */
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

const ECOLOR = {}
ELEMENTS.forEach((e) => {
  ECOLOR[e.name] = e.color
})

function initials(name) {
  const p = (name || '').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/)
  return (p.length > 1 && p[1] ? p[0][0] + p[1][0] : (name || '??').slice(0, 2)).toUpperCase()
}
/* Element-colour tinted gradient, as in the old design (tint(l, pct)) */
function tintStyle(l, pct) {
  const c1 = ECOLOR[l.types[0]] || '#EEE'
  const c2 = l.types[1] ? ECOLOR[l.types[1]] : c1
  return {
    background: `linear-gradient(135deg, color-mix(in srgb, ${c1} ${pct}%, var(--card)) 0%, color-mix(in srgb, ${c2} ${pct}%, var(--card)) 100%)`,
  }
}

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
/* Ko-fi page for donations — confirmed by sensei 2026-12-02 */
const KOFI_URL = 'https://ko-fi.com/rizkychi'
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
const TEAM_LUMI = LUMI.filter((l) => (l.teams || []).length > 0)

const ACQ_LABELS = {
  spin: 'Spin / Gacha',
  pokedex: 'Pokedex Completion',
  wild: 'Wild Catch',
  evolution: 'Evolution',
  season_limited: 'Season-Limited',
  unknown: 'Unknown',
}
const ACQ_ORDER = ['spin', 'pokedex', 'wild', 'evolution', 'season_limited', 'unknown']

const uniqDex = new Set(LUMI.map((l) => l.pokedex_id)).size
const uniqSkills = (() => {
  const s = new Set()
  LUMI.forEach((l) => {
    ;[l.normal_attack, l.active_skill, ...(l.skill_pool1 || []), ...(l.skill_pool2 || []), ...(l.skill_pool3 || [])].forEach(
      (sk) => {
        if (sk?.name_en && sk.name_en !== 'Basic Attack') s.add(sk.name_en)
      }
    )
  })
  return s.size
})()

function ElIcon({ name, size }) {
  const k = elFile(name)
  const cls = `eicon${size === 'lg' ? ' lg' : size === 'sm' ? ' sm' : ''}`
  const hide = (e) => {
    e.currentTarget.style.display = 'none'
  }
  return (
    <span className={cls} aria-hidden="true">
      <img className="ebg" src={asset(`element_bg/${k}.webp`)} alt="" loading="lazy" onError={hide} />
      <img className="esym" src={asset(`element/${k}.webp`)} alt="" loading="lazy" onError={hide} />
    </span>
  )
}

function AllIcon({ sm }) {
  return (
    <span className={`eicon all${sm ? ' sm' : ''}`} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="4" width="7" height="7" rx="2" />
        <rect x="13" y="4" width="7" height="7" rx="2" />
        <rect x="4" y="13" width="7" height="7" rx="2" />
        <rect x="13" y="13" width="7" height="7" rx="2" />
      </svg>
    </span>
  )
}

function TypeBadge({ name }) {
  return (
    <span className="badge el">
      <ElIcon name={name} size="sm" />
      {displayEl(name)}
    </span>
  )
}

function SkillIcon({ icon, name }) {
  const [err, setErr] = useState(false)
  if (!icon || MISSING_SKILL_ICONS.has(icon) || err) {
    return (
      <span className="skicon" aria-hidden="true">
        <span className="ph">{initials(name || 'Skill')}</span>
      </span>
    )
  }
  return (
    <span className="skicon">
      <img src={asset(`skill_icon/${icon}.webp`)} alt="" loading="lazy" onError={() => setErr(true)} />
    </span>
  )
}

function Athumb({ lumi }) {
  return (
    <span className="athumb" style={tintStyle(lumi, 55)}>
      <span className="init">{initials(lumi.name_en)}</span>
      <img
        src={asset(`avatar/${lumi.id}.webp`)}
        alt=""
        loading="lazy"
        onError={(e) => {
          e.currentTarget.style.display = 'none'
        }}
      />
    </span>
  )
}

function TrainerIcon({ trainer }) {
  if (!trainer) return null
  return (
    <img
      src={asset(`trainer_skill/TrainerSkill_${String(trainer.id).padStart(2, '0')}.webp`)}
      alt=""
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.display = 'none'
      }}
    />
  )
}

/* The old design's Lumi card (cardHTML), used for Featured and the LumiDex grid */
function LumiCard({ lumi, onOpen }) {
  const sig = lumi.active_skill
  return (
    <button type="button" className="lcard" onClick={() => onOpen(lumi.id)}>
      <span className="art" style={tintStyle(lumi, 42)}>
        <span className="init">{initials(lumi.name_en)}</span>
        <img
          src={asset(`avatar/${lumi.id}.webp`)}
          alt={`${lumi.name_en} artwork`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      </span>
      <span className="top">
        <span className="nm">
          <b>{lumi.name_en}</b>
          <span>ID {lumi.id}</span>
        </span>
        <span className="dexno">
          Dex
          <br />#{lumi.pokedex_id}
        </span>
      </span>
      <span className="badges">
        {lumi.types.map((t) => (
          <TypeBadge key={t} name={t} />
        ))}
        <span className="badge soft">Genius: {lumi.genius}</span>
        {lumi.teams?.length ? <span className="badge team">Official team</span> : null}
      </span>
      <span className="sig">
        Active skill: <b>{sig?.name_en || '—'}</b>
        {lumi.battle_passive ? (
          <>
            {' · '}Battle passive: <b>{lumi.battle_passive.name_en}</b>
          </>
        ) : null}
        {lumi.home_passive ? (
          <>
            {' · '}Home passive: <b>{lumi.home_passive.name_en}</b>
          </>
        ) : null}
      </span>
      <span className="ministats">
        <div>
          <span>HP</span>
          <b>{lumi.hp ? lumi.hp[1] : '—'}</b>
        </div>
        <div>
          <span>ATK</span>
          <b>{lumi.atk ? lumi.atk[1] : '—'}</b>
        </div>
        <div>
          <span>DEF</span>
          <b>{lumi.def ? lumi.def[1] : '—'}</b>
        </div>
        <div>
          <span>BST</span>
          <b>{lumi.bst_max}</b>
        </div>
      </span>
    </button>
  )
}

/* The old design's official team card */
function TeamCard({ lumi, team, index, onOpen }) {
  return (
    <div className="teamcard">
      <div className="thead">
        <b>Team {index + 1}</b>
        <span className="badge soft">for {lumi.name_en}</span>
        {team.trainer && (
          <span className="trainer-chip">
            <TrainerIcon trainer={team.trainer} />
            {team.trainer.name_en}
          </span>
        )}
      </div>
      <div className="members">
        {team.members.map((m) => {
          const ml = byId.get(m.id)
          if (!ml) return null
          return (
            <button key={m.id} type="button" className="member" onClick={() => onOpen(ml.id)}>
              <Athumb lumi={ml} />
              <span>
                <b>{ml.name_en}</b>
                <span>
                  {ml.types.map(displayEl).join(' / ')} · Skill: {m.skill_name_en}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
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
            {lumi.genius ? ` · ${lumi.genius}` : ''}
          </p>
          <div className="type-row" style={{ justifyContent: 'flex-start' }}>
            {lumi.types.map((t) => (
              <TypeBadge key={t} name={t} />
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
                {' '}<span className="badge lim">Limited Edition</span>
              </>
            ) : null}
          </p>
          <p className="meta-line" style={{ fontSize: '0.85rem', color: 'var(--ink2)' }}>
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
                  <th className="num">Power</th>
                  <th className="num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr key={`${s.id}-${i}`}>
                    <td className="nm">
                      <span className="skcell">
                        <SkillIcon icon={s.icon} name={s.name_en || s.group} />
                        <span className="sktxt">
                          <span className="slot">{s.group}</span>
                          {s.name_en || '—'}
                        </span>
                      </span>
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
              <div key={g.source} className="acqgroup">
                <span className="acqlabel" data-src={g.source}>{ACQ_LABELS[g.source]}</span>
                <ul className="acqlist">
                  {g.lines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        <section aria-label="Teams">
          {officialTeams.length > 0 ? (
            <>
              <h2>
                Official Recommended Teams <span className="tag official">Game data</span>
              </h2>
              <div className="teamgrid" style={{ gridTemplateColumns: '1fr' }}>
                {officialTeams.map((team, i) => (
                  <TeamCard key={team.team_id} lumi={lumi} team={team} index={i} onOpen={onOpen} />
                ))}
              </div>
              <p className="note">
                The three teams above are the game's own <i>LumiRecommendedTeam</i> data — members,
                chosen skills and trainer skill exactly as in the table.
              </p>
            </>
          ) : (
            <>
              <h2>
                Weakness Cover Partners <span className="tag computed">Computed suggestion</span>
              </h2>
              <p className="note" style={{ margin: '0 0 11px' }}>
                This Lumi has <b>no official team</b> in the game data. The partners below are
                computed from the type chart: their element is <b>super effective (1.6×)</b> against
                the elements {lumi.name_en} is weak to (
                {(lumi.weak_vs || []).map(displayEl).join(', ')}) — they threaten back the types
                that threaten {lumi.name_en}.
              </p>
              <div className="covergrid">
                {computed.map((c) => {
                  const hits = (lumi.weak_vs || []).filter((w) =>
                    c.types.some((t) => (CHART[t] || {})[w] > 1)
                  )
                  return (
                    <button key={c.id} type="button" className="member" onClick={() => onOpen(c.id)}>
                      <Athumb lumi={c} />
                      <span>
                        <b>{c.name_en}</b>
                        <span>
                          {c.types.map(displayEl).join(' / ')} · Super effective vs:{' '}
                          {hits.map(displayEl).join(', ')}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

function TypeChart() {
  const names = ELEMENTS.map((e) => e.name)
  return (
    <section className="block" id="types" aria-label="Type chart">
      <div className="sec-head">
        <h2>Type Chart — 17 Elements</h2>
        <p className="sub">
          From the <i>LumiTypeCounter</i> table in the game data, an attack has only three possible
          results: <b>super effective 1.6×</b>, <b>normal 1.0×</b>, or <b>resisted 0.625×</b>. There
          is no immunity (0×) in this chart.
        </p>
      </div>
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
      <div className="sec-head" style={{ marginTop: 34 }}>
        <h3 style={{ fontSize: 22 }}>Trainer Skills</h3>
        <p className="sub">
          The five trainer skills from the <i>TrainerSkill</i> table — one trainer skill accompanies
          every official recommended team.
        </p>
      </div>
      <div className="trainers">
        {TRAINERS.map((t) => (
          <div key={t.id} className="tcard">
            <span className="ic">
              <img
                src={asset(`trainer_skill/TrainerSkill_${String(t.id).padStart(2, '0')}.webp`)}
                alt=""
                loading="lazy"
              />
            </span>
            <b>{t.name_en}</b>
            <p>{t.des_en}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function TeamsSection({ onOpen }) {
  const [q, setQ] = useState('')
  const pool = TEAM_LUMI.filter(
    (l) => !q.trim() || l.name_en.toLowerCase().includes(q.trim().toLowerCase())
  )
  const show = pool.slice(0, 6)
  return (
    <section className="block" id="teams" aria-label="Official recommended teams">
      <div className="sec-head">
        <h2>Official Recommended Teams</h2>
        <p className="sub">
          The game's own <i>LumiRecommendedTeam</i> data: <b>{TEAM_LUMI.length} Lumi</b> each have{' '}
          <b>3 official teams</b> ({data.meta?.official_teams_total || 591} teams in total) — the
          Lumi itself, two partners, a chosen skill for each member, and one trainer skill. Search
          for a Lumi to see its official teams.
        </p>
      </div>
      <div className="toolbar">
        <div className="searchrow">
          <label className="searchbox">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" />
            </svg>
            <input
              type="search"
              placeholder="Search a Lumi with an official team… (e.g. Chickadet, Flaricat, Charwyn)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search a Lumi with an official team"
            />
          </label>
        </div>
        <p className="resultline">
          <span>
            {q.trim()
              ? `${pool.length} Lumi with official teams match your search`
              : `Showing ${Math.min(6, TEAM_LUMI.length)} of ${TEAM_LUMI.length} Lumi with official teams — search to find others`}
          </span>
        </p>
      </div>
      <div>
        {show.length === 0 ? (
          <div className="empty">
            That Lumi has no official team in the game data (or the name was not found).
            <br />
            Open any Lumi detail page to see its weakness cover partners.
          </div>
        ) : (
          show.map((l) => (
            <div key={l.id}>
              <h3 style={{ fontSize: 19, margin: '22px 0 4px' }}>
                {l.name_en}{' '}
                <span style={{ color: 'var(--ink2)', fontSize: 14 }}>
                  {l.types.map(displayEl).join(' / ')}
                </span>
              </h3>
              <div className="teamgrid teams-grid">
                {l.teams.map((t, i) => (
                  <TeamCard key={t.team_id} lumi={l} team={t} index={i} onOpen={onOpen} />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
      <p className="note">
        The other {LUMI.length - TEAM_LUMI.length} Lumi have no official team in the game data.
        Their detail pages instead show <b>weakness cover partners</b> — suggestions computed from
        the type chart, always labelled as computed, never as official teams.
      </p>
    </section>
  )
}

const GUIDES = [
  {
    cat: 'Battle Strategies',
    title: 'Understanding the Type Chart',
    teaser: 'Just three numbers: 1.6×, 1.0× and 0.625× — and no immunities.',
    body: '<p>The Lumi Master type chart (the <i>LumiTypeCounter</i> table) is much simpler than in most similar games. Every attacking–defending element pair produces exactly one of three multipliers:</p><ul><li><b>1.6×</b> — super effective.</li><li><b>1.0×</b> — normal.</li><li><b>0.625×</b> — resisted.</li></ul><p>There is no 0× immunity in this chart, so no attack is ever completely wasted. Each Lumi\'s weaknesses and resistances are computed from this chart based on its element(s) and shown on its detail page as <b>Weak to</b> and <b>Resists</b>. Use the type chart explorer above to check one attacking element against every defending element.</p>',
  },
  {
    cat: 'Beginner Guides',
    title: 'How to Read a Lumi Page',
    teaser: 'Basic attack, active skill, Pools 1–3, and two kinds of passive.',
    body: '<p>Every Lumi in the game data carries the same skill structure:</p><ul><li><b>Basic Attack</b> — the normal attack. In the game table it has no name or description, only a Power value.</li><li><b>Active skill</b> — the Lumi\'s signature skill (one).</li><li><b>Pools 1, 2 and 3</b> — groups of skills the Lumi can learn, usually two skills per pool.</li><li><b>Battle passive</b> — a passive that works in battle (287 Lumi have one).</li><li><b>Home passive</b> — a production bonus at Home, such as Blessing, Crafting or Farming speed +30–45% (all 71 Genius: Work Lumi have one).</li></ul><p>In every skill table, <b>Power</b> and <b>Cost</b> are separate columns holding the raw values from the game tables (<i>SkillPowerList</i> and <i>SkillCost</i>): Power shows the first value of the list, and Cost shows the list joined with “ + ” — a dash means the value is 0 or empty. Stats are shown as min–max ranges exactly as in the data, and BST is the max stat total.</p>',
  },
  {
    cat: 'Battle Strategies',
    title: 'Official Teams vs Computed Suggestions',
    teaser: 'Which recommendations come from the game, and which the wiki computes.',
    body: '<p>This wiki keeps two things strictly separate:</p><ul><li><b>Official recommended teams</b> — from the game\'s own <i>LumiRecommendedTeam</i> table. 197 Lumi each have exactly 3 teams: the Lumi itself + 2 partners, a chosen skill for each member, and 1 trainer skill (Shield, Healing, Inspire, Purify or Exert).</li><li><b>Weakness cover partners</b> — for the 167 Lumi with no official team, the wiki computes partners whose element is super effective (1.6×) against the elements that threaten that Lumi, so they can threaten its counters back. These are <b>computed suggestions</b>, always labelled as such, and are not official game data.</li></ul><p>When in doubt, prefer the official team — it is the lineup the game itself provides.</p>',
  },
  {
    cat: 'Home & Management',
    title: 'Genius: Battle and Work',
    teaser: 'Two innate talents that split Lumi between the arena and Home.',
    body: '<p>The <b>Genius</b> field in the game data splits all 364 Lumi into two clean groups:</p><ul><li><b>Genius: Battle</b> — 293 Lumi. Almost all of them (287) have a battle passive, and none of them has a home passive.</li><li><b>Genius: Work</b> — 71 Lumi. All of them have a home passive (bonuses to blessing, crafting, farming, mining and similar production speeds) and none has a battle passive.</li></ul><p>So when assigning Lumi to work at Home, filter the LumiDex by <b>Genius: Work</b> and read each home passive — that is where its production bonus is written, exactly as in the game data.</p>',
  },
]

function GuidesSection() {
  const [open, setOpen] = useState(null)
  useEffect(() => {
    if (open === null) return
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(null)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const g = open !== null ? GUIDES[open] : null
  return (
    <>
      <section className="block" id="guides" aria-label="Guides and articles">
        <div className="sec-head">
          <h2>Guides &amp; Articles</h2>
          <p className="sub">
            Battle basics drawn only from the extracted game data — the type chart, skills, official
            teams and passives. No invented mechanics.
          </p>
        </div>
        <div className="guides">
          {GUIDES.map((gd, i) => (
            <button key={gd.title} type="button" className="gcard" onClick={() => setOpen(i)}>
              <span className="cat">{gd.cat}</span>
              <b>{gd.title}</b>
              <p>{gd.teaser}</p>
            </button>
          ))}
        </div>
      </section>
      {g && (
        <div
          className="overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(null)
          }}
        >
          <div className="sheet" role="dialog" aria-modal="true">
            <div className="sheethead">
              <div>
                <span className="cat">{g.cat}</span>
                <h2 style={{ marginTop: 4 }}>{g.title}</h2>
              </div>
              <button className="closebtn" type="button" onClick={() => setOpen(null)} aria-label="Close guide">
                ✕
              </button>
            </div>
            <div className="sheetbody">
              <article className="guide-body" dangerouslySetInnerHTML={{ __html: g.body }} />
              <p className="note">
                Last updated: follows the extracted game data, version 2.0.0. Related: see the{' '}
                <a href="#types" onClick={() => setOpen(null)}>Type Chart</a> and{' '}
                <a href="#teams" onClick={() => setOpen(null)}>Official Teams</a> sections on the
                main page.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function SupportSection() {
  return (
    <section className="block support" id="support" aria-label="Support LumiDex">
      <div className="support-card">
        <div className="support-copy">
          <span className="eyebrow">Support LumiDex</span>
          <h2>Love the Dex? Buy me a coffee</h2>
          <p className="lede">
            LumiDex is a fan project built from the real version 2.0.0 game data — every Lumi,
            skill and team researched by hand. Your support keeps the Dex updated when new Lumi
            and seasons arrive.
          </p>
          <ul className="support-points">
            <li>Keeps the Dex updated with each game version</li>
            <li>Covers the hours spent digging through game data</li>
            <li>Every coffee helps — one-time or monthly</li>
          </ul>
          <div className="support-actions">
            <a className="btn kofi" href={KOFI_URL} target="_blank" rel="noopener noreferrer">
              <CoffeeIcon />
              Support me on Ko-fi
            </a>
            <span className="support-note">Secure payment via Ko-fi · any amount · no account needed</span>
          </div>
        </div>
        <div className="support-art" aria-hidden="true">
          <CoffeeIcon />
          <span>Thank you!</span>
        </div>
      </div>
    </section>
  )
}

function CoffeeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
      <line x1="6" x2="6" y1="2" y2="4" />
      <line x1="10" x2="10" y1="2" y2="4" />
      <line x1="14" x2="14" y1="2" y2="4" />
    </svg>
  )
}

function parseHash() {
  const m = window.location.hash.match(/#\/lumi\/(\d+)/)
  return m ? Number(m[1]) : null
}

function MagnifierIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 13.2A8.5 8.5 0 0 1 10.8 4 8.5 8.5 0 1 0 20 13.2Z" />
    </svg>
  )
}

function LogoMark() {
  return (
    <svg className="mark" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#DDEBD2" />
      <path d="M24 38c-7-4.5-11-9.6-11-16.2C13 15 18 10.5 24 10c6-.5 11 4 11 10.8C35 28.4 31 33.5 24 38Z" fill="#789A78" />
      <path d="M24 36V16" stroke="#F8F3E8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 24c-3.5-.4-6-2.4-7-5.4 3.2.2 5.7 1.9 7 5.4Zm0 5c3.5-.4 6-2.4 7-5.4-3.2.2-5.7 1.9-7 5.4Z" fill="#F8F3E8" />
    </svg>
  )
}

export default function App() {
  const [dusk, setDusk] = useState(false)
  const [detailId, setDetailId] = useState(parseHash)
  const [search, setSearch] = useState('')
  const [welcomeQ, setWelcomeQ] = useState('')
  const [elementFilter, setElementFilter] = useState('')
  const [rarityFilter, setRarityFilter] = useState('')
  const [flags, setFlags] = useState({})
  const [sort, setSort] = useState('dex')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    const onHash = () => setDetailId(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  /* Analytics (GA4): send a page_view with a virtual path whenever a Lumi
     detail page is opened, so GA4 can report per-Lumi popularity. The list
     pageview is already covered by the gtag config's initial page_view. */
  useEffect(() => {
    if (!detailId) return
    const lumi = byId.get(detailId)
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: `/lumidex/lumi/${detailId}`,
        page_title: lumi ? `${lumi.name_en} — LumiDex` : 'LumiDex',
      })
    }
  }, [detailId])

  const openDetail = (id) => {
    window.location.hash = `#/lumi/${id}`
    setDetailId(id)
    window.scrollTo(0, 0)
  }
  const goList = () => {
    window.location.hash = ''
    setDetailId(null)
  }
  const navTo = (id) => {
    goList()
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    }, 60)
  }

  const featured = useMemo(
    () =>
      [...LUMI]
        .sort((a, b) => b.bst_max - a.bst_max || a.pokedex_id - b.pokedex_id || a.id - b.id)
        .slice(0, 8),
    []
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = LUMI.filter((l) => {
      if (elementFilter && !l.types.includes(elementFilter)) return false
      if (rarityFilter && !(l.rarity?.qualities || []).some((x) => x.quality === rarityFilter))
        return false
      if (flags.team && !(l.teams || []).length) return false
      if (flags.Battle && l.genius !== 'Battle') return false
      if (flags.Work && l.genius !== 'Work') return false
      if (flags.dual && l.types.length < 2) return false
      if (q) {
        const hay = [
          l.name_en,
          String(l.id),
          ...l.types,
          ...l.types.map(displayEl),
          ...skillRows(l).map((s) => s.name_en || ''),
        ]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    const sorted = [...list]
    if (sort === 'name') sorted.sort((a, b) => a.name_en.localeCompare(b.name_en))
    else if (sort === 'bst') sorted.sort((a, b) => b.bst_max - a.bst_max)
    else if (sort === 'atk') sorted.sort((a, b) => (b.atk?.[1] || 0) - (a.atk?.[1] || 0))
    else if (sort === 'hp') sorted.sort((a, b) => (b.hp?.[1] || 0) - (a.hp?.[1] || 0))
    else if (sort === 'def') sorted.sort((a, b) => (b.def?.[1] || 0) - (a.def?.[1] || 0))
    else if (sort === 'id') sorted.sort((a, b) => a.id - b.id)
    else sorted.sort((a, b) => a.pokedex_id - b.pokedex_id || a.id - b.id)
    return sorted
  }, [search, elementFilter, rarityFilter, flags, sort])

  const shownList = filtered.slice(0, shown)
  const resultText =
    `Showing ${Math.min(shown, filtered.length)} of ${filtered.length} matching Lumi (${LUMI.length} total)` +
    (elementFilter ? ` · element ${displayEl(elementFilter)}` : '') +
    (rarityFilter ? ` · rarity ${qlabel(rarityFilter)}` : '') +
    (search.trim() ? ` · search "${search.trim()}"` : '')

  const pickElement = (name, scroll) => {
    setElementFilter(name)
    setShown(PAGE)
    setFiltersOpen(false)
    if (scroll) document.getElementById('lumidex')?.scrollIntoView({ behavior: 'smooth' })
  }
  const toggleFlag = (f) => {
    setFlags((prev) => ({ ...prev, [f]: !prev[f] }))
    setShown(PAGE)
  }
  const clearFilters = () => {
    setSearch('')
    setWelcomeQ('')
    setElementFilter('')
    setRarityFilter('')
    setFlags({})
    setSort('dex')
    setShown(PAGE)
  }

  const detailLumi = detailId ? byId.get(detailId) : null

  return (
    <div className={dusk ? 'app dusk' : 'app'}>
      <header className="topbar">
        <div className="topbar-in">
          <button type="button" className="logo" onClick={goList} aria-label="LumiDex — home">
            <LogoMark />
            LumiDex
          </button>
          <nav className="mainnav" aria-label="Main navigation">
            <a
              href="#featured"
              onClick={(e) => {
                e.preventDefault()
                navTo('featured')
              }}
            >
              Featured
            </a>
            <a
              href="#lumidex"
              onClick={(e) => {
                e.preventDefault()
                navTo('lumidex')
              }}
            >
              LumiDex
            </a>
            <a
              href="#types"
              onClick={(e) => {
                e.preventDefault()
                navTo('types')
              }}
            >
              Type Chart
            </a>
            <a
              href="#teams"
              onClick={(e) => {
                e.preventDefault()
                navTo('teams')
              }}
            >
              Teams
            </a>
            <a
              href="#guides"
              onClick={(e) => {
                e.preventDefault()
                navTo('guides')
              }}
            >
              Guides
            </a>
            <a
              href="#support"
              onClick={(e) => {
                e.preventDefault()
                navTo('support')
              }}
            >
              Support
            </a>
          </nav>
          <button
            className="themebtn"
            type="button"
            onClick={() => setDusk((d) => !d)}
            aria-pressed={dusk}
          >
            <MoonIcon />
            <span>{dusk ? 'Day' : 'Dusk'}</span>
          </button>
        </div>
      </header>

      {detailLumi ? (
        <DetailView lumi={detailLumi} onOpen={openDetail} onBack={goList} />
      ) : (
        <main className="page">
          <header className="welcome" id="home">
            <div className="welcome-copy">
              <span className="eyebrow">Fan Encyclopedia for Lumi Master</span>
              <h1>Welcome to the World of Lumia!</h1>
              <p className="lede">
                LumiDex is a picture encyclopedia for Lumi Master. Browse every Lumi with its real
                game artwork, element, stats and skills, learn the type chart, and find the official
                recommended teams — all taken straight from the version 2.0.0 game data.
              </p>
              <form
                className="welcome-search"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault()
                  setSearch(welcomeQ.trim())
                  setShown(PAGE)
                  document.getElementById('lumidex')?.scrollIntoView({ behavior: 'smooth' })
                }}
              >
                <label className="searchbox">
                  <MagnifierIcon />
                  <input
                    type="search"
                    placeholder="Search for a Lumi, item, region..."
                    value={welcomeQ}
                    onChange={(e) => setWelcomeQ(e.target.value)}
                    aria-label="Search Lumi"
                  />
                </label>
                <button className="btn" type="submit">
                  Search Lumi
                </button>
              </form>
              <div className="welcomestats">
                <div>
                  <b>{LUMI.length}</b>
                  <span>Lumi</span>
                </div>
                <div>
                  <b>{uniqDex}</b>
                  <span>unique Pokedex entries</span>
                </div>
                <div>
                  <b>{ELEMENTS.length}</b>
                  <span>elements</span>
                </div>
                <div>
                  <b>{uniqSkills}</b>
                  <span>unique skills</span>
                </div>
                <div>
                  <b>{data.meta?.official_teams_total || 591}</b>
                  <span>official teams</span>
                </div>
                <div>
                  <b>{TRAINERS.length}</b>
                  <span>trainer skills</span>
                </div>
              </div>
              <div className="elstrip" role="group" aria-label="Browse Lumi by element">
                <span className="elcap">Browse by element</span>
                {ELEMENTS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="elbtn"
                    onClick={() => pickElement(e.name, true)}
                    title={`Filter the LumiDex by ${displayEl(e.name)}`}
                    aria-label={`Filter the LumiDex by ${displayEl(e.name)}`}
                  >
                    <ElIcon name={e.name} />
                  </button>
                ))}
              </div>
            </div>
            {CAPY && (
              <button
                type="button"
                className="welcome-art"
                style={tintStyle(CAPY, 42)}
                onClick={() => openDetail(CAPY.id)}
                aria-label="Open the encyclopedia page for Capy"
              >
                <span className="init">{initials(CAPY.name_en)}</span>
                <img
                  src={asset(`avatar/${CAPY.id}.webp`)}
                  alt="Capy artwork"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
                <span className="cap">
                  {CAPY.name_en} · Dex #{CAPY.pokedex_id}
                </span>
              </button>
            )}
          </header>

          <section className="block" id="featured" style={{ marginTop: 40 }} aria-label="Featured Lumi">
            <div className="sec-head">
              <h2>Featured Lumi</h2>
              <p className="sub">
                The eight Lumi with the highest max stat total (BST) in the game data — collectible
                cards to start your exploration. Click any card to open its encyclopedia page.
              </p>
            </div>
            <div className="grid">
              {featured.map((l) => (
                <LumiCard key={l.id} lumi={l} onOpen={openDetail} />
              ))}
            </div>
          </section>

          <section className="block" id="lumidex" aria-label="LumiDex">
            <div className="sec-head">
              <h2>LumiDex — All Lumi</h2>
              <p className="sub">
                The complete collection: all 364 Lumi from Lumi Master 2.0.0 with their real in-game
                artwork. Filter by element or by rarity quality — White, Green, Blue, Purple, Gold
                and Rainbow — and open any Lumi for its score range, evolution and how to obtain it.
              </p>
            </div>
            <button
              className="filtertoggle"
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="sidepanel"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 5h16l-6.2 7.2V19l-3.6 2v-8.8L4 5Z" />
              </svg>
              <span>Filters &amp; search</span>
              <span className="fcount">{filtered.length} Lumi</span>
              <svg className="fchev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div className="dexlayout">
              <aside
                className={`sidepanel${filtersOpen ? ' open' : ''}`}
                id="sidepanel"
                aria-label="LumiDex search and filters"
              >
                <div className="panelhead">
                  <span>Search &amp; filters</span>
                  <button
                    className="panelclose"
                    type="button"
                    onClick={() => setFiltersOpen(false)}
                    aria-label="Close filters"
                  >
                    ✕
                  </button>
                </div>
                <div className="searchwrap">
                  <label className="searchbox">
                    <MagnifierIcon />
                    <input
                      type="search"
                      placeholder="Search name or skill… (e.g. Capy, Leech Seed)"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setShown(PAGE)
                      }}
                      aria-label="Search Lumi by name or skill"
                    />
                  </label>
                </div>
                <select
                  className="sortsel"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value)
                    setShown(PAGE)
                  }}
                  aria-label="Sort"
                >
                  <option value="dex">Sort: Pokedex No.</option>
                  <option value="id">Sort: Lumi ID</option>
                  <option value="name">Sort: Name A–Z</option>
                  <option value="bst">Sort: Highest BST</option>
                  <option value="atk">Sort: Highest ATK</option>
                  <option value="hp">Sort: Highest HP</option>
                  <option value="def">Sort: Highest DEF</option>
                </select>
                <div className="typewrap">
                  <span className="lbl" id="typelbl">Type</span>
                  <div className="typegrid" role="group" aria-label="Filter by element" aria-labelledby="typelbl">
                    <button
                      type="button"
                      className="epill"
                      aria-pressed={elementFilter === ''}
                      onClick={() => pickElement('')}
                    >
                      <AllIcon />
                      <span>All</span>
                    </button>
                    {ELEMENTS.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        className="epill"
                        aria-pressed={elementFilter === e.name}
                        onClick={() => pickElement(e.name)}
                        aria-label={`Filter by ${displayEl(e.name)}`}
                      >
                        <ElIcon name={e.name} />
                        <span>{displayEl(e.name)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="typewrap">
                  <span className="lbl" id="rarlbl">Rarity</span>
                  <div className="typegrid" role="group" aria-label="Filter by rarity quality" aria-labelledby="rarlbl">
                    <button
                      type="button"
                      className="epill"
                      aria-pressed={rarityFilter === ''}
                      onClick={() => {
                        setRarityFilter('')
                        setShown(PAGE)
                        setFiltersOpen(false)
                      }}
                    >
                      <AllIcon />
                      <span>All</span>
                    </button>
                    {QUALITIES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="epill"
                        aria-pressed={rarityFilter === q}
                        onClick={() => {
                          setRarityFilter(q)
                          setShown(PAGE)
                          setFiltersOpen(false)
                        }}
                        aria-label={`Filter by ${qlabel(q)} quality`}
                      >
                        <span className="qdot" data-q={q} aria-hidden="true" />
                        <span>{qlabel(q)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="chips" role="group" aria-label="More filters">
                  <span className="lbl">More</span>
                  <button type="button" className="chip" aria-pressed={!!flags.team} onClick={() => toggleFlag('team')}>
                    Has official team
                  </button>
                  <button type="button" className="chip" aria-pressed={!!flags.Battle} onClick={() => toggleFlag('Battle')}>
                    Genius: Battle
                  </button>
                  <button type="button" className="chip" aria-pressed={!!flags.Work} onClick={() => toggleFlag('Work')}>
                    Genius: Work
                  </button>
                  <button type="button" className="chip" aria-pressed={!!flags.dual} onClick={() => toggleFlag('dual')}>
                    Dual-type
                  </button>
                </div>
                <p className="resultline">
                  <span>{resultText}</span>
                  <button type="button" onClick={clearFilters}>
                    Clear all filters
                  </button>
                </p>
                <button className="btn paneldone" type="button" onClick={() => setFiltersOpen(false)}>
                  Show results
                </button>
              </aside>
              <div className="dexmain">
                <div className="grid">
                  {shownList.length === 0 ? (
                    <div className="empty">
                      No Lumi match these filters.
                      <br />
                      Try loosening the element filter or keyword — or press “Clear all filters”.
                    </div>
                  ) : (
                    shownList.map((l) => (
                      <LumiCard key={l.id} lumi={l} onOpen={openDetail} />
                    ))
                  )}
                </div>
                {filtered.length > shown && (
                  <div className="loadmore">
                    <button className="btn ghost" type="button" onClick={() => setShown((s) => s + PAGE)}>
                      Load more Lumi
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          <TypeChart />
          <TeamsSection onOpen={openDetail} />
          <GuidesSection />
          <SupportSection />
        </main>
      )}

      <footer>
        <p>Built from data mined from the Lumi Master app.</p>
      </footer>
    </div>
  )
}
