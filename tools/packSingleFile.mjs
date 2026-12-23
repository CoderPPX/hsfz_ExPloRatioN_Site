import fs from 'node:fs'
import path from 'node:path'

const kFooterMagic = Buffer.from('SHIPFTR1', 'ascii')

function parseArgs(argv) {
  const opts = { exe: '', pak: '', out: '' }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--exe' && i + 1 < argv.length) opts.exe = argv[++i]
    else if (argv[i] === '--pak' && i + 1 < argv.length) opts.pak = argv[++i]
    else if (argv[i] === '--out' && i + 1 < argv.length) opts.out = argv[++i]
  }
  return opts
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (!opts.exe || !opts.pak || !opts.out) {
    throw new Error('Usage: node tools/packSingleFile.mjs --exe <shipai> --pak <campus.pak> --out <output>')
  }

  const exePath = path.resolve(opts.exe)
  const pakPath = path.resolve(opts.pak)
  const outPath = path.resolve(opts.out)

  if (!fs.existsSync(exePath)) throw new Error(`Executable not found: ${exePath}`)
  if (!fs.existsSync(pakPath)) throw new Error(`Pak file not found: ${pakPath}`)

  const exeBytes = fs.readFileSync(exePath)
  const pakBytes = fs.readFileSync(pakPath)
  if (pakBytes.length < 48) {
    throw new Error(`Invalid campus.pak (too small: ${pakBytes.length} bytes)`)
  }

  const footer = pakBytes.subarray(pakBytes.length - 16)
  if (!footer.subarray(0, 8).equals(kFooterMagic)) {
    throw new Error('campus.pak is missing SHIPFTR1 footer magic')
  }
  const footerPakSize = footer.readBigUInt64LE(8)
  if (footerPakSize !== BigInt(pakBytes.length)) {
    throw new Error(`SHIPFTR1 pakSize mismatch: footer=${footerPakSize} actual=${pakBytes.length}`)
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  const outStream = fs.openSync(outPath, 'w')
  try {
    fs.writeSync(outStream, exeBytes)
    fs.writeSync(outStream, pakBytes)
  } finally {
    fs.closeSync(outStream)
  }

  if (process.platform !== 'win32') {
    fs.chmodSync(outPath, 0o755)
  }

  const totalMb = ((exeBytes.length + pakBytes.length) / (1024 * 1024)).toFixed(2)
  const exeMb = (exeBytes.length / (1024 * 1024)).toFixed(2)
  const pakMb = (pakBytes.length / (1024 * 1024)).toFixed(2)
  console.log(`[packSingleFile] OK: ${outPath} (${totalMb} MB = ${exeMb} MB exe + ${pakMb} MB pak, SHIPFTR1 verified)`)
}

main()
