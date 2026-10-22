/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CORE_API_URL?: string;
  readonly VITE_TEACHER_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
