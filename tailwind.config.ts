import type { Config } from 'tailwindcss';
const config: Config = { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#07111f', panel:'#0d1a2a', gold:'#e6b65c', teal:'#32d6b6' }, boxShadow: { glow:'0 0 35px rgba(50,214,182,.12)' } } }, plugins: [] };
export default config;
