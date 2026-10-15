import {spawn} from 'node:child_process';
const npm=process.platform==='win32'?'npm.cmd':'npm';
const children=[];
function run(args){const child=spawn(npm,args,{stdio:'inherit',shell:process.platform==='win32'});children.push(child);return child;}
run(['run','build']).on('exit',code=>{if(code)process.exit(code);for(const name of ['mfe-portal','mfe-teacher','mfe-admin','shell'])run(['run','preview','--workspace=@adaptive-history/'+name]);});
function stop(){children.forEach(c=>c.kill());process.exit();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
