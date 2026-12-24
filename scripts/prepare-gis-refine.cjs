const fs=require('fs'),vm=require('vm');
const c={window:{}};vm.runInNewContext(fs.readFileSync('data/offline-data.js','utf8'),c);
const f=c.window.__HERITAGE_DATA['data/geo/province.json'].features;
const provinces=f.map(x=>({name:x.properties.name,geometry:x.geometry}));
const kde=JSON.parse(fs.readFileSync('data/env/kde-density.geojson','utf8')).features;
const projects=JSON.parse(fs.readFileSync('.preview/native-poster/projects.json','utf8'));
fs.writeFileSync('.preview/gis-refine/data.js','window.GIS_DATA='+JSON.stringify({provinces,kde,projects})+';');
