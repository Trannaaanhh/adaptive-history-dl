import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({plugins:[react(),federation({name:'mfe_portal',filename:'remoteEntry.js',exposes:{'./PortalApp':'./src/PortalApp.tsx'},shared:['react','react-dom']})],build:{target:'esnext'},server:{port:3001,strictPort:true,host:true},preview:{port:3001,strictPort:true,host:true,cors:true}});
