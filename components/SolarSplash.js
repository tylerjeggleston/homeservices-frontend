"use client";

import { useEffect, useState } from "react";
import { getTrafficSource } from "../lib/trafficSource";
import { getVisitId } from "../lib/visitId";
import HomeLogoButton from "./HomeLogoButton";

// Advertorial-style landing page for solar (ChatGPT / native ads): explains the offer first, then sends the
// zip into the solar form (/solar-v1pvcs?zip=…), keeping the ad's query string so tracking carries over.
// Copy rules (Tyler): "[State] homeowners", no government / tax-credit claims, no fake testimonials or
// bylines, and the site never names the parent company.

const FUNNEL = "/solar-v1pvcs";
const STEP_API = "https://homeservicesbackend-49679431e329.herokuapp.com/api/funnel/step";

// Logs to the same funnel report as the form, under funnel "solar-savings":
// pageview → read_half (reached the middle) → read_bottom (reached the last zip box) → zip_submit
function trackSplash(step, zip = "") {
  try {
    fetch(STEP_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ funnel: "solar-savings", step, sessionId: getVisitId(), zip, state: "", affiliateId: "", source: getTrafficSource() }),
    }).catch(() => {});
  } catch (_) {}
}

function ZipBox({ id, label = "Check My Zip Code" }) {
  const [zip, setZip] = useState("");
  const [error, setError] = useState("");

  function go(e) {
    e.preventDefault();
    const clean = zip.replace(/\D/g, "").slice(0, 5);
    if (clean.length !== 5) {
      setError("Please enter a 5-digit zip code.");
      return;
    }
    trackSplash("zip_submit", clean);
    const params = new URLSearchParams(window.location.search);
    params.set("zip", clean);
    window.location.href = `${FUNNEL}?${params.toString()}`;
  }

  return (
    <form onSubmit={go} className="ss-zip" id={id}>
      <input
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={5}
        placeholder="Enter your zip code"
        value={zip}
        onChange={(e) => {
          setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
          setError("");
        }}
        aria-label="Zip code"
      />
      <button type="submit">{label} →</button>
      {error && <p className="ss-zip-error">{error}</p>}
      <p className="ss-zip-note">Free to check · Takes about 60 seconds · No obligation</p>
    </form>
  );
}

const Check = () => (
  <span className="ss-check" aria-hidden="true">
    ✓
  </span>
);

