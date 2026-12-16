"use client";

import { useState } from "react";
import HomeLogoButton from "./HomeLogoButton";

// Advertorial-style landing page for solar (ChatGPT / native ads): explains the offer first, then sends the
// zip into the solar form (/solar-v1pvcs?zip=…), keeping the ad's query string so tracking carries over.
// Copy rules (Tyler): "[State] homeowners", no government / tax-credit claims, no fake testimonials or
// bylines, and the site never names the parent company.

const FUNNEL = "/solar-v1pvcs";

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

  return (
    <div className="ss-page">
      <header className="topbar">
        <HomeLogoButton />
      </header>

      <main className="ss-main">
        <h1>{who}: See If No-Upfront-Cost Solar Is Available in Your Zip Code</h1>
        <p className="ss-sub">If your power bill is over $100 a month, solar could lower what you pay each month.</p>

        <div className="ss-card">
          <p className="ss-card-title">You may qualify if:</p>
          <ul className="ss-reqs">
            <li><Check /><span>You <strong>own your home</strong></span></li>
            <li><Check /><span>Your power bill is <strong>over $100 a month</strong></span></li>
            <li><Check /><span>A local installer <strong>serves your zip code</strong></span></li>
          </ul>
          <ZipBox id="check-top" />
        </div>

        <article className="ss-article">
          <h2>Why so many homeowners are looking at solar right now</h2>
          <p>
            Electricity rates keep climbing, and for most homes the power bill is one of the few monthly costs
            that only seems to go one direction. Solar lets you make much of your own electricity, so less of it
            comes from the utility at their rates.
          </p>
          <p>
            What used to stop most people was the price tag. A full system was a large upfront expense, and only
            some homeowners could take that on.
          </p>

          <h2>How no-upfront-cost solar works</h2>
          <p>
            Many installers now offer options where <strong>you pay nothing to have the panels installed</strong>.
            Instead of buying the system outright, you pay a set monthly amount for the power it produces or for
            the system itself. For many homeowners that payment is lower than what they were paying the utility,
            so they start saving from the first month.
          </p>
          <p>
            Which options you can get depends on where you live: your utility, local rules and which installers
            work in your area. That is why it starts with your zip code.
          </p>

          <div className="ss-inline-cta">
            <p>Find out which solar options are available {where}.</p>
            <a href="#check-bottom" className="ss-btn">See If My Zip Code Qualifies →</a>
          </div>

          <h2>What happens when you check</h2>
          <ol className="ss-steps">
            <li><strong>Enter your zip code.</strong> We check whether local solar installers serve your area.</li>
            <li><strong>Answer a few quick questions</strong> about your home and your power bill.</li>
            <li><strong>Hear from a local solar specialist</strong> who can show you what you&apos;d save and walk you through your options. No obligation.</li>
          </ol>

          <h2>Common questions</h2>
          <div className="ss-faq">
            <p className="ss-q">Does it cost anything to check?</p>
            <p>No. Checking your zip code and getting your options is free, and you&apos;re never obligated to buy.</p>
            <p className="ss-q">Do I need perfect credit?</p>
            <p>Not always. Requirements vary by installer and program, and a specialist can tell you what&apos;s available for your situation.</p>
            <p className="ss-q">What if I rent?</p>
            <p>You need to own the home to install solar, so these options are for homeowners only.</p>
            <p className="ss-q">How much will I save?</p>
            <p>It depends on your home, your roof, your utility rates and how much power you use. Your specialist will give you an estimate for your home.</p>
          </div>
        </article>

        <div className="ss-card ss-bottom">
          <p className="ss-card-title">Check your zip code now</p>
          <ZipBox id="check-bottom" />
        </div>

        <p className="ss-disclaimer">
          Remodel Wiz is a free service that connects homeowners with independent local contractors. Not all
          homeowners or zip codes will qualify. Savings vary by home, usage, utility rates and the option you
          choose. <a href="/privacy-policy">Privacy Policy</a> · <a href="/terms">Terms</a>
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
        .ss-reqs li { display: flex; align-items: center; gap: 10px; font-size: 17px; padding: 6px 0; }
        .ss-check { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 6px; background: #16a34a; color: #fff; font-weight: 800; font-size: 14px; flex: none; }
        .ss-zip { display: flex; flex-wrap: wrap; gap: 10px; }
        .ss-zip input { flex: 1 1 160px; min-width: 0; font-size: 18px; padding: 14px 14px; border: 2px solid #d1d5db; border-radius: 10px; }
        .ss-zip input:focus { outline: none; border-color: #16a34a; }
        .ss-zip button, .ss-btn { flex: 1 1 200px; background: #16a34a; color: #fff; border: 0; border-radius: 10px; padding: 15px 18px; font-size: 18px; font-weight: 800; cursor: pointer; text-align: center; text-decoration: none; display: inline-block; }
        .ss-zip button:hover, .ss-btn:hover { background: #15803d; }
        .ss-zip-error { width: 100%; color: #dc2626; margin: 0; font-size: 15px; }
        .ss-zip-note { width: 100%; margin: 2px 0 0; font-size: 14px; color: #6b7280; text-align: center; }
        .ss-article { margin: 28px 0; font-size: 17px; line-height: 1.65; }
        .ss-article h2 { font-size: 23px; line-height: 1.3; color: #111827; margin: 28px 0 10px; }
        .ss-article p { margin: 0 0 14px; }
        .ss-inline-cta { background: #ecfdf5; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; margin: 22px 0; text-align: center; }
        .ss-inline-cta p { font-weight: 700; margin: 0 0 12px; }
        .ss-steps { padding-left: 22px; margin: 0; }
        .ss-steps li { margin: 0 0 10px; }
        .ss-faq .ss-q { font-weight: 800; color: #111827; margin: 16px 0 4px; }
        .ss-bottom { margin-top: 8px; }
        .ss-disclaimer { font-size: 13px; color: #6b7280; line-height: 1.5; margin-top: 24px; }
        .ss-disclaimer a { color: #6b7280; }
        @media (max-width: 480px) { .ss-main h1 { font-size: 25px; } .ss-sub { font-size: 16px; } }
      `}</style>
    </div>
  );
}
