// Real-time 0 ms lighting & tone-mapping tuner (toggle with U or #dev).
// Persists adjustments to localStorage.shipaiTune and copies JSON on demand.
const STORE_KEY = 'shipaiTune'
const GROUPS = [
  {
    title: '色调',
    items: [
      { vec: 'uTone', c: 'x', label: '曝光', min: 0.4, max: 2.2, step: 0.02, def: 1.2 },
      { vec: 'uTone', c: 'y', label: '暗部柔化', min: 0, max: 1, step: 0.02, def: 0.76 },
      { vec: 'uTone', c: 'z', label: '对比度', min: 0.6, max: 1.6, step: 0.02, def: 1.02 },
      { vec: 'uTone', c: 'w', label: '饱和度', min: 0, max: 1.8, step: 0.02, def: 0.92 },
    ],
  },
  {
    title: '全局光照',
    items: [
      { vec: 'uGiA', c: 'x', label: '天光 GI', min: 0, max: 2.0, step: 0.02, def: 0.3 },
      { vec: 'uGiA', c: 'y', label: '暗部底托', min: 0, max: 0.2, step: 0.004, def: 0.104 },
      { vec: 'uGiA', c: 'z', label: '夜晚天光', min: 0.05, max: 0.8, step: 0.01, def: 0.19 },
      { vec: 'uGiA', c: 'w', label: '雨天天光', min: 0.2, max: 1.2, step: 0.02, def: 0.52 },
    ],
  },
  {
    title: '室内灯与立体感',
    items: [
      { vec: 'uGiB', c: 'x', label: '室内灯倍率', min: 0, max: 3.5, step: 0.05, def: 1.45 },
      { vec: 'uGiB', c: 'y', label: '灯光外推(m)', min: 0, max: 1.4, step: 0.02, def: 1.14 },
      { vec: 'uGiB', c: 'z', label: '方向强度', min: 0, max: 1.2, step: 0.02, def: 0.68 },
      { vec: 'uGiB', c: 'w', label: '背光下限', min: 0.3, max: 1.0, step: 0.02, def: 0.58 },
    ],
  },
]

const ALL = GROUPS.flatMap(g => g.items)

export function initTunePanel(lightField) {
  const apply = (item, val) => {
    const n = Number(val)
    if (!Number.isFinite(n)) return
    lightField[item.vec].value[item.c] = n
  }
  const snapshot = () => {
    const out = {}
    for (const item of ALL) {
      out[item.vec + '.' + item.c] = Number(lightField[item.vec].value[item.c].toFixed(4))
    }
    return out
  }
  const save = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(snapshot())) } catch {}
  }

  // Restore saved tuning automatically on startup
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null')
    if (saved && typeof saved === 'object') {
      for (const item of ALL) {
        const k = item.vec + '.' + item.c
        if (k in saved) apply(item, saved[k])
      }
    }
  } catch {}

  const panel = document.createElement('div')
  panel.id = 'tunePanel'
  panel.hidden = !location.hash.includes('dev')
  panel.style.cssText = [
    'position:fixed', 'top:54px', 'right:12px', 'z-index:40', 'width:268px',
    'max-height:calc(100vh - 80px)', 'overflow:auto', 'padding:10px 12px',
    'border-radius:12px', 'background:rgba(14,24,29,0.88)', 'color:#edf4f5',
    'backdrop-filter:blur(10px)', 'border:1px solid rgba(255,255,255,0.14)',
    'font:12px/1.4 system-ui,"Microsoft YaHei",sans-serif', 'user-select:none',
    'box-shadow:0 10px 28px rgba(0,0,0,0.4)',
  ].join(';')

  const inputs = new Map()
  const readouts = new Map()

  const head = document.createElement('div')
  head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-weight:600;font-size:13px'
  head.innerHTML = '<span>实时调光 (0 ms)</span>'
  const closeBtn = document.createElement('button')
  closeBtn.textContent = '关闭 (U)'
  closeBtn.style.cssText = 'background:#243840;color:#d9edf0;border:0;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer'
  head.appendChild(closeBtn)
  panel.appendChild(head)

  for (const g of GROUPS) {
    const label = document.createElement('div')
    label.textContent = g.title
    label.style.cssText = 'margin:8px 0 4px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.1);color:#9cc7c2;font-size:11px;font-weight:600'
    panel.appendChild(label)

    for (const item of g.items) {
      const k = item.vec + '.' + item.c
      const row = document.createElement('div')
      row.style.cssText = 'display:grid;grid-template-columns:72px 1fr 38px;gap:6px;align-items:center;margin:3px 0'

      const name = document.createElement('span')
      name.textContent = item.label
      name.style.cssText = 'color:#d7e5e8;white-space:nowrap'

      const input = document.createElement('input')
      input.type = 'range'
      input.min = item.min
      input.max = item.max
      input.step = item.step
      input.value = lightField[item.vec].value[item.c]
      input.style.cssText = 'width:100%;accent-color:#45b59d;cursor:pointer'

      const val = document.createElement('span')
      val.textContent = Number(input.value).toFixed(item.step < 0.01 ? 3 : 2)
      val.style.cssText = 'text-align:right;font-variant-numeric:tabular-nums;color:#a8cfd0;font-size:11px'

      input.oninput = () => {
        apply(item, input.value)
        val.textContent = Number(input.value).toFixed(item.step < 0.01 ? 3 : 2)
        save()
      }

      inputs.set(k, input)
      readouts.set(k, val)
      row.append(name, input, val)
      panel.appendChild(row)
    }
  }

  const actions = document.createElement('div')
  actions.style.cssText = 'display:flex;gap:8px;margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1)'
  const btnStyle = 'flex:1;background:#1f5855;color:#fff;border:0;border-radius:7px;padding:5px 0;font-size:12px;cursor:pointer'
  const copyBtn = document.createElement('button')
  copyBtn.textContent = '复制参数'
  copyBtn.style.cssText = btnStyle
  copyBtn.onclick = async () => {
    const txt = JSON.stringify(snapshot(), null, 2)
    try {
      await navigator.clipboard.writeText(txt)
      copyBtn.textContent = '已复制'
    } catch {
      console.log('shipaiTune', txt)
      copyBtn.textContent = '已输出控制台'
    }
    setTimeout(() => { copyBtn.textContent = '复制参数' }, 1400)
  }

  const resetBtn = document.createElement('button')
  resetBtn.textContent = '重置'
  resetBtn.style.cssText = btnStyle + ';background:#38464c'
  resetBtn.onclick = () => {
    for (const item of ALL) {
      const k = item.vec + '.' + item.c
      apply(item, item.def)
      const inp = inputs.get(k)
      inp.value = item.def
      readouts.get(k).textContent = item.def.toFixed(item.step < 0.01 ? 3 : 2)
    }
    try { localStorage.removeItem(STORE_KEY) } catch {}
  }

  actions.append(copyBtn, resetBtn)
  panel.appendChild(actions)

  // Isolate panel interactions from camera/movement handlers
  for (const evt of ['pointerdown', 'mousedown', 'wheel', 'keydown']) {
    panel.addEventListener(evt, e => e.stopPropagation())
  }
  document.body.appendChild(panel)

  const open = () => { panel.hidden = false }
  const close = () => { panel.hidden = true }
  const toggle = () => { panel.hidden = !panel.hidden }
  closeBtn.onclick = close

  return { toggle, open, close, snapshot }
}