export default function SolarSplash({ stateName }) {
  const who = stateName ? `${stateName} Homeowners` : "Homeowners";
  const where = stateName ? `in ${stateName}` : "in your area";

  useEffect(() => {
    trackSplash("pageview");
    // OpenAI Ads: tell the pixel this landing page was viewed (leads are still sent from the form)
    try {
      window.oaiq?.("measure", "page_viewed", {
        type: "contents",
        contents: [{ id: "solar-savings", name: "Solar savings page", content_type: "page" }],
      });
    } catch (_) {}
    const marks = [
      ["read_half", document.getElementById("ss-half")],
      ["read_bottom", document.getElementById("check-bottom")],
    ].filter(([, el]) => el);
    if (!("IntersectionObserver" in window)) return;
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const step = e.target.dataset.ssStep;
        if (e.isIntersecting && !seen.has(step)) {
          seen.add(step);
          trackSplash(step);
          io.unobserve(e.target);
        }
      }
    });
    for (const [step, el] of marks) {
      el.dataset.ssStep = step;
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  return (
    <div className="ss-page">
      <header className="topbar">
        <HomeLogoButton />
      </header>

      <main className="ss-main">
        <p className="ss-kicker">Advertorial · Solar Programs Update</p>
        <h1>{who} Can Now Get Solar Panels For No Upfront Cost!</h1>
        <p className="ss-sub">If you pay more than $99/month for power, you will most likely qualify.</p>

        {/* Phones get the zip box here, above the photo; wider screens keep it inside the checklist card */}
        <div className="ss-card ss-phone-zip">
          <ZipBox id="check-top-phone" />
        </div>

        <img className="ss-hero" src="/solar-splash/hero.webp" alt="Installers putting solar panels on a home's roof" />

        <div className="ss-card">
          <p className="ss-card-title">You may qualify if:</p>
          <ul className="ss-reqs">
            <li><Check /><span>You own your home</span></li>
            <li><Check /><span>Your power bill is over $99 a month</span></li>
            <li><Check /><span>A local installer serves your zip code</span></li>
          </ul>
          <div className="ss-wide-zip">
            <ZipBox id="check-top" />
          </div>
        </div>

        <article className="ss-article">
          <h2>Your electric bill isn&apos;t going down. Here&apos;s why.</h2>
          <img className="ss-img ss-wide" src="/solar-splash/data-center.webp" alt="A huge data center connected to high-voltage power lines" loading="lazy" />
          <p>
            Giant data centers for AI and cloud computing are being built across the country, and they use
            staggering amounts of electricity. Some use as much power as an entire city. Utilities are scrambling
            to keep up, and a big part of the cost of new power plants and power lines ends up on regular
            homeowners&apos; bills.
          </p>
          <p>
            In other words, <strong>your bill is helping pay for Big Tech&apos;s power</strong>. And with more of these
            facilities coming, many homeowners expect rates to keep climbing.
          </p>
          <img className="ss-img ss-wide" src="/solar-splash/bill-shock.webp" alt="Homeowner frustrated by a rising electric bill" loading="lazy" />

          <h2>Now homeowners are getting paid to power the grid</h2>
          <p>
            Here&apos;s the part the utilities don&apos;t advertise. The grid needs more power than ever, especially
            on hot afternoons and cold evenings. So in many areas, <strong>homeowners with solar can get credits or
            even payments for the extra power their system sends back to the grid</strong>.
          </p>
          <p>
            Some programs go further: homes with a solar battery can get paid to share stored power when the grid is
            under strain. Instead of only paying the power company, your roof can start working for you.
          </p>
          <img className="ss-img ss-wide" src="/solar-splash/before-after.webp" alt="Electric bill before solar compared with a credit after solar" loading="lazy" />

          <div className="ss-inline-cta">
            <p>See if your home could get paid to power the grid {where}.</p>
            <ZipBox id="check-mid" />
          </div>

          <h2 id="ss-half">Programs, incentives and rebates most homeowners never hear about</h2>
          <p>
            Between state programs, local incentives, utility rebates and grid payment programs, there&apos;s more
            money on the table for solar than most people realize. The catch: <strong>it all depends on your zip
            code</strong>. What&apos;s available in one town may not be available 20 miles away, and some local
            programs have limited funding and close once they fill up.
          </p>
          <p>
            That&apos;s also why installers can now offer solar with <strong>$0 down</strong>. You don&apos;t buy the
            panels up front. You pay a set monthly amount that for many homeowners comes in lower than what they
            were paying the utility, so they can start saving from the first month.
          </p>
          <img className="ss-img ss-wide" src="/solar-splash/incentives.webp" alt="Solar programs, incentives and rebates" loading="lazy" />

          <h2>What homeowners in qualifying zip codes may get</h2>
          <ul className="ss-gets">
            <li><Check /><span>Solar panels with $0 upfront cost</span></li>
            <li><Check /><span>A lower, more predictable monthly power cost</span></li>
            <li><Check /><span>Credits or payments for power sent to the grid</span></li>
            <li><Check /><span>Battery backup during outages in some programs</span></li>
            <li><Check /><span>Access to local incentives and rebates</span></li>
          </ul>

          <h2>How it works</h2>
          <img className="ss-img ss-wide" src="/solar-splash/how-it-works.webp" alt="Panels collect sun, battery stores energy, home is powered, extra power goes to the grid" loading="lazy" />
          <ol className="ss-steps">
            <li><strong>Enter your zip code.</strong> We check which programs and installers serve your area.</li>
            <li><strong>Answer a few quick questions</strong> about your home and your power bill.</li>
            <li><strong>A local solar specialist shows you exactly what you qualify for</strong>, including what you could save and earn. No obligation.</li>
          </ol>

          <img className="ss-img" src="/solar-splash/homeowners-porch.webp" alt="Happy homeowner with solar" loading="lazy" />

          <h2>Common questions</h2>
          <div className="ss-faq">
            <p className="ss-q">Does it cost anything to check?</p>
            <p>No. Checking your zip code is free, and you&apos;re never obligated to buy.</p>
            <p className="ss-q">How do I find out which incentives I qualify for?</p>
            <p>Start with your zip code. Programs and rebates change by area, and a local specialist will go over what&apos;s available for your home.</p>
            <p className="ss-q">Do I need perfect credit?</p>
            <p>Not always. Requirements vary by installer and program.</p>
            <p className="ss-q">What if I rent?</p>
            <p>You need to own the home to install solar, so these programs are for homeowners only.</p>
          </div>
        </article>

        <div className="ss-card ss-bottom">
          <p className="ss-card-title">Check your zip code now</p>
          <ZipBox id="check-bottom" />
        </div>

        <p className="ss-disclaimer">
          Remodel Wiz is a free service that connects homeowners with independent local contractors. Not all
          homeowners or zip codes will qualify. Savings vary by home, usage, utility rates and the option you
          choose. Incentives, rebates and grid payment programs vary by location and utility, can change or end, and
          are not available everywhere. Images are illustrations. <a href="/privacy-policy">Privacy Policy</a> · <a href="/terms">Terms</a>
        </p>
      </main>

      <style>{`
        .ss-page strong { display: inline; }
        .ss-page { background: #f8fafc; min-height: 100vh; font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #1f2937; }
        .ss-main { max-width: 720px; margin: 0 auto; padding: 20px 18px 48px; box-sizing: border-box; }
        .ss-main h1 { font-size: 30px; line-height: 1.2; font-weight: 800; color: #111827; margin: 8px 0 10px; }
        .ss-sub { font-size: 18px; color: #4b5563; margin: 0 0 18px; }
        .ss-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 18px; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
        .ss-card-title { font-weight: 800; font-size: 18px; margin: 0 0 10px; color: #111827; }
        .ss-reqs { list-style: none; padding: 0; margin: 0 0 16px; }
        .ss-reqs li { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 700; color: #111827; padding: 6px 0; }
        .ss-check { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 6px; background: #16a34a; color: #fff; font-weight: 800; font-size: 14px; flex: none; }
        .ss-zip { display: flex; flex-wrap: wrap; gap: 10px; }
        .ss-zip input { flex: 1 1 100%; min-width: 0; font-size: 18px; padding: 14px 14px; border: 2px solid #d1d5db; border-radius: 10px; }
        .ss-zip input:focus { outline: none; border-color: #16a34a; }
        .ss-zip button { flex: 1 1 100%; background: #16a34a; color: #fff; border: 0; border-radius: 10px; padding: 15px 18px; font-size: 18px; font-weight: 800; cursor: pointer; text-align: center; text-decoration: none; display: inline-block; }
        .ss-zip button:hover { background: #15803d; }
        .ss-zip-error { width: 100%; color: #dc2626; margin: 0; font-size: 15px; }
        .ss-zip-note { width: 100%; margin: 2px 0 0; font-size: 14px; color: #6b7280; text-align: center; }
        .ss-article { margin: 28px 0; font-size: 17px; line-height: 1.65; }
        .ss-article h2 { font-size: 23px; line-height: 1.3; color: #111827; margin: 28px 0 10px; }
        .ss-article p { margin: 0 0 14px; }
        .ss-inline-cta { background: #ecfdf5; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; margin: 22px 0; text-align: center; }
        .ss-inline-cta > p { font-weight: 700; margin: 0 0 12px; }
        .ss-inline-cta .ss-zip p { margin: 0; line-height: 1.4; }
        .ss-steps { padding-left: 22px; margin: 0; }
        .ss-steps li { margin: 0 0 10px; }
        .ss-faq .ss-q { font-weight: 800; color: #111827; margin: 16px 0 4px; }
        .ss-bottom { margin-top: 8px; }
        .ss-kicker { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #6b7280; margin: 6px 0 0; font-weight: 700; }
        .ss-hero { width: 100%; border-radius: 14px; margin: 0 0 16px; display: block; aspect-ratio: 16/9; object-fit: cover; }
        .ss-img { width: 100%; max-width: 520px; display: block; margin: 18px auto 22px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,.12); }
        .ss-img.ss-wide { max-width: 100%; }
        .ss-gets { list-style: none; padding: 0; margin: 0 0 8px; }
        .ss-gets li { display: flex; align-items: center; gap: 10px; font-weight: 700; color: #111827; padding: 6px 0; }
        .ss-disclaimer { font-size: 13px; color: #6b7280; line-height: 1.5; margin-top: 24px; }
        .ss-disclaimer a { color: #6b7280; }
        .ss-phone-zip { display: none; }
        @media (max-width: 640px) {
          .ss-phone-zip { display: block; margin: 0 0 16px; }
          .ss-wide-zip { display: none; }
          .ss-reqs { margin-bottom: 0; }
        }
        @media (max-width: 480px) { .ss-main h1 { font-size: 25px; } .ss-sub { font-size: 16px; } }
      `}</style>
    </div>
  );
}
