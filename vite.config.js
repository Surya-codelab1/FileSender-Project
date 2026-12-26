import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({root:'client',envDir:'..',plugins:[react()],build:{outDir:'dist',emptyOutDir:true},
  server:{host:true,proxy:{'/ws':{target:'ws://localhost:5000',ws:true}}}});
