import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const v8Dir = path.join(repoRoot, 'work', 'v8')
const exportDir = path.join(v8Dir, 'cppExport')
const cacheDir = path.join(repoRoot, '.cache')
const hashFile = path.join(cacheDir, 'cook_export.sha256')
const studentHashFile = path.join(cacheDir, 'cook_students.sha256')

function parseArgs(argv) {
  const opts = { cooker: '', out: path.join(repoRoot, 'build', 'campus.pak'), force: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--cooker' && i + 1 < argv.length) opts.cooker = argv[++i]
    else if (argv[i] === '--out' && i + 1 < argv.length) opts.out = argv[++i]
    else if (argv[i] === '--force') opts.force = true
  }
  return opts
}

function hashDirectoryFiles(hash, dir, filterFn) {
  if (!fs.existsSync(dir)) return
  const entries = fs.readdirSync(dir).sort()
  for (const name of entries) {
    const full = path.join(dir, name)
    if (!fs.statSync(full).isFile()) continue
    if (!filterFn(name)) continue
    hash.update(path.relative(repoRoot, full))
    hash.update(fs.readFileSync(full))
  }
}

function computeExportHash() {
  const hash = crypto.createHash('sha256')
  hashDirectoryFiles(hash, path.join(v8Dir, 'src'), n => n.endsWith('.js'))
  hashDirectoryFiles(hash, v8Dir, n => n === 'exportCpp.js' || n === 'exportCpp.cjs' || n === 'bakeStudents.cjs')
  // Explicitly exclude local-only heroFace.webp
  hashDirectoryFiles(hash, path.join(v8Dir, 'webSurfaces'), n => n !== 'heroFace.webp')
  return hash.digest('hex')
}

function computeStudentsHash() {
  const hash = crypto.createHash('sha256')
  hashDirectoryFiles(hash, path.join(v8Dir, 'src'), n => n.startsWith('student') && n.endsWith('.js'))
  hashDirectoryFiles(hash, v8Dir, n => n === 'bakeStudents.cjs')
  return hash.digest('hex')
}

function runCmd(cmd, args, cwd) {
  console.log(`> ${cmd} ${args.join(' ')}`)
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' })
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`)
  }
}

function copyGiVolumes() {
  const giSrc = path.join(v8Dir, 'webSurfaces')
  const giDst = path.join(exportDir, 'gi')
  fs.mkdirSync(giDst, { recursive: true })
  const pairs = [
    ['skyGI.rgba.gz', 'skyGI.rgba'],
    ['lampGI.rgba.gz', 'lampGI.rgba'],
    ['dirGI.rgba.gz', 'dirGI.rgba'],
  ]
  for (const [gzName, rawName] of pairs) {
    const src = path.join(giSrc, gzName)
    const dst = path.join(giDst, rawName)
    if (!fs.existsSync(src)) continue
    if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) continue
    console.log(`Decompressing ${gzName} -> gi/${rawName}`)
    const raw = zlib.gunzipSync(fs.readFileSync(src))
    fs.writeFileSync(dst, raw)
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (!opts.cooker) {
    throw new Error('Missing --cooker <path-to-shipaiCooker>')
  }

  fs.mkdirSync(cacheDir, { recursive: true })
  const currentHash = computeExportHash()
  const prevHash = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').trim() : ''
  const manifestExists = fs.existsSync(path.join(exportDir, 'scene_manifest.json')) &&
                         fs.existsSync(path.join(exportDir, 'ui', 'map_campus.png'))

  if (!opts.force && manifestExists && currentHash === prevHash) {
    console.log(`[cook.mjs] Export cache HIT (${currentHash.slice(0, 12)}) — skipping headless Chrome export`)
  } else {
    console.log(`[cook.mjs] Export cache MISS — running Lv.2 exportCpp.cjs`)
    runCmd(process.execPath, ['exportCpp.cjs'], v8Dir)
    fs.writeFileSync(hashFile, currentHash + '\n')
  }

  copyGiVolumes()

  // Bake Students.bytes / SchoolDay.json directly into cppExport (decoupled from ShipaiUnity)
  const stuHash = computeStudentsHash()
  const prevStuHash = fs.existsSync(studentHashFile) ? fs.readFileSync(studentHashFile, 'utf8').trim() : ''
  const stuExists = fs.existsSync(path.join(exportDir, 'Students.bytes')) &&
                    fs.existsSync(path.join(exportDir, 'SchoolDay.json'))
  if (!opts.force && stuExists && stuHash === prevStuHash) {
    console.log(`[cook.mjs] Students cache HIT (${stuHash.slice(0, 12)}) — skipping bakeStudents.cjs`)
  } else {
    console.log(`[cook.mjs] Students cache MISS — running bakeStudents.cjs`)
    runCmd(process.execPath, ['bakeStudents.cjs', '--out', exportDir], v8Dir)
    fs.writeFileSync(studentHashFile, stuHash + '\n')
  }

  fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true })
  runCmd(
    path.resolve(opts.cooker),
    [
      '--in', exportDir,
      '--surfaces', path.join(v8Dir, 'webSurfaces'),
      '--shaders', path.join(repoRoot, 'renderer', 'shaders'),
      '--out', path.resolve(opts.out),
    ],
    repoRoot
  )
}

main()
