// Resolve the local file behind Netlify's exact 200 rewrites.
const fs = require('node:fs');
const rewrites=new Map(fs.readFileSync('public/_redirects','utf8').split('\n')
  .map(line=>line.trim().split(/\s+/)).filter(parts=>parts[2]==='200'));
module.exports=function localPath(path){
  const to=rewrites.get(path.replace(/\/$/,''));
  return 'public'+(to||path+(path.endsWith('/')?'index.html':''));
};
