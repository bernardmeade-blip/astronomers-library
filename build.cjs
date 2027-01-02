const version='v0.17-dev'
const fs=require('fs')
const header=fs.readFileSync('header.txt','utf8').replaceAll('{{VERSION}}',version)
const forceEsm=process.argv.includes('--esm')
let bundled=false
if(!forceEsm){
 try{
  const esbuild=require('esbuild')
  require.resolve('three')
  const js=esbuild.buildSync({entryPoints:['main.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
  fs.writeFileSync('index.html',header+js+'</script></html>\n')
  bundled=true
  console.log(`Built bundled index.html (${version})`)
 }catch{}
}
if(!bundled){
 const importMap=JSON.stringify({
  imports:{
   three:'./vendor/three/three.module.min.js',
   'three/examples/jsm/geometries/RoundedBoxGeometry.js':'./vendor/three/RoundedBoxGeometry.js',
   'three/examples/jsm/utils/BufferGeometryUtils.js':'./vendor/three/BufferGeometryUtils.js'
  }
 })
 const esmHeader=header.replace(/<script>\s*$/,'')
 fs.writeFileSync('index.html',`${esmHeader}<script type="importmap">${importMap}</script><script type="module" src="main.js"></script></html>\n`)
 console.log(`Built ES-module index.html (${version}) using ./vendor/three/`)
}
