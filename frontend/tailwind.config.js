/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#09111f",
        mist: "#eff4ff",
        civic: "#0e7490",
        signal: "#f97316",
        leaf: "#15803d",
        plum: "#7c3aed"
      },
      fontFamily: {
        display: ["Sora", "sans-serif"],
        body: ["Space Grotesk", "sans-serif"]
      },
      boxShadow: {
        panel: "0 24px 80px rgba(9, 17, 31, 0.14)"
      },
      backgroundImage: {
        grid: "linear-gradient(rgba(9,17,31,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(9,17,31,0.06) 1px, transparent 1px)"
      }
    },
  },
  plugins: [],
};
