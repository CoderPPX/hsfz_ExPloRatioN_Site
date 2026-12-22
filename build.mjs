import {cpSync,readFileSync,writeFileSync} from 'node:fs'
cpSync('public','dist',{recursive:true})
const page=readFileSync('public/index.html','utf8')
if(!page.includes('window.campusSessionEnabled=false'))throw Error('Missing multiplayer flag')
writeFileSync('dist/index.html',page.replace('window.campusSessionEnabled=false','window.campusSessionEnabled=true'))
