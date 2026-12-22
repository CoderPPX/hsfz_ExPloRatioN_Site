const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
process.chdir(__dirname)
const {buildSync} = require('esbuild')
const assets = 'ShipaiUnity/Assets'
const campus = assets + '/Campus'
const studentDir = 'ShipaiUnity/Tools/StudentSource'
const read = file => fs.readFileSync(file,'utf8')

// Reuse the same slab polygons, thresholds and terrace arcs as the web game.
function exportFloor() {
  const built=buildSync({entryPoints:['src/plan.js'],platform:'node',format:'cjs',bundle:true,write:false})
  const mod={exports:{}}
  new Function('module',built.outputFiles[0].text)(mod)
  const {outerDecks,terraces,bays,edge,halfDoor,scale}=mod.exports
  const file=campus+'/CampusData.json', data=JSON.parse(read(file))
  data.wingFloor={
    edge,landing:bays[3].start+bays[3].end,radius:halfDoor*scale,
    polygons:outerDecks.map(points=>({points:points.map(([x,y])=>({x,y}))})),
    balconies:terraces.map(({x,z,c,sn})=>({x,z,c,sn}))
  }
  fs.writeFileSync(file,JSON.stringify(data))
}
function verifyExport(full) {
  const world = JSON.parse(read('world.json'))
  const data = JSON.parse(read(campus+'/CampusData.json'))
  assert.equal(fs.statSync('world.bin').size,world.bytes,'world.bin truncated')
  assert.equal(world.meshes.reduce((n,m)=>n+m.n*36+m.k*4,0),world.bytes,'Geometry manifest mismatch')
  assert.ok(world.alt>=0 && world.screen>=0 && world.record[world.screen]?.name==='舞台映像','Missing alternate stage texture')
  const ids = new Set([world.alt,...world.record.map(m=>m.texture).filter(t=>t>=0)])
  for(const id of ids)assert.ok(fs.statSync(campus+'/Textures/T'+id+'.png').size>8)
  assert.equal(data.balconies.length,50)
  assert.equal(data.schoolDoors.length,100)
  assert.equal(data.rooms[7].classes[3],'高三7班')
  assert.equal(data.rooms[5].classes[1],'高二10班')
  const assigned=data.rooms.flatMap(r=>r.classes).filter(Boolean)
  assert.equal(assigned.length,39);assert.equal(new Set(assigned).size,39)
  assert.ok(data.views[2].name.includes('一体机')&&data.views[140].name.includes('503'))
  assert.equal(world.list.filter(m=>m.name==='东503 · 一体机屏幕').length,1)
  for(let i=0;i<4;i++)assert.ok(fs.statSync(assets+'/Resources/Board503/Page'+i+'.bytes').size>8000)
  assert.equal(new Set(data.schoolDoors.map(d=>d.name)).size,100)
  assert.ok(data.seats.length>1500)
  for(const seat of data.seats)assert.ok([seat.x,seat.y,seat.z,seat.yaw].every(Number.isFinite) && seat.kind)
  console.log('Interactive seats',data.seats.length,'doors',data.schoolDoors.length)
  console.log('Scene',world.meshes.length,'meshes,',ids.size,'textures, stage T'+world.alt+',',data.views.length,'cameras,',data.sites.length,'sites')
  assert.equal(data.wingFloor.polygons.length,9)
  assert.equal(data.wingFloor.balconies.length,10)
  if(!full)return
  assert.equal(data.views.length,188,'Expected 188 cameras for 2.1')
  assert.equal(data.sites.length,26,'Expected 26 sites for 2.1')
  assert.ok(data.sites[24].name.includes('德政楼') && data.sites[25].name.includes('聚菁园'),'Existing site indices must stay stable')
  for(const p of [...data.views,...data.sites])assert.ok([p.x,p.z,p.yaw].every(Number.isFinite),p.name)
  assert.equal(fs.statSync(assets+'/Resources/CampusIrradiance.bytes').size,440*52*300*2)
  for(const file of ['Students.bytes','SchoolDay.json','Hud/mini.bytes','Hud/atlas.png','ShipaiSans.ttf']) {
    assert.ok(fs.statSync(assets+'/Resources/'+file).size>0,file)
  }
}

function studentSources() {
  // Include the generation tools' local dependencies even after new routes are split out.
  const result = buildSync({
    entryPoints:['students','studentWorld','studentMotion','studentRenderer','motion','plan'].map(n=>'src/'+n+'.js'),
    bundle:true, write:false, metafile:true, outdir:'memory', packages:'external'
  })
  for(const input of Object.keys(result.metafile.inputs)){
    if(!input.startsWith('src/'))continue
    const dest=path.join(studentDir,input)
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.copyFileSync(input,dest)
  }
  console.log('StudentSource',Object.keys(result.metafile.inputs).length,'input files')
}

function web() {
  const output = path.resolve(process.env.SHIPAI_WEB_OUTPUT || '../../outputs/校园复原版/聚清漫游.html')
  const js = buildSync({
    entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'inline',write:false,charset:'utf8'
  }).outputFiles[0].text
  // Web-only, local and offline. The normal/roughness pairs are built by bakeFinishes.cjs.
  const lib='webSurfaces'
  const maps={}
  for(const file of fs.readdirSync(lib).filter(x=>/\.webp$/.test(x)))
    maps[path.basename(file,'.webp')]=fs.readFileSync(lib+'/'+file).toString('base64')
  const skyGI=fs.readFileSync(lib+'/skyGI.rgba.gz').toString('base64')
  const lampGI=fs.readFileSync(lib+'/lampGI.rgba.gz').toString('base64')
  const dirGI=fs.readFileSync(lib+'/dirGI.rgba.gz').toString('base64')
  const license = read(path.resolve(path.dirname(require.resolve('three')),'../LICENSE'))
  const template = read('src/base.html')
  assert.equal(template.split('/*GAME*/').length,2,'Missing gameplay script placeholder')
  const html=template.replace('/*GAME*/',()=>js.replace('__SKY_GI_DATA__',skyGI).replace('__LAMP_GI_DATA__',lampGI).replace('__DIR_GI_DATA__',dirGI).replace('__WEB_FINISHES__',JSON.stringify(JSON.stringify(maps)).slice(1,-1)).replace(/<\/script/gi,'<\\/script'))
    .replace('</head>',()=>'<!--\n'+license+'-->\n</head>')
    .replace('· 小阳台版</title>','· 2.1</title>')
  fs.mkdirSync(path.dirname(output),{recursive:true})
  fs.writeFileSync(output+'.tmp',html)
  fs.renameSync(output+'.tmp',output)
  console.log('Web',output,fs.statSync(output).size,'bytes')
}

switch(process.argv[2]){
  case 'export': exportFloor(); verifyExport(false); break
  case 'validate': verifyExport(true); break
  case 'students': studentSources(); break
  case 'web': web(); break
  default: throw Error('Expected export, validate, students or web')
}
