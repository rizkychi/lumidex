import { useEffect, useMemo, useRef, useState } from 'react'
import data from './data/lumi.json'

const BASE = import.meta.env.BASE_URL
const asset = (p) => `${BASE}assets/${p}`
/* Full 3D viewer lives in its own repo (separate GitHub Pages site).
   Fill in its base URL once that repo is live, e.g.
   'https://rizkychi.github.io/<viewer-repo>/' — the View 3D button on
   every detail page then deep-links to `${VIEWER_3D_BASE}#/lumi/<id>`.
   While empty, the button stays hidden. */
const VIEWER_3D_BASE = import.meta.env.VITE_VIEWER_3D_BASE || 'https://rizkychi.github.io/lumi-3d-viewer/'
/* Records present in the game tables but not released in game, hidden from
   the site (sensei, 2026-12-22): Gingerbread Man/Men - Variant exist only
   as table rows with no acquisition; in game the Variant exists only for
   Gingerbread Mob. Dataset files keep all 366 records; only display is
   filtered, so future res updates cannot silently re-show them. */
const HIDDEN_LUMI_IDS = new Set([142104, 142204])
const LUMI = data.lumi.filter((l) => !HIDDEN_LUMI_IDS.has(l.id))
const visibleBuffs = (buffs) =>
  (buffs || []).map((x) => ({
    ...x,
    owners: (x.owners || []).filter((o) => !HIDDEN_LUMI_IDS.has(o.lumi_id)),
  }))
const ELEMENTS = data.elements
const CHART = data.type_chart
const TRAINERS = data.trainer_skills || []
/* Icon names come from the TrainerSkill table (Shield=TrainerSkill_04 etc.);
   team entries embed only id/name, so resolve through TRAINERS */
const trainerIcon = (t) =>
  (TRAINERS.find((x) => x.id === t.id) || {}).icon ||
  t.icon ||
  `TrainerSkill_${String(t.id).padStart(2, '0')}`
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
/* Game tags Act 1 / Act 2 are the Halloween / Christmas event sets;
   show the event name people recognize instead of the internal tag. */
/* Collaboration names from the game's own event text (MultilingualEN
   i_14474-i_14480), matched to each tag by its member Lumi */
const COLLAB_NAMES = {
  'Collaboration 1': 'Tomato',
  'Collaboration 2': 'Peach Cat',
  'Collaboration 3': 'Animo',
  'Collaboration 4': 'DASIMA',
  'Collaboration 5': 'LiPU FRiENDS',
  'Collaboration 6': 'Sharkitty',
  'Collaboration 7': 'Super Idol Tian Yiming',
}
const displayTag = (tag) =>
  tag === 'Act 1'
    ? 'Halloween Event'
    : tag === 'Act 2'
      ? 'Christmas Event'
      : COLLAB_NAMES[tag]
        ? `${tag.replace('Collaboration', 'Collab')} — ${COLLAB_NAMES[tag]}`
        : tag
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

/* Every referenced skill icon exists in the res 96 atlas (the 8 that were
   missing in 2.0.0 are present now); SkillIcon still falls back on load error */
const MISSING_SKILL_ICONS = new Set()

