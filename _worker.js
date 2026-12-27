// Advanced-mode Cloudflare Pages worker: IST-gated articles and date-aware listings.
const SCHEDULED = [{"slug":"small-home-mandir-design-mohali","publishDate":"2026-11-02"},{"slug":"warm-winter-home-interiors-mohali","publishDate":"2026-11-09"},{"slug":"guest-bedroom-design-indian-homes","publishDate":"2026-11-16"},{"slug":"modular-kitchen-planning-mohali-checklist","publishDate":"2026-11-23"},{"slug":"christmas-decor-small-indian-living-room","publishDate":"2026-11-30"},{"slug":"office-interior-planning-mohali-2027","publishDate":"2026-12-07"},{"slug":"ai-interior-design-vs-real-home-planning","publishDate":"2026-12-14"},{"slug":"3bhk-interior-quotation-checklist-mohali","publishDate":"2027-01-04"},{"slug":"plan-home-interiors-2027-renovation-timeline","publishDate":"2026-12-28"},{"slug":"3bhk-interior-cost-mohali-2027","publishDate":"2026-12-21"},{"slug":"new-flat-interiors-mohali-possession-guide","publishDate":"2027-01-11"}];
// Legacy Wix /post/* URLs -> nearest blog guide, else blog index (mirrors _redirects;
// advanced-mode worker runs first, so redirects must live here too).
const LEGACY_POSTS = {
  "/post/modern-mandir-pooja-unit-design-ideas-tricity-homes": "/blog/small-home-mandir-design-mohali/",
  "/post/innovative-interior-design-ideas-for-every-space-with-dms-studio-1": "/blog/interior-design-ideas-for-every-room-mohali/",
  "/post/discover-diverse-interior-styles-for-homes": "/blog/interior-design-ideas-for-every-room-mohali/",
  "/post/best-false-ceiling-designs-for-drawing-rooms-in-panchkula-kothis": "/blog/the-art-of-layered-light/"
};
const IST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function istParts(now = new Date()) {
  return Object.fromEntries(IST.formatToParts(now).filter(p => p.type !== "literal").map(p => [p.type, p.value]));
}
function visible(day, now = new Date()) {
  const p = istParts(now), today = `${p.year}-${p.month}-${p.day}`;
  return today > day || (today === day && (Number(p.hour) > 9 || (Number(p.hour) === 9 && Number(p.minute) >= 0)));
}
function articleForPath(path) {
  const normalized = path.replace(/\/+$/, "").replace(/\/index\.html$/, "");
  const match = normalized.match(/^\/blog\/([^/]+)$/);
  return match ? SCHEDULED.find(a => a.slug === match[1]) : undefined;
}
function updateListings(html, path, now) {
  const match = html.match(/<div class="journal-grid">([\s\S]*?)<\/div>/);
  if (!match) return html;
  const cards = [...match[1].matchAll(/<article\b[^>]*data-blog-date="(\d{4}-\d{2}-\d{2})"[^>]*>[\s\S]*?<\/article>/g)]
    .filter(m => visible(m[1], now)).sort((a,b) => b[1].localeCompare(a[1]));
  const listing = ["/blog.html", "/blog", "/blog/"].includes(path) ? cards.map(m => m[0]) : cards.slice(0,3).map(m => m[0]);
  return html.replace(match[0], `<div class="journal-grid">${listing.join("")}</div>`);
}
function updateSitemap(xml, now) {
  const existing = new Set([...xml.matchAll(/<loc>https:\/\/www\.dmsstudio\.in\/blog\/([^/<]+)\/(?:index\.html)?<\/loc>/g)].map(m => m[1]));
  const entries = SCHEDULED.filter(a => visible(a.publishDate, now) && !existing.has(a.slug))
    .map(a => `  <url><loc>https://www.dmsstudio.in/blog/${a.slug}/</loc><lastmod>${a.publishDate}</lastmod></url>`).join("\n");
  return entries ? xml.replace("</urlset>", `${entries}\n</urlset>`) : xml;
}

