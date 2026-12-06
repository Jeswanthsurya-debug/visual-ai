# Visual Task Factory

Open `index.html` by double-clicking it (keep style.css and app.js next to it). `standalone.html` is the same page in one file.

## Run with the backend and Gemini
    npm install @napi-rs/canvas
    export GEMINI_API_KEY="your_key"    # Windows PowerShell: $env:GEMINI_API_KEY="your_key"
    npm start                           # http://localhost:3000
    npm test
    npm run gen && npm run eval         # writes out/results.json, upload it on the page

Languages: HTML, CSS, JavaScript (browser) and JavaScript on Node.js (server.js, pipeline.js).