const byId = new Map(LUMI.map((l) => [l.id, l]))
const byName = new Map(LUMI.map((l) => [l.name_en, l]))
/* Ko-fi page for donations — confirmed by sensei 2026-12-02 */
const KOFI_URL = 'https://ko-fi.com/rizkychi'
/* Buff/debuff index — approved by sensei 2026-12-15 */
const SHOW_BUFFS = true
/* Level + cost of an evolution live on the source Lumi's evolves_to entry */
const EVOLVE_INTO = new Map()
LUMI.forEach((l) => {
  ;(l.evolution?.evolves_to || []).forEach((e) => {
    if (e.to_lumi_id && byId.get(e.to_lumi_id)) {
      EVOLVE_INTO.set(`${l.id}:${e.to_lumi_id}`, {
        level: e.evo_level,
        cost: e.cost || [],
        rainbowCost: e.rainbow_cost || [],
      })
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
      src={asset(`trainer_skill/${trainerIcon(trainer)}.webp`)}
      alt=""
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.display = 'none'
      }}
    />
  )
}

/* The old design's Lumi card (cardHTML), used for Featured and the LumiDex grid */
/* Lumi detail pages open in a new tab */
const lumiHref = (id) => `#/lumi/${id}`

function LumiCard({ lumi }) {
  const sig = lumi.active_skill
  return (
    <a className="lcard" href={lumiHref(lumi.id)}>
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
          <span>WORK</span>
          <b>{lumi.work ? lumi.work[1] : '—'}</b>
        </div>
        <div>
          <span>BST</span>
          <b>{lumi.bst_max}</b>
        </div>
      </span>
    </a>
  )
}

/* The old design's official team card */
function TeamCard({ lumi, team, index }) {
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
            <a key={m.id} className="member" href={lumiHref(ml.id)}>
              <Athumb lumi={ml} />
              <span>
                <b>{ml.name_en}</b>
                <span>
                  {ml.types.map(displayEl).join(' / ')} · Skill: {m.skill_name_en}
                </span>
              </span>
            </a>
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
/* SkillCost config is [type, value, chargeNeed?]: type 1 = energy, shown
   in game as value/10 (BattleUtil.EnergyCostShowRadix); type 2 = HP
   (Exertion skill), shown as a percent of Max HP */
function costText(s) {
  if (!s.cost || !s.cost.length) return '—'
  if (s.cost.length === 1) return s.cost[0] ? String(s.cost[0] / 10) : '—'
  const [type, value] = s.cost
  if (type === 2) return `${value}% HP`
  return String(value / 10)
}
/* Skill descriptions carry raw localization keys for their target; these are
   the game's own EN strings for those keys (MultilingualEN Battle_Target_*) */
const TARGET_TEXT = {
  Battle_Target_Enemy: 'target enemy Lumi',
  Battle_Target_EnemyAll: 'all enemy Lumi (field + bench)',
  Battle_Target_EnemyFriend: "enemy ally's Lumi on the field",
  Battle_Target_EnemyOnGround: 'all enemy Lumi (field)',
  Battle_Target_EnemyTeam: 'all Lumi of target enemy',
  Battle_Target_Friend: "your ally's Lumi (field)",
  Battle_Target_Self: 'User',
  Battle_Target_SelfAll: 'all allied Lumi (field + bench)',
  Battle_Target_SelfOnGround: "both your and ally's Lumi (field)",
  Battle_Target_SelfTeam: 'all your Lumi',
}
/* Table params can carry raw floats like 0.10000000149011612 or
   99.9000015258789%; show the intended value (0.1, 99.9, 99.995) */
const trimRawFloats = (t) =>
  t.replace(/\d+\.\d{4,}/g, (m) =>
    String(Number(Number(m).toFixed(4)))
  )
const cleanTargetText = (t) =>
  trimRawFloats(
    (t || '')
      .replace(/\[(Battle_Target_[A-Za-z]+)\]/g, (m, k) => TARGET_TEXT[k] || m)
      .replace(/\[LumiName_(\d+)\]/g, (m, id) => byId.get(Number(id))?.name_en || m)
      .replace('[BuffName_100400103]', 'Vertigo')
  )

function DetailView({ lumi, onBack, onCompare }) {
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
  /* Rainbow (Color) Lumi pay the max-fruit EvolutionProb cost instead of the
     base cost (LumiEvolutionUtils.GetEffectiveCost); dataset carries both */
  const costTextFor = (e) => {
    const base = (e.cost || []).map((c) => `${c.count}× ${c.name_en}`).join(', ')
    const rainbow = (e.rainbow_cost || e.rainbowCost || [])
      .map((c) => `${c.count}×`)
      .join(', ')
    return rainbow ? `${base} (Rainbow: ${rainbow})` : base
  }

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
          <div className="card-template">
            <img
              className="card-art"
              src={asset(`ca/${lumi.id}.webp`)}
              alt={`${lumi.name_en} Pokedex art`}
              loading="lazy"
              width="256"
              height="256"
            />
          </div>
          <div className="detail-art-row">
            <img className="avatar" src={asset(`avatar/${lumi.id}.webp`)} alt={`${lumi.name_en} portrait`} loading="lazy" />
          </div>
          {VIEWER_3D_BASE ? (
            <a
              className="btn view3d-btn"
              href={`${VIEWER_3D_BASE}#/lumi/${lumi.id}`}
             
              rel="noopener noreferrer"
            >
              View {lumi.name_en} in 3D
            </a>
          ) : null}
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
                {' · '}<b>Tag:</b> {displayTag(r.tag)}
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
            <div className="stat-box"><b>{lumi.work?.join('–') || '—'}</b><span>Work</span></div>
            <div className="stat-box"><b>{lumi.bst_max}</b><span>Max BST</span></div>
          </div>
          {lumi.work_ability?.length ? (
            <p className="meta-line" style={{ marginTop: 10 }}>
              Work ability:{' '}
              <b>{lumi.work_ability.map((w) => `${w.type} Lv ${w.level}`).join(', ')}</b>
            </p>
          ) : null}
          <button type="button" className="btn ghost compare-cta" onClick={() => onCompare(lumi.id)}>
            Compare {lumi.name_en} with another Lumi
          </button>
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
                    <td>{s.des_en ? cleanTargetText(s.des_en) : '—'}</td>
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
                    <a href={lumiHref(f.id)}>
                      <img src={asset(`avatar/${f.id}.webp`)} alt="" loading="lazy" />
                      {f.name_en}
                    </a>
                    {info?.level ? ` at Lv ${info.level}` : ''}
                    {info?.cost?.length ? ` · Cost: ${costTextFor(info)}` : ''}
                  </p>
                )
              })}
              {evoTargets.map(({ kind, entry, target }) => (
                <p key={`${kind}-${target.id}`} className="evo-row">
                  {kind === 'gender' ? 'Gender evolution to ' : 'Evolves to '}
                  <a href={lumiHref(target.id)}>
                    <img src={asset(`avatar/${target.id}.webp`)} alt="" loading="lazy" />
                    {target.name_en}
                  </a>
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
                  <TeamCard key={team.team_id} lumi={lumi} team={team} index={i} />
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
                    <a key={c.id} className="member" href={lumiHref(c.id)}>
                      <Athumb lumi={c} />
                      <span>
                        <b>{c.name_en}</b>
                        <span>
                          {c.types.map(displayEl).join(' / ')} · Super effective vs:{' '}
                          {hits.map(displayEl).join(', ')}
                        </span>
                      </span>
                    </a>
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
                      {v === 1.6 ? 'SE' : v === 0.625 ? 'R' : 'N'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="chart-legend">
        <span><span className="legend-swatch" style={{ background: '#cfe8c6' }} />SE Super-effective (1.6×)</span>
        <span><span className="legend-swatch" style={{ background: '#fffdf7', border: '1px solid #e3d9c3' }} />N Normal (1.0×)</span>
        <span><span className="legend-swatch" style={{ background: '#f3d3c8' }} />R Resisted (0.625×)</span>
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
                src={asset(`trainer_skill/${trainerIcon(t)}.webp`)}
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

function TeamsSection() {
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
                  <TeamCard key={t.team_id} lumi={l} team={t} index={i} />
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

/* ---------- compare two Lumi ---------- */
/* Dual-type defenders multiply both chart values (same rule the dataset's
   weak_vs/resist_vs were computed with: 1.6×0.625 = 1.0 neutral) */
function matchupMult(atkType, defender) {
  return defender.types.reduce((acc, t) => acc * ((CHART[atkType] || {})[t] ?? 1), 1)
}
function fmtMult(v) {
  return `${v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}×`
}

function LumiPicker({ label, value, onPick }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const sel = byId.get(value)
  const results =
    open && q.trim()
      ? LUMI.filter((l) => l.name_en.toLowerCase().includes(q.trim().toLowerCase()))
          .sort((a, b) => a.pokedex_id - b.pokedex_id || a.id - b.id)
          .slice(0, 8)
      : []
  return (
    <div className="cmp-picker">
      <span className="lbl">{label}</span>
      <div className="cmp-pickwrap">
        <label className="searchbox">
          <MagnifierIcon />
          <input
            type="search"
            value={open ? q : sel?.name_en || ''}
            placeholder="Search a Lumi…"
            onFocus={() => {
              setQ('')
              setOpen(true)
            }}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            aria-label={label}
          />
        </label>
        {results.length > 0 && (
          <div className="cmp-results" role="listbox" aria-label={`${label} results`}>
            {results.map((l) => (
              <button
                key={l.id}
                type="button"
                className="cmp-result"
                onMouseDown={(e) => {
                  e.preventDefault()
                  onPick(l.id)
                  setOpen(false)
                }}
              >
                <Athumb lumi={l} />
                <span>
                  <b>{l.name_en}</b>
                  <span>
                    Dex #{l.pokedex_id} · {l.types.map(displayEl).join(' / ')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function cmpSkill(s) {
  if (!s || (!s.name_en && !s.des_en)) return '—'
  return (
    <div className="cmp-skill">
      <span className="skcell">
        <SkillIcon icon={s.icon} name={s.name_en} />
        <b>{s.name_en || '—'}</b>
      </span>
      <span className="cmp-skillmeta">
        Power {powerText(s)} · Cost {costText(s)}
      </span>
      {s.des_en ? <p>{cleanTargetText(s.des_en)}</p> : null}
    </div>
  )
}

function evoText(l) {
  const from = (l.evolution?.evolves_from || [])
    .map((id) => byId.get(id)?.name_en)
    .filter(Boolean)
  const to = []
  ;(l.evolution?.evolves_to || []).forEach((e) => {
    if (e.to_lumi_id && byId.get(e.to_lumi_id)) to.push(byId.get(e.to_lumi_id).name_en)
    else if (e.gender_evo) to.push(...Object.values(e.gender_evo))
  })
  if (!from.length && !to.length) return 'Does not evolve'
  return [
    from.length ? `From ${from.join(', ')}` : null,
    to.length ? `To ${to.join(', ')}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function matchupCell(atk, def) {
  return (
    <span className="cmp-match">
      {atk.types.map((t) => {
        const v = matchupMult(t, def)
        const cls = v > 1 ? 'se' : v < 1 ? 'res' : 'norm'
        return (
          <span key={t} className={`cmp-mult ${cls}`}>
            {displayEl(t)} {fmtMult(v)}
          </span>
        )
      })}
    </span>
  )
}

function CompareSection({ ids, onChange }) {
  const [a, b] = ids.map((id) => byId.get(id))
  if (!a || !b) return null
  const stat = (l, key) => (l[key] ? l[key][1] : 0)
  const rows = [
    {
      label: 'Element',
      ca: a.types.map((t) => <TypeBadge key={t} name={t} />),
      cb: b.types.map((t) => <TypeBadge key={t} name={t} />),
    },
    { label: 'Genius', ca: a.genius || '—', cb: b.genius || '—' },
    {
      label: 'Rarity',
      ca: (
        <>
          <span className="qchips">
            {(a.rarity?.qualities || []).map((q) => (
              <span key={q.quality_id} className={`qchip q-${qlabel(q.quality)}`}>
                {qlabel(q.quality)}
              </span>
            ))}
          </span>
          <span className="cmp-sub">
            Score {a.rarity?.score_min}–{a.rarity?.score_max}
            {a.rarity?.tag ? ` · ${displayTag(a.rarity.tag)}` : ''}
            {a.rarity?.limited_edition ? ' · Limited Edition' : ''}
          </span>
        </>
      ),
      cb: (
        <>
          <span className="qchips">
            {(b.rarity?.qualities || []).map((q) => (
              <span key={q.quality_id} className={`qchip q-${qlabel(q.quality)}`}>
                {qlabel(q.quality)}
              </span>
            ))}
          </span>
          <span className="cmp-sub">
            Score {b.rarity?.score_min}–{b.rarity?.score_max}
            {b.rarity?.tag ? ` · ${displayTag(b.rarity.tag)}` : ''}
            {b.rarity?.limited_edition ? ' · Limited Edition' : ''}
          </span>
        </>
      ),
    },
    { label: 'HP', ca: a.hp?.join('–') || '—', cb: b.hp?.join('–') || '—', win: stat(a, 'hp') - stat(b, 'hp') },
    { label: 'Attack', ca: a.atk?.join('–') || '—', cb: b.atk?.join('–') || '—', win: stat(a, 'atk') - stat(b, 'atk') },
    { label: 'Defense', ca: a.def?.join('–') || '—', cb: b.def?.join('–') || '—', win: stat(a, 'def') - stat(b, 'def') },
    { label: 'Max BST', ca: a.bst_max, cb: b.bst_max, win: a.bst_max - b.bst_max },
    { label: 'Work', ca: a.work?.join('–') || '—', cb: b.work?.join('–') || '—', win: stat(a, 'work') - stat(b, 'work') },
    {
      label: 'Work ability',
      ca: (a.work_ability || []).map((w) => `${w.type} Lv ${w.level}`).join(', ') || '—',
      cb: (b.work_ability || []).map((w) => `${w.type} Lv ${w.level}`).join(', ') || '—',
    },
    {
      label: 'Weak vs',
      ca: (a.weak_vs || []).map(displayEl).join(', ') || '—',
      cb: (b.weak_vs || []).map(displayEl).join(', ') || '—',
    },
    {
      label: 'Resists',
      ca: (a.resist_vs || []).map(displayEl).join(', ') || '—',
      cb: (b.resist_vs || []).map(displayEl).join(', ') || '—',
    },
    {
      label: 'Type matchup',
      ca: (
        <>
          <span className="cmp-sub">
            {a.name_en} → {b.name_en}
          </span>
          {matchupCell(a, b)}
        </>
      ),
      cb: (
        <>
          <span className="cmp-sub">
            {b.name_en} → {a.name_en}
          </span>
          {matchupCell(b, a)}
        </>
      ),
    },
    { label: 'Active skill', ca: cmpSkill(a.active_skill), cb: cmpSkill(b.active_skill) },
    { label: 'Battle passive', ca: cmpSkill(a.battle_passive), cb: cmpSkill(b.battle_passive) },
    { label: 'Home passive', ca: cmpSkill(a.home_passive), cb: cmpSkill(b.home_passive) },
    { label: 'Evolution', ca: evoText(a), cb: evoText(b) },
    {
      label: 'How to obtain',
      ca:
        ACQ_ORDER.filter((s) => (a.acquisition_v3 || []).some((e) => e.source === s))
          .map((s) => ACQ_LABELS[s])
          .join(' · ') || '—',
      cb:
        ACQ_ORDER.filter((s) => (b.acquisition_v3 || []).some((e) => e.source === s))
          .map((s) => ACQ_LABELS[s])
          .join(' · ') || '—',
    },
    {
      label: 'Official teams',
      ca: a.teams?.length ? `${a.teams.length} official teams` : 'None — cover partners computed',
      cb: b.teams?.length ? `${b.teams.length} official teams` : 'None — cover partners computed',
    },
  ]
  const head = (l) => (
    <div className="cmp-head">
      <span className="cmp-art" style={tintStyle(l, 42)}>
        <img
          src={asset(`ca/${l.id}.webp`)}
          alt={`${l.name_en} full-body art`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      </span>
      <b>{l.name_en}</b>
      <span className="cmp-sub">
        Dex #{l.pokedex_id} · ID {l.id}
      </span>
      <a href={lumiHref(l.id)}>
        Open full page ↗
      </a>
    </div>
  )
  return (
    <section className="block" id="compare" aria-label="Compare two Lumi">
      <div className="sec-head">
        <h2>Compare Lumi</h2>
        <p className="sub">
          Pick any two Lumi and compare them side by side — stats, elements, type matchup, skills
          and how to obtain them, all from the game data. The link updates as you pick, so a
          comparison can be shared.
        </p>
      </div>
      <div className="toolbar cmp-toolbar">
        <LumiPicker label="Lumi A" value={ids[0]} onPick={(id) => onChange([id, ids[1]])} />
        <button
          type="button"
          className="btn ghost cmp-swap"
          onClick={() => onChange([ids[1], ids[0]])}
          aria-label="Swap the two Lumi"
        >
          ⇄ Swap
        </button>
        <LumiPicker label="Lumi B" value={ids[1]} onPick={(id) => onChange([ids[0], id])} />
      </div>
      <div className="cmp-table" role="table" aria-label={`Comparison of ${a.name_en} and ${b.name_en}`}>
        <div className="cmp-row cmp-headrow" role="row">
          <div className="cmp-label" role="columnheader" />
          <div className="cmp-cell" role="columnheader">{head(a)}</div>
          <div className="cmp-cell" role="columnheader">{head(b)}</div>
        </div>
        {rows.map((r) => (
          <div key={r.label} className="cmp-row" role="row">
            <div className="cmp-label" role="rowheader">
              {r.label}
            </div>
            <div className={`cmp-cell${r.win > 0 ? ' win' : ''}`} role="cell">{r.ca}</div>
            <div className={`cmp-cell${r.win < 0 ? ' win' : ''}`} role="cell">{r.cb}</div>
          </div>
        ))}
      </div>
      <p className="note">
        Stats are min–max ranges from the game data; a highlighted cell has the higher max value.
        Type matchup multiplies the chart values of both defending elements (1.6×, 1.0×, 0.625× —
        so a dual-type defender can take 2.56× or 0.39×, and 1.6×0.625 cancels to neutral).
      </p>
    </section>
  )
}

/* ---------- buff / debuff index (preview, behind SHOW_BUFFS) ---------- */
/* Data is lazy-loaded so visitors never download it while the flag is off.
   Only named entries are shown: the table also holds ~880 unnamed internal
   effects. kind comes from the table's BuffType; most named status effects
   are BuffType 0 there, shown honestly as "status" rather than guessed. */
function BuffSection() {
  const [buffs, setBuffs] = useState(null)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [popup, setPopup] = useState(null)
  const sectionRef = useRef(null)
  useEffect(() => {
    let live = true
    const load = () =>
      import('./data/buffs.json').then((m) => {
        if (live) setBuffs(visibleBuffs(m.default.buffs))
      })
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      load()
      return () => {
        live = false
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          load()
        }
      },
      { rootMargin: '600px' }
    )
    io.observe(el)
    return () => {
      live = false
      io.disconnect()
    }
  }, [])
  /* Merge same-name entries into one card (the table keeps separate ids per
     Lumi family and per effect tier, e.g. three "Capricorn Gleam I" rows);
     every distinct effect text is kept as its own line on the card */
  const all = (() => {
    const byName = new Map()
    ;(buffs || [])
      .filter((x) => x.name_en)
      .forEach((x) => {
        const prev = byName.get(x.name_en)
        if (!prev) {
          byName.set(x.name_en, {
            ...x,
            owners: [...(x.owners || [])],
            desList: x.des_en ? [x.des_en] : [],
          })
          return
        }
        prev.owners = [...prev.owners, ...(x.owners || [])]
        if (x.des_en && !prev.desList.includes(x.des_en)) prev.desList.push(x.des_en)
        if (prev.kind === 'unknown' && x.kind !== 'unknown') prev.kind = x.kind
      })
    return [...byName.values()]
  })()
  const cleanDes = trimRawFloats
  const PARAM_TEXT = {
    Bauble: (t) => t.replace('{0}', '1').replace('{1}', '1').replace('{2}', '20'),
    'Candy Cane': (t) => t.replace('{0}', '1').replace('{1}', '1').replace('{2}', '5'),
  }
  const applies = (x) => (x.owners || []).filter((o) => o.relation === 'applies')
  const reduces = (x) => (x.owners || []).filter((o) => o.relation === 'reduces')
  const distinctLumi = (owners) => new Set(owners.map((o) => o.lumi_id)).size
  const list = all
    .filter((x) => !kind || x.kind === kind)
    .filter(
      (x) =>
        !q.trim() ||
        x.name_en.toLowerCase().includes(q.trim().toLowerCase()) ||
        x.desList.some((d) => d.toLowerCase().includes(q.trim().toLowerCase()))
    )
    .sort(
      (x, y) =>
        distinctLumi(applies(y)) - distinctLumi(applies(x)) ||
        x.name_en.localeCompare(y.name_en)
    )
  const count = (k) => all.filter((x) => x.kind === k).length
  const ownerChips = (owners, title) => {
    const seen = new Set()
    const dedup = owners.filter((o) => {
      const k = `${o.lumi_id}:${o.skill_name_en}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    const shown = dedup.slice(0, 10)
    return (
      <>
        <div className="buffowners">
          {shown.map((o, i) => (
            <a
              key={`${o.lumi_id}-${i}`}
              className="buff-owner"
              href={lumiHref(o.lumi_id)}
             
              rel="noopener noreferrer"
              title={`${o.lumi_name} — ${o.skill_name_en}`}
            >
              <img src={asset(`avatar/${o.lumi_id}.webp`)} alt="" loading="lazy" />
              <span>
                <b>{o.lumi_name}</b>
                <span>{o.skill_name_en}</span>
              </span>
            </a>
          ))}
        </div>
        {dedup.length > 10 && (
          <button
            type="button"
            className="buffmore"
            onClick={() => setPopup({ title, owners: dedup })}
          >
            {`Show all ${dedup.length}`}
          </button>
        )}
      </>
    )
  }
  return (
    <section className="block" id="buffs" aria-label="Buffs and debuffs" ref={sectionRef}>
      <div className="sec-head">
        <h2>Buffs &amp; Debuffs</h2>
        <p className="sub">
          Every named buff, debuff and status effect in the game data — what it does, and which
          Lumi apply it through their skills, taken from the game's own effect tables.
        </p>
      </div>
      <div className="toolbar">
        <div className="searchrow">
          <label className="searchbox">
            <MagnifierIcon />
            <input
              type="search"
              placeholder="Search a buff or debuff… (e.g. Burn, Frostbite, ATK UP)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search buffs and debuffs"
            />
          </label>
        </div>
        <div className="chips" role="group" aria-label="Filter by kind" style={{ marginTop: 12 }}>
          <button type="button" className="chip" aria-pressed={kind === ''} onClick={() => setKind('')}>
            All ({all.length})
          </button>
          <button type="button" className="chip" aria-pressed={kind === 'buff'} onClick={() => setKind('buff')}>
            Buffs ({count('buff')})
          </button>
          <button type="button" className="chip" aria-pressed={kind === 'debuff'} onClick={() => setKind('debuff')}>
            Debuffs ({count('debuff')})
          </button>
          <button type="button" className="chip" aria-pressed={kind === 'mark'} onClick={() => setKind('mark')}>
            Marks ({count('mark')})
          </button>
          <button type="button" className="chip" aria-pressed={kind === 'unknown'} onClick={() => setKind('unknown')}>
            Status effects ({count('unknown')})
          </button>
        </div>
        <p className="resultline">
          <span>
            {buffs === null ? 'Loading…' : `${list.length} shown, most owners first`}
          </span>
        </p>
      </div>
      {buffs !== null && list.length === 0 ? (
        <div className="empty">No buffs or debuffs match your search.</div>
      ) : (
        <div className="buffgrid">
          {list.map((x) => {
            const app = applies(x)
            const red = reduces(x)
            return (
              <article key={x.id + x.name_en} className="buffcard">
                <div className="buffhead">
                  {x.icon ? (
                    <img
                      className="buff-icon"
                      src={asset(`buff_icon/${x.icon}.webp`)}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                    />
                  ) : null}
                  <b>{x.name_en}</b>
                  <span className={`badge buffkind ${x.kind}`}>
                    {x.kind === 'unknown' ? 'status' : x.kind}
                  </span>
                </div>
                {x.desList.map((d, i) => (
                  <p key={i} className="buffdes">
                    {cleanDes(cleanTargetText(PARAM_TEXT[x.name_en] ? PARAM_TEXT[x.name_en](d) : d))}
                  </p>
                ))}
                <p className="buffowners-label">
                  {app.length
                    ? `Applied by ${distinctLumi(app)} Lumi`
                    : 'No Lumi skill applies this'}
                </p>
                {app.length > 0 && ownerChips(app, `${x.name_en} — applied by`)}
                {red.length > 0 && (
                  <>
                    <p className="buffowners-label">Reduced / removed by {distinctLumi(red)} Lumi</p>
                    {ownerChips(red, `${x.name_en} — reduced / removed by`)}
                  </>
                )}
              </article>
            )
          })}
        </div>
      )}
      {popup && (
        <div className="overlay open" onClick={(e) => { if (e.target === e.currentTarget) setPopup(null) }}>
          <div className="sheet buff-popup" role="dialog" aria-modal="true" aria-label={popup.title}>
            <div className="sheethead">
              <div>
                <h2 style={{ fontSize: 24 }}>{popup.title}</h2>
                <p className="sub2">{popup.owners.length} Lumi</p>
              </div>
              <button className="closebtn" type="button" onClick={() => setPopup(null)} aria-label="Close">✕</button>
            </div>
            <div className="sheetbody buff-popup-body">
              <div className="buffowners">
                {popup.owners.map((o, i) => (
                  <a key={`${o.lumi_id}-${i}`} className="buff-owner" href={lumiHref(o.lumi_id)} title={`${o.lumi_name} — ${o.skill_name_en}`}>
                    <img src={asset(`avatar/${o.lumi_id}.webp`)} alt="" loading="lazy" />
                    <span><b>{o.lumi_name}</b><span>{o.skill_name_en}</span></span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

const GUIDES = [
  {
    cat: 'Events',
    title: 'Star Wish Festival Guide',
    teaser: 'Dec 18 – ~Jan 15: two phases, the Star Bell shop, and how much Rainbow farming Gifrrel takes.',
    body: '<p>The Star Wish Festival (Christmas event) runs <b>28 days, from Dec 18 to around Jan 15</b>, in two phases. Dates are from the game tables, which carry no server timezone, so exact start times may differ by region.</p>\n<h3>Phase 1 — Light It Up (from Dec 18)</h3>\n<ul>\n<li><b>Sleigh Parade</b> gives <b>Star Socks</b>, capped at <b>300/day</b>.</li>\n<li><b>Co-op quests:</b> 5 tasks/day, <b>100 Star Socks</b> each, plus a <b>+50 bonus per task</b> if your partner also completes it. Pick your partner carefully — after claiming the Star Wish Tree gift, you cannot change teams.</li>\n<li><b>Team Star Sock rewards:</b> 1,000 = Star Wish Hat · 3,000 = Energy ×1,000 · 5,000 = Universal Starcore · 10,000 = Star Crystal Orb (furniture).</li>\n<li><b>Prism Mirror pool swap:</b> the Christmas Starcolor enters the regular Prism Mirror pool at <b>1%</b> (the 12 common colors drop to 7.462% each; three colors sit at 2.487%; the Rare and Season 2 colors stay at 1%). Save your Prism Mirrors until Dec 18 if you want a shot at the Christmas color.</li>\n<li>Some co-op tasks ask you to spend Energy (up to 15,000), so do not burn it all the day before.</li>\n</ul>\n<h3>Phase 2 — Operation Gifts (from Dec 25, until ~Jan 15)</h3>\n<ul>\n<li>The <b>Star Bell shop</b> opens (list below).</li>\n<li>The sleigh now gives <b>Star Bells</b>, capped at <b>300/day</b>, and the shop has a <b>free 50 Star Bell claim once per day</b>.</li>\n<li>The main free source of Star Bells is <b>catching Rainbow Lumi on the Starsnow map: 500 Bells each</b>. Eligible Lumi include the Christmas set (Snowbun, Giftrab, Socklette, Pinehawk, Berrihorn, Pinehorn, Gingerbread Man/Men) and Unicorn, Merridoo, Zoricate, Zorrat, Gooscle, Cryolime and Icitle.</li>\n</ul>\n<h3>Star Bell shop</h3>\n<table class="guide-table"><thead><tr><th>Item</th><th>Price (Bells)</th><th>Limit</th></tr></thead><tbody>\n<tr><td>Gifrrel</td><td>25,000</td><td>1</td></tr>\n<tr><td>Gifrrel Starcore</td><td>8,000</td><td>4</td></tr>\n<tr><td>Star Wish Prism Mirror (guaranteed Christmas Starcolor)</td><td>15,000</td><td>3</td></tr>\n<tr><td>Lupilfer Mask</td><td>10,000</td><td>1</td></tr>\n<tr><td>Star Wish Hat</td><td>1,000</td><td>2</td></tr>\n<tr><td>Starbell Town (9-piece furniture set)</td><td>2,000</td><td>1</td></tr>\n<tr><td>Outfit Set (Snow-white Beard + Star Wish Hat)</td><td>1,000</td><td>1</td></tr>\n<tr><td>Training Course Star Wish – Battle</td><td>500</td><td>1</td></tr>\n<tr><td>Training Course Star Wish – Work</td><td>500</td><td>1</td></tr>\n<tr><td>Lumelite – Gifrrel</td><td>200</td><td>30</td></tr>\n<tr><td>Lumelite ×10 packs (Giftrab, Pinehawk, Snowbun, Socklette, Berrihorn, Gingerbread Man)</td><td>500/pack</td><td>3/pack</td></tr>\n<tr><td>Energy ×1</td><td>10</td><td>unlimited</td></tr>\n<tr><td>Free Star Bell claim</td><td>0</td><td>1/day</td></tr>\n</tbody></table>\n<p>Buying out everything except Energy costs <b>133,000 Bells</b> in total.</p>\n<p><b>Gifrrel and Lupilfer are the same Lumi in two forms.</b> Gifrrel (Fire/Ice) is the base form sold in the shop; the <b>Lupilfer Mask</b> is its accessory and changes it into Lupilfer (Ice) with a different skill. That is why the shop sells Gifrrel and the mask separately, and Lupilfer itself is not sold there.</p>\n<h3>How much Rainbow farming do you need?</h3>\n<p>Sleigh (300/day) + free claim (50/day) over the ~21 days of Phase 2 gives about <b>7,350 Bells</b> — not enough for Gifrrel alone. The rest has to come from Rainbow catches at 500 Bells each:</p>\n<table class="guide-table"><thead><tr><th>Goal</th><th>Total Bells</th><th>Rainbow catches*</th><th>Per day</th></tr></thead><tbody>\n<tr><td>Gifrrel</td><td>25,000</td><td>36</td><td>~1.7</td></tr>\n<tr><td>Gifrrel + Lupilfer Mask</td><td>35,000</td><td>56</td><td>~2.7</td></tr>\n<tr><td>Gifrrel + Mask + 1 Star Wish Prism Mirror</td><td>50,000</td><td>86</td><td>~4.1</td></tr>\n<tr><td>Full shop buyout (except Energy)</td><td>133,000</td><td>252</td><td>~12.0</td></tr>\n</tbody></table>\n<p>*Assuming you collect the full sleigh cap and free claim every day of Phase 2. Boss Challenge rewards may add Bells on top, but that part is unconfirmed in the data.</p>\n<h3>Boss Challenge rounds</h3>\n<p>Rounds start Dec 22, 25, 28, 31 and Jan 3, 6: Lupilfer (Dec 22, 28, Jan 6), Fruflare (Dec 25), Battlantis (Dec 31), Rimedeer (Jan 3). In the tables, only Gifrrel carries a festival score multiplier.</p>\n<p><i>Compiled from the extracted Lumi Master game data. Dates and prices can still change server-side before each phase opens.</i></p>',
  },
  {
    cat: 'Events',
    title: 'Gotcha! Super Idol Collab Guide',
    teaser: 'Dec 18 – Jan 14: how to get [Super Idol], the free Prism Mirror, and whether it is worth it.',
    body: '<p>The Gotcha! Super Idol Collab runs from <b>Dec 18, 2026 to Jan 14, 2027 at 23:59 (UTC+8)</b>, alongside the Star Wish Festival. It brings the limited Lumi <b>[Super Idol]</b> (Water), already listed in LumiDex.</p>\n<h3>How to get [Super Idol]</h3>\n<ul>\n<li><b>[Super Idol] itself</b> comes from the <b>Starlit Journal</b>, the paid unlock of the Collab Pass "Idol Journey". The Journal also includes the limited outfit <b>[Stay Hot]</b>.</li>\n<li><b>Free Collab Pass rewards:</b> spend Energy to level up the pass and claim free rewards at certain levels, including the <b>[Super Idol] dance emote</b> and <b>[Super Idol] avatar frame</b>.</li>\n<li><b>Free Prism Mirror:</b> join the "Burning Passion" sign-in event and log in for <b>seven days</b> to receive a <b>Prism Mirror</b> for free. Do not miss days — the collab window closes Jan 14.</li>\n</ul>\n<h3>Is [Super Idol] worth it?</h3>\n<p>[Super Idol] is a <b>Work</b> Lumi (Work 76–132) with the home passive <b>Tour: Expedition Coin Yield +35%</b>, so its value is resource gathering rather than battle (max BST 208, Water type, weak to Grass and Lighting). If you run expeditions daily, the +35% coin yield is the reason to get it; for battle teams, look elsewhere.</p>\n<h3>Quick checklist</h3>\n<ol>\n<li>Sign in daily for seven days — free Prism Mirror.</li>\n<li>Spend Energy as usual to level the Collab Pass for the free emote and avatar frame.</li>\n<li>Only unlock the Starlit Journal if you want [Super Idol] itself (and the [Stay Hot] outfit) — that is the paid part.</li>\n<li>Everything ends <b>Jan 14, 2027, 23:59 UTC+8</b>.</li>\n</ol>\n<p><i>Compiled from the official Bilibili Games announcement (Dec 18, 2026) and the extracted game data in LumiDex.</i></p>',
  },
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
    body: '<p>Every Lumi in the game data carries the same skill structure:</p><ul><li><b>Basic Attack</b> — the normal attack. In the game table it has no name or description, only a Power value.</li><li><b>Active skill</b> — the Lumi\'s signature skill (one).</li><li><b>Pools 1, 2 and 3</b> — groups of skills the Lumi can learn, usually two skills per pool.</li><li><b>Battle passive</b> — a passive that works in battle (294 Lumi have one).</li><li><b>Home passive</b> — a production bonus at Home, such as Blessing, Crafting or Farming speed +30–45% (all 71 Genius: Work Lumi have one).</li></ul><p>In every skill table, <b>Power</b> and <b>Cost</b> are separate columns. Power is the first value of the game table\'s <i>SkillPowerList</i>. Cost is decoded from <i>SkillCost</i> the way the game shows it: energy skills cost SP (the table stores ten times the shown value, so 50 in the table is 5 SP), while Exertion skills cost a percent of Max HP instead. A dash means the skill has no Power or Cost. Stats are shown as min–max ranges exactly as in the data, and BST is the max stat total. The <b>Work</b> stat is the Lumi\'s home production stat (not part of BST), shown with its work ability and level where it has one.</p>',
  },
  {
    cat: 'Battle Strategies',
    title: 'Official Teams vs Computed Suggestions',
    teaser: 'Which recommendations come from the game, and which the wiki computes.',
    body: '<p>This wiki keeps two things strictly separate:</p><ul><li><b>Official recommended teams</b> — from the game\'s own <i>LumiRecommendedTeam</i> table. 197 Lumi each have exactly 3 teams: the Lumi itself + 2 partners, a chosen skill for each member, and 1 trainer skill (Shield, Healing, Inspire, Purify or Exert).</li><li><b>Weakness cover partners</b> — for the 169 Lumi with no official team, the wiki computes partners whose element is super effective (1.6×) against the elements that threaten that Lumi, so they can threaten its counters back. These are <b>computed suggestions</b>, always labelled as such, and are not official game data.</li></ul><p>When in doubt, prefer the official team — it is the lineup the game itself provides.</p>',
  },
  {
    cat: 'Home & Management',
    title: 'Genius: Battle and Work',
    teaser: 'Two innate talents that split Lumi between the arena and Home.',
    body: '<p>The <b>Genius</b> field in the game data splits all 364 Lumi into two clean groups:</p><ul><li><b>Genius: Battle</b> — 293 Lumi. Almost all of them (292) have a battle passive, and none of them has a home passive.</li><li><b>Genius: Work</b> — 71 Lumi. All of them have a home passive (bonuses to blessing, crafting, farming, mining and similar production speeds) and none has a battle passive.</li></ul><p>So when assigning Lumi to work at Home, filter the LumiDex by <b>Genius: Work</b> and read each home passive — that is where its production bonus is written, exactly as in the game data.</p>',
  },
]

const guideSlug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function GuidesSection({ teaser = false, slug = null }) {
  const g = slug ? GUIDES.find((gd) => guideSlug(gd.title) === slug) : null
  if (slug && g) {
    return (
      <section className="block guide-page" aria-label={g.title}>
        <a className="back-btn" href="#/guides" style={{ display: 'inline-block', textDecoration: 'none' }}>
          ← All guides
        </a>
        <div className="guide-card">
          <div className="sec-head">
            <span className="cat">{g.cat}</span>
            <h2>{g.title}</h2>
            <p className="sub">{g.teaser}</p>
          </div>
          <article className="guide-body" dangerouslySetInnerHTML={{ __html: g.body }} />
          <p className="note">
          Last updated: follows the extracted game data, version 2.0.0. Related: see the{' '}
          <a href="#/types">Type Chart</a> page and the <a href="#/teams">Official Teams</a> page.
          </p>
        </div>
      </section>
    )
  }
  return (
    <section className="block" id="guides" aria-label="Guides and articles">
      <div className="sec-head">
        <h2>Guides &amp; Articles</h2>
        <p className="sub">
          Battle basics drawn only from the extracted game data — the type chart, skills, official
          teams and passives. No invented mechanics.
        </p>
      </div>
      <div className="guides">
        {GUIDES.map((gd) => (
          <a key={gd.title} className="gcard" href={`#/guides/${guideSlug(gd.title)}`}>
            <span className="cat">{gd.cat}</span>
            <b>{gd.title}</b>
            <p>{gd.teaser}</p>
          </a>
        ))}
      </div>
      {teaser && <ViewMore href="#/guides">View all guides</ViewMore>}
    </section>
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
            <a className="btn kofi" href={KOFI_URL}>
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
/* Standalone pages opened in a new tab from the nav, so the front page
   stays short: #/lumidex, #/types, #/teams, #/compare, #/buffs, #/guides */
function parsePage() {
  const m = window.location.hash.match(/#\/(lumidex|types|teams|compare|buffs|guides)(?:\/|\?|$)/)
  return m ? m[1] : null
}
function parseDexParams() {
  const q = window.location.hash.split('?')[1] || ''
  const params = new URLSearchParams(q)
  return { initialQ: params.get('q') || '', initialElement: params.get('element') || '' }
}
function parseCompareHash() {
  const m = window.location.hash.match(/#\/compare\/(\d+)\/(\d+)/)
  if (!m) return null
  const ids = [Number(m[1]), Number(m[2])]
  return ids.every((id) => byId.has(id)) ? ids : null
}
const DEFAULT_COMPARE = [...LUMI]
  .sort((a, b) => b.bst_max - a.bst_max || a.pokedex_id - b.pokedex_id || a.id - b.id)
  .slice(0, 2)
  .map((l) => l.id)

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



/* ---------- front-page teasers: explanation + examples + View more ---------- */
function ViewMore({ href, children }) {
  return (
    <p className="viewmore">
      <a className="btn ghost" href={href}>
        {children} →
      </a>
    </p>
  )
}

function DexTeaser() {
  /* A varied taste: the mascot, a Christmas limited, a Halloween Lumi,
     a collaboration Lumi, the top Work Lumi and a top battler */
  const pick = (name) => LUMI.find((l) => l.name_en === name)
  const examples = ['Capy', 'Gifrrel', 'Headless Knight', 'Koi Sharkitty', 'Garwing', 'Glacirin', 'Lupilfer', 'Super Idol']
    .map(pick)
    .filter(Boolean)
  return (
    <section className="block" id="lumidex" aria-label="LumiDex">
      <div className="sec-head">
        <h2>LumiDex — All Lumi</h2>
        <p className="sub">
          The complete collection: all {LUMI.length} Lumi from Lumi Master 2.0.0 with their real
          in-game artwork, stats, skills, evolution and how to obtain each one. Filter by element,
          rarity, series — Main, Season 1, Season 2, events and collaborations — or sort by BST,
          Attack or Work.
        </p>
      </div>
      <div className="grid">
        {examples.map((l) => (
          <LumiCard key={l.id} lumi={l} />
        ))}
      </div>
      <ViewMore href="#/lumidex">View all {LUMI.length} Lumi</ViewMore>
    </section>
  )
}

function TypesTeaser() {
  const names = ['Fire', 'Water', 'Grass', 'Lighting', 'Ice', 'Dragon']
  return (
    <section className="block" id="types" aria-label="Type chart">
      <div className="sec-head">
        <h2>Type Chart — 17 Elements</h2>
        <p className="sub">
          From the game's own <i>LumiTypeCounter</i> table, an attack has only three possible
          results: super effective <b>1.6×</b>, normal <b>1.0×</b>, or resisted <b>0.625×</b>.
          There is no immunity (0×) in this chart. A corner of it:
        </p>
      </div>
      <div className="chart-wrap minichart">
        <table className="chart" aria-label="Type chart preview">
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
                      {v === 1.6 ? 'SE' : v === 0.625 ? 'R' : 'N'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ViewMore href="#/types">View the full type chart</ViewMore>
    </section>
  )
}

function TeamsTeaser() {
  const example = TEAM_LUMI[0]
  return (
    <section className="block" id="teams" aria-label="Official recommended teams">
      <div className="sec-head">
        <h2>Official Recommended Teams</h2>
        <p className="sub">
          The game's own <i>LumiRecommendedTeam</i> data: <b>{TEAM_LUMI.length} Lumi</b> each
          have <b>3 official teams</b> ({data.meta?.official_teams_total || 591} teams in total)
          — the Lumi itself, two partners, a chosen skill for each member, and one trainer skill.
        </p>
      </div>
      {example && (
        <>
          <h3 style={{ fontSize: 19, margin: '4px 0 4px' }}>
            {example.name_en}'s three official teams
          </h3>
          <div className="teamgrid teams-grid">
            {example.teams.map((t, i) => (
              <TeamCard key={t.team_id} lumi={example} team={t} index={i} />
            ))}
          </div>
        </>
      )}
      <ViewMore href="#/teams">View all official teams</ViewMore>
    </section>
  )
}

function CompareTeaser() {
  const [a, b] = DEFAULT_COMPARE.map((id) => byId.get(id))
  return (
    <section className="block" id="compare" aria-label="Compare two Lumi">
      <div className="sec-head">
        <h2>Compare Lumi</h2>
        <p className="sub">
          Put any two Lumi side by side — stats, Work, elements, weaknesses, skills, evolution and
          official teams — and share the comparison with a link. For example,{' '}
          <b>{a.name_en}</b> (BST {a.bst_max}) against <b>{b.name_en}</b> (BST {b.bst_max}):
        </p>
      </div>
      <div className="vs-wrap">
        <LumiCard lumi={a} />
        <span className="vs-badge" aria-hidden="true">VS</span>
        <LumiCard lumi={b} />
      </div>
      <p className="note" style={{ marginTop: 12, textAlign: 'center' }}>
        {a.name_en}'s {a.types.map(displayEl).join('/')} attacks hit {b.name_en} for{' '}
        <b>{fmtMult(Math.max(...a.types.map((t) => matchupMult(t, b))))}</b>; {b.name_en}'s{' '}
        {b.types.map(displayEl).join('/')} attacks hit back for{' '}
        <b>{fmtMult(Math.max(...b.types.map((t) => matchupMult(t, a))))}</b>.
      </p>
      <ViewMore href={`#/compare/${a.id}/${b.id}`}>Compare Lumi</ViewMore>
    </section>
  )
}

function BuffsTeaser() {
  const [top, setTop] = useState(null)
  const ref = useRef(null)
  useEffect(() => {
    let live = true
    const load = () =>
      import('./data/buffs.json').then((m) => {
        if (!live) return
        const byName = new Map()
        ;visibleBuffs(m.default.buffs)
          .filter((x) => x.name_en)
          .forEach((x) => {
            const prev = byName.get(x.name_en)
            if (!prev) byName.set(x.name_en, { ...x, owners: [...(x.owners || [])] })
            else {
              prev.owners = [...prev.owners, ...(x.owners || [])]
              if (!prev.des_en && x.des_en) prev.des_en = x.des_en
            }
          })
        const distinct = (x) =>
          new Set(x.owners.filter((o) => o.relation === 'applies').map((o) => o.lumi_id)).size
        setTop(
          [...byName.values()]
            .map((x) => ({ ...x, n: distinct(x) }))
            .sort((x, y) => y.n - x.n)
            .slice(0, 4)
        )
      })
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      load()
      return () => {
        live = false
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          load()
        }
      },
      { rootMargin: '600px' }
    )
    io.observe(el)
    return () => {
      live = false
      io.disconnect()
    }
  }, [])
  return (
    <section className="block" id="buffs" aria-label="Buffs and debuffs" ref={ref}>
      <div className="sec-head">
        <h2>Buffs &amp; Debuffs</h2>
        <p className="sub">
          Every named buff, debuff and status effect in the game data — what it does, and which
          Lumi apply it through their skills, taken from the game's own effect tables. The most
          common ones:
        </p>
      </div>
      {top && (
        <div className="buffteaser">
          {top.map((x) => (
            <a key={x.name_en} className="buffmini" href="#/buffs">
              {x.icon && <img src={asset(`buff_icon/${x.icon}.webp`)} alt="" loading="lazy" />}
              <span>
                <b>{x.name_en}</b>
                <small>{x.n} Lumi apply it</small>
                {x.des_en && <p>{trimRawFloats(x.des_en)}</p>}
              </span>
            </a>
          ))}
        </div>
      )}
      <ViewMore href="#/buffs">View all buffs &amp; debuffs</ViewMore>
    </section>
  )
}

/* ---------- full LumiDex page (#/lumidex, opened in a new tab) ---------- */
function DexSection({ initialQ = '', initialElement = '' }) {
  const [search, setSearch] = useState(initialQ)
  const [elementFilter, setElementFilter] = useState(initialElement)
  const [rarityFilter, setRarityFilter] = useState('')
  const [seriesFilter, setSeriesFilter] = useState('')
  const [flags, setFlags] = useState({})
  const [sort, setSort] = useState('dex')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [shown, setShown] = useState(PAGE)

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
      if (flags.limited && !l.rarity?.limited_edition) return false
      if (seriesFilter) {
        const tag = l.rarity?.tag || ''
        const match =
          seriesFilter === 'Main'
            ? tag === 'Standard'
            : seriesFilter === 'Collaboration'
              ? tag.startsWith('Collaboration')
              : tag === seriesFilter
        if (!match) return false
      }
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
    else if (sort === 'work') sorted.sort((a, b) => (b.work?.[1] || 0) - (a.work?.[1] || 0))
    else if (sort === 'id') sorted.sort((a, b) => a.id - b.id)
    else sorted.sort((a, b) => a.pokedex_id - b.pokedex_id || a.id - b.id)
    return sorted
  }, [search, elementFilter, rarityFilter, seriesFilter, flags, sort])

  const shownList = filtered.slice(0, shown)
  const resultText =
    `Showing ${Math.min(shown, filtered.length)} of ${filtered.length} matching Lumi (${LUMI.length} total)` +
    (elementFilter ? ` · element ${displayEl(elementFilter)}` : '') +
    (rarityFilter ? ` · rarity ${qlabel(rarityFilter)}` : '') +
    (seriesFilter ? ` · series ${displayTag(seriesFilter)}` : '') +
    (search.trim() ? ` · search "${search.trim()}"` : '')

  const pickElement = (name) => {
    setElementFilter(name)
    setShown(PAGE)
    setFiltersOpen(false)
  }
  const toggleFlag = (f) => {
    setFlags((prev) => ({ ...prev, [f]: !prev[f] }))
    setShown(PAGE)
  }
  const clearFilters = () => {
    setSearch('')
    setElementFilter('')
    setRarityFilter('')
    setSeriesFilter('')
    setFlags({})
    setSort('dex')
    setShown(PAGE)
  }

  return (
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
            <option value="work">Sort: Highest Work</option>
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
          <div className="chips" role="group" aria-label="Filter by series">
            <span className="lbl">Series</span>
            <select
              className="sortsel"
              value={seriesFilter}
              onChange={(e) => {
                setSeriesFilter(e.target.value)
                setShown(PAGE)
              }}
              aria-label="Filter by series"
            >
              <option value="">All series</option>
              <option value="Main">Main</option>
              <option value="Season 1">Season 1</option>
              <option value="Season 2">Season 2</option>
              <option value="Act 1">Halloween Event</option>
              <option value="Act 2">Christmas Event</option>
              <option value="Collaboration 1">{displayTag('Collaboration 1')}</option>
              <option value="Collaboration 2">{displayTag('Collaboration 2')}</option>
              <option value="Collaboration 3">{displayTag('Collaboration 3')}</option>
              <option value="Collaboration 4">{displayTag('Collaboration 4')}</option>
              <option value="Collaboration 5">{displayTag('Collaboration 5')}</option>
              <option value="Collaboration 6">{displayTag('Collaboration 6')}</option>
              <option value="Collaboration 7">{displayTag('Collaboration 7')}</option>
            </select>
          </div>
          <div className="chips chips-stack" role="group" aria-label="More filters">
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
            <button type="button" className="chip" aria-pressed={!!flags.limited} onClick={() => toggleFlag('limited')}>
              Limited Edition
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
                <LumiCard key={l.id} lumi={l} />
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
  )
}

export default function App() {
  const [dusk, setDusk] = useState(false)
  const [detailId, setDetailId] = useState(parseHash)
  const [page, setPage] = useState(parsePage)
  const [, setHashTick] = useState(0)
  const [compareIds, setCompareIds] = useState(() => parseCompareHash() || DEFAULT_COMPARE)
  const [welcomeQ, setWelcomeQ] = useState('')

  useEffect(() => {
    const onHash = () => {
      const cmp = parseCompareHash()
      if (cmp) setCompareIds(cmp)
      setPage(parsePage())
      setDetailId(parseHash())
      setHashTick((t) => t + 1)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  /* Analytics (GA4): send a page_view with a virtual path whenever a Lumi
     detail page is opened, so GA4 can report per-Lumi popularity. The list
     pageview is already covered by the gtag config's initial page_view. */
  useEffect(() => {
    if (typeof window.gtag !== 'function') return
    if (detailId) {
      const lumi = byId.get(detailId)
      window.gtag('event', 'page_view', {
        page_path: `/lumidex/lumi/${detailId}`,
        page_title: lumi ? `${lumi.name_en} — LumiDex` : 'LumiDex',
      })
    } else if (page) {
      window.gtag('event', 'page_view', {
        page_path: `/lumidex/${page}`,
        page_title: `${page[0].toUpperCase()}${page.slice(1)} — LumiDex`,
      })
    }
  }, [detailId, page])

  const goList = () => {
    window.location.hash = ''
    setDetailId(null)
    setPage(null)
  }
  const changeCompare = (ids) => {
    setCompareIds(ids)
    /* Shareable link without a hashchange/scroll jump */
    window.history.replaceState(null, '', `#/compare/${ids[0]}/${ids[1]}`)
  }
  const compareFromDetail = (id) => {
    const other = compareIds[1] === id ? compareIds[0] : compareIds[1]
    window.open(`#/compare/${id}/${other}`, '_blank', 'noopener')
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
            <a href="#/lumidex">
              LumiDex
            </a>
            <a href="#/types">
              Type Chart
            </a>
            <a href="#/teams">
              Teams
            </a>
            <a href="#/compare">
              Compare
            </a>
            {SHOW_BUFFS && (
              <a href="#/buffs">
                Buffs
              </a>
            )}
            <a href="#/guides">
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
        <DetailView lumi={detailLumi} onBack={() => { window.location.hash = '#/lumidex' }} onCompare={compareFromDetail} />
      ) : page ? (
        <main className="page">
          {page === 'lumidex' && (
            <DexSection key={window.location.hash} {...parseDexParams()} />
          )}
          {page === 'types' && <TypeChart />}
          {page === 'teams' && <TeamsSection />}
          {page === 'compare' && <CompareSection ids={compareIds} onChange={changeCompare} />}
          {page === 'buffs' && SHOW_BUFFS && <BuffSection />}
          {page === 'guides' && <GuidesSection slug={(window.location.hash.match(/#\/guides\/([a-z0-9-]+)/) || [])[1] || null} />}
        </main>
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
                  const q = welcomeQ.trim()
                  window.open(q ? `#/lumidex?q=${encodeURIComponent(q)}` : '#/lumidex', '_blank', 'noopener')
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
                    onClick={() => window.open(`#/lumidex?element=${e.name}`, '_blank', 'noopener')}
                    title={`Filter the LumiDex by ${displayEl(e.name)}`}
                    aria-label={`Filter the LumiDex by ${displayEl(e.name)}`}
                  >
                    <ElIcon name={e.name} />
                  </button>
                ))}
              </div>
            </div>
            {CAPY && (
              <a
                className="welcome-art"
                style={tintStyle(CAPY, 42)}
                href={lumiHref(CAPY.id)}
               
                rel="noopener noreferrer"
                aria-label="Open the encyclopedia page for Capy in a new tab"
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
              </a>
            )}
          </header>

          <section className="block" id="featured" style={{ marginTop: 40 }} aria-label="Featured Lumi">
            <div className="sec-head">
              <h2>Featured Lumi</h2>
              <p className="sub">
                The eight Lumi with the highest max stat total (BST) in the game data — collectible
                cards to start your exploration. Click any card to open its encyclopedia page in a
                new tab.
              </p>
            </div>
            <div className="grid">
              {featured.map((l) => (
                <LumiCard key={l.id} lumi={l} />
              ))}
            </div>
          </section>

          <DexTeaser />
          <TypesTeaser />
          <TeamsTeaser />
          <CompareTeaser />
          {SHOW_BUFFS && <BuffsTeaser />}
          <GuidesSection teaser />
          <SupportSection />
        </main>
      )}

      <footer>
        <p>Unofficial fan wiki for Lumi Master, built from in-game data.</p>
      </footer>
    </div>
  )
}
