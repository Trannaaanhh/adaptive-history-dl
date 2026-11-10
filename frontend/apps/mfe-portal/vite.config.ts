import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({experimental:{renderBuiltUrl(filename,{hostType}){return hostType==='html'?'/'+filename:{relative:true};}},plugins:[react(),federation({name:'mfe_portal',filename:'remoteEntry.js',exposes:{'./PortalApp':'./src/PortalApp.tsx'},shared:{react:{singleton:true,requiredVersion:'18.3.1'},'react-dom':{singleton:true,requiredVersion:'18.3.1'},'@xyflow/react':{singleton:true},zustand:{singleton:true},'use-sync-external-store':{singleton:true}}})],resolve:{dedupe:['react','react-dom']},build:{target:'esnext'},server:{port:3001,strictPort:true,host:true},preview:{port:3001,strictPort:true,host:true,cors:true}});