// Form delivery API (worker mode): mirrors functions/api/*.js so POSTs work
// in the Advanced Mode deploy, where Pages Functions are not included.
const FORM_DELIVERY_URL = "https://formsubmit.co/ajax/dmsstudiomohali@gmail.com";
const SURVEY_LIMITS = {"Name":120,"Phone / WhatsApp":20,"City / Area":120,"Email":200,"Approx size (sq ft)":20,"Property type":100,"Possession":100,"Family members":300,"Budget":100,"What they need":150,"Move-in target":20,"Budget notes":1000,"Styles (up to 3)":300,"Colours loved":400,"Gold accents":100,"Rooms to design":500,"Homes / interiors loved":1500,"Colours / materials disliked":1000,"Definitely want / don’t want":1500,"Lifestyle":400,"Submitted at (IST)":100,"Page":300};
const SURVEY_REQUIRED = ["Name","Phone / WhatsApp","City / Area","Budget","What they need"];
const ENQUIRY_LIMITS = {name:150,email:254,phone:60,location:200,service:100,message:5000};
function apiReply(success,status){ return Response.json({success},{status,headers:{"Cache-Control":"no-store"}}); }
async function deliverForm(data,subject){
  try{
    const response = await fetch(FORM_DELIVERY_URL,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({...data,_subject:subject,_template:"table"}),signal:AbortSignal.timeout(45000)});
    const result = await response.json().catch(()=>({}));
    return response.ok && (result.success===true||result.success==="true") ? apiReply(true,200) : apiReply(false,502);
  }catch{ return apiReply(false,502); }
}
async function handleFormApi(request,pathname){
  if(request.method!=="POST") return apiReply(false,405);
  if(request.headers.get("Origin")!==new URL(request.url).origin) return apiReply(false,403);
  const input = await request.json().catch(()=>null);
  if(!input||input._honey) return apiReply(false,400);
  if(pathname==="/api/client-survey"){
    const brief={};
    for(const [field,limit] of Object.entries(SURVEY_LIMITS)){
      const value=input[field]??"";
      if(typeof value!=="string"||value.length>limit) return apiReply(false,400);
      if(SURVEY_REQUIRED.includes(field)&&!value.trim()) return apiReply(false,400);
      brief[field]=value.trim();
    }
    if(brief["Phone / WhatsApp"].replace(/\D/g,"").length<10) return apiReply(false,400);
    if(brief.Email&&brief.Email!=="—"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brief.Email)) return apiReply(false,400);
    return deliverForm(brief,"New Client Design Brief — DMS Studio");
  }
  const enquiry={};
  for(const [field,limit] of Object.entries(ENQUIRY_LIMITS)){
    const value=input[field]??"";
    if(typeof value!=="string"||value.length>limit||(field!=="phone"&&!value.trim())) return apiReply(false,400);
    enquiry[field]=value.trim();
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) return apiReply(false,400);
  return deliverForm(enquiry,"New website enquiry — DMS Studio");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), now = new Date();
    if (url.hostname === "dmsstudio.in") {
      url.hostname = "www.dmsstudio.in";
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/post" || url.pathname.startsWith("/post/")) {
      const target = LEGACY_POSTS[url.pathname.replace(/\/+$/, "")] || "/blog/";
      return Response.redirect(url.origin + target, 301);
    }
    if (url.pathname === "/api/client-survey" || url.pathname === "/api/enquiry") {
      return handleFormApi(request, url.pathname);
    }
    const article = articleForPath(url.pathname);
    if (article && !visible(article.publishDate, now)) {
      return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" } });
    }
    const response = await env.ASSETS.fetch(request);
    if (!response.ok) return response;
    const isSitemap = url.pathname === "/sitemap.xml";
    const isListing = url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/blog.html" || url.pathname === "/blog" || url.pathname === "/blog/";
    if (!isSitemap && !isListing) return response;
    const body = await response.text();
    const output = isSitemap ? updateSitemap(body, now) : updateListings(body, url.pathname, now);
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "public, max-age=60, s-maxage=60");
    return new Response(output, { status: response.status, statusText: response.statusText, headers });
  }
};
