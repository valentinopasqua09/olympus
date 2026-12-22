// Public values only. The publishable key is designed to be public: every table is closed (see D06).
export const BACKEND_URL: string = import.meta.env.VITE_BACKEND_URL ?? '';
export const BACKEND_KEY: string = import.meta.env.VITE_BACKEND_KEY ?? '';
