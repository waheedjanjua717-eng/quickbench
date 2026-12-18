# Quickbench - Deploy aur AdSense guide (free, Android-friendly)

## 1. Free hosting (koi aik chunein)
**Cloudflare Pages (recommended, free, unlimited bandwidth)**
1. dash.cloudflare.com par free account banayen > Workers & Pages > Create > Pages > "Upload assets".
2. `quickbench-site.zip` ko extract karke `site` folder ki saari files upload karein (ya zip direct drag karein).
3. Aap ko `https://yourname.pages.dev` milega.

**Netlify Drop**: app.netlify.com/drop par `site` folder drop karein. **GitHub Pages**: `site` ki files repo mein daal kar Settings > Pages.

## 2. AdSense ke liye zaroori
1. Apna domain lein (e.g. .com ~ $10/saal; free `.pages.dev` par AdSense aam tor par approve nahi hota). Hosting dashboard mein custom domain jorein.
2. `site.config.json` kholein: `"url": "https://aapkadomain.com"` likhein.
3. adsense.google.com par site add karein, approval ke liye review ka intezar karein (kuch din se hafton tak).
4. Approval ke baad `site.config.json` mein `"adsenseClient": "ca-pub-XXXXXXXXXXXXXXXX"` aur ad units ke IDs `adSlots` (home/top/mid) mein likhein.
5. `node build.mjs` chalayein (Node.js chahiye; Android par Termux mein bhi chalta hai) - ye ads code, `ads.txt`, `sitemap.xml` aur canonical links khud bana deta hai. Phir naya `site` folder dobara upload karein.
6. Google Search Console mein `sitemap.xml` submit karein.

Ads abhi **band** hain (config khali hai), isliye abhi site mein koi ad ya fake placeholder nahi hai.

## 3. Content
Privacy, Terms, About, Contact pages bane hue hain (contact email: waheedjanjua717@gmail.com). Review ke liye AdSense inhein dekhta hai.

## 4. Tools badalna / add karna
`DEV-GUIDE.md` dekhein; naye tool ke liye `site/assets/js/tools/<category>.js` mein `ToolHub.tool({...})` add karke `node build.mjs` chalayein.
