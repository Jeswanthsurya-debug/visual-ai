# Visual Task Factory

Open `index.html` by double-clicking it (keep style.css and app.js next to it). `standalone.html` is the same page in one file.

## Run with the backend and Gemini
    npm install @napi-rs/canvas
    export GEMINI_API_KEY="your_key"    # Windows PowerShell: $env:GEMINI_API_KEY="your_key"
    npm start                           # http://localhost:3000
    npm test
    npm run gen && npm run eval         # writes out/results.json, upload it on the page

Languages: HTML, CSS, JavaScript (browser) and JavaScript on Node.js (local/server.js, pipeline.js).

## Deploy on Vercel (live demo with Ask Gemini)
1. Import the GitHub repo in Vercel. Set **Application Preset = Other** (vercel.json already does this).
2. Environment Variables: name `GEMINI_API_KEY` (exactly), value = your key. Keep it Sensitive.
3. Deploy. The page shows "Backend: connected" and Ask Gemini works through `api/ask.js`.
4. Set a quota or budget cap for the key in Google AI Studio, because the live site is public.
