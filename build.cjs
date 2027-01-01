const version='v0.12'
const fs=require('fs')
const js=require('esbuild').buildSync({entryPoints:['main.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('index.html', fs.readFileSync('header.txt','utf8').replaceAll('{{VERSION}}',version)+js+'</script></html>\n')
