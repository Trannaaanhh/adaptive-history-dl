import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig(({mode})=>{
 const env=loadEnv(mode,'../..','VITE_');
 return {plugins:[react(),federation({name:'shell',remotes:{
 portal:env.VITE_PORTAL_URL||'http://localhost:3001/assets/remoteEntry.js',
 teacher:env.VITE_TEACHER_URL||'http://localhost:3002/assets/remoteEntry.js',
 admin:env.VITE_ADMIN_URL||'http://localhost:3003/assets/remoteEntry.js'
 },shared:['react','react-dom']})],envDir:'../..',build:{target:'esnext'},server:{port:3000,strictPort:true,host:true},preview:{port:3000,strictPort:true,host:true}};
});
