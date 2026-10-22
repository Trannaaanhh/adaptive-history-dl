import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';
export default defineConfig({plugins:[react(),federation({name:'mfe_teacher',filename:'remoteEntry.js',exposes:{'./TeacherApp':'./src/TeacherApp.tsx'},shared:['react','react-dom']})],build:{target:'esnext'},server:{port:3002,strictPort:true,host:true},preview:{port:3002,strictPort:true,host:true,cors:true}});
