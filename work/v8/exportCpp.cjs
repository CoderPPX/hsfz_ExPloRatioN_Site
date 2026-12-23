const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')

process.chdir(__dirname)
const outDir = path.resolve('cppExport')
fs.mkdirSync(path.join(outDir, 'textures'), { recursive: true })

function findChrome() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : [
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
      ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return undefined
}

;(async () => {
  const maps = {}
  for (const file of fs.readdirSync('webSurfaces').filter(f => f.endsWith('.webp'))) {
    // Privacy: never bake local heroFace portrait into C++ campus export
    if (file === 'heroFace.webp') continue
    maps[path.basename(file, '.webp')] = fs.readFileSync('webSurfaces/' + file).toString('base64')
  }

  const script = require('esbuild')
    .buildSync({ entryPoints: ['exportCpp.js'], bundle: true, write: false })
    .outputFiles[0].text
    .replace('__WEB_FINISHES__', () => JSON.stringify(JSON.stringify(maps)).slice(1, -1))

  const executablePath = findChrome()
  const launchOpts = { headless: true }
  if (executablePath) launchOpts.executablePath = executablePath
  else launchOpts.channel = 'chrome'

  const browser = await chromium.launch(launchOpts)
  try {
    const pg = await browser.newPage({ acceptDownloads: true })
    pg.on('console', m => {
      if (m.type() === 'error') console.error('[CHROME ERR]', m.text().slice(0, 200))
    })
    pg.on('pageerror', err => console.error('[PAGE ERR]', err))

    const downloads = []
    pg.on('download', dl => downloads.push(dl))

    await pg.exposeFunction('saveFile', (relPath, base64) => {
      const full = path.join(outDir, relPath)
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(full, Buffer.from(base64, 'base64'))
    })

    await pg.addScriptTag({ content: script })
    const result = await pg.evaluate(() => window.stageCpp())

    // Wait for all 5 binary downloads to settle
    const deadline = Date.now() + 120000
    while (downloads.length < 5 && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 100))
    }
    if (downloads.length < 5) {
      throw new Error(`Expected 5 binary downloads, got ${downloads.length}`)
    }
    for (const dl of downloads) {
      const name = dl.suggestedFilename()
      await dl.saveAs(path.join(outDir, name))
    }

    fs.writeFileSync(
      path.join(outDir, 'scene_manifest.json'),
      JSON.stringify(result.manifest)
    )
    fs.writeFileSync(
      path.join(outDir, 'CampusData.json'),
      JSON.stringify(result.gameplay, (k, v) => (typeof v === 'number' ? +v.toFixed(7) : v))
    )

    console.log('exportCpp complete:', result.manifest.counts)
    console.log('binary sizes:', result.manifest.sizes)
  } finally {
    await browser.close()
  }
})()
