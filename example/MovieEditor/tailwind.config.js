/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                'editor-bg': '#0f0f0f',
                'editor-surface': '#1a1a1a',
                'editor-elevated': '#252525',
                'editor-border': '#3a3a3a',
            },
        },
    },
    plugins: [],
}
