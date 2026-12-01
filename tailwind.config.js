/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                apple: {
                    blue: '#007AFF',
                    gray: '#8E8E93',
                    lightGray: '#E5E5EA',
                    bg: '#F2F2F7',
                    card: 'rgba(255, 255, 255, 0.7)',
                }
            },
            fontFamily: {
                sans: [
                    '-apple-system',
                    'BlinkMacSystemFont',
                    '"Segoe UI"',
                    'Roboto',
                    'Helvetica',
                    'Arial',
                    'sans-serif',
                ],
            },
            backdropBlur: {
                xs: '2px',
            }
        },
    },
    plugins: [],
}
