import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({plugins:[react(),federation({name:'mfe_admin',filename:'remoteEntry.js',exposes:{'./AdminApp':'./src/AdminApp.tsx'},shared:['react','react-dom']})],build:{target:'esnext'},server:{port:3003,strictPort:true,host:true},preview:{port:3003,strictPort:true,host:true,cors:true}});
