"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getTrafficSource } from "../lib/trafficSource";
import { getVisitId } from "../lib/visitId";
import Image from "next/image";

//const OTP_API_BASE = "https://homeservices-backend-1fe53ea28f51.herokuapp.com";
const OTP_API_BASE = "https://homeservicesbackend-49679431e329.herokuapp.com";
const PHONE_VERIFICATION_ENABLED = false;
function isValidZip(zip) {
  return /^\d{5}(-\d{4})?$/.test(String(zip || "").trim());
}

function getCanonicalLandingPage() {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.pathname = url.pathname.replace(/^\/affiliate\/[^/]+\//, "/");
  return url.origin + url.pathname;
}

function getFbp() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/_fbp=([^;]+)/);
  return match ? match[1] : "";
}

function getFbc() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  const fbclid = params.get("fbclid");
  if (fbclid) return `fb.1.${Date.now()}.${fbclid}`;
  const match = document.cookie.match(/_fbc=([^;]+)/);
  return match ? match[1] : "";
}

function getFbclid() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return params.get("fbclid") || "";
}

function getTrackingParams() {
  if (typeof window === "undefined") {
    return {
      affiliateId: "",
      sub1: "",
      sub2: "",
      clickId: "",
      transactionId: "",
      utmSource: "",
      utmMedium: "",
      utmCampaign: "",
      utmTerm: "",
      utmContent: "",
      referrer: "",
      landingPage: "",
      fbc: "",
      fbp: "",
    };
  }

  const params = new URLSearchParams(window.location.search);

  const fromUrl = {
    affiliateId: params.get("aff") || params.get("affiliate_id") || "",
    sub1: params.get("sub1") || "",
    sub2: params.get("sub2") || "",
    clickId: params.get("click_id") || params.get("clickid") || "",
    transactionId: params.get("transaction_id") || "",
    utmSource: params.get("utm_source") || "",
    utmMedium: params.get("utm_medium") || "",
    utmCampaign: params.get("utm_campaign") || "",
    utmTerm: params.get("utm_term") || "",
    utmContent: params.get("utm_content") || "",
    referrer: document.referrer || "",
    landingPage: getCanonicalLandingPage(),
    fbc: getFbc(),
    fbp: getFbp(),
    fbclid: getFbclid(),
  };

  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem("affiliate_tracking") || "{}");
  } catch {
    stored = {};
  }

  return {
    affiliateId: fromUrl.affiliateId || stored.affiliateId || "",
    sub1: fromUrl.sub1 || stored.sub1 || "",
    sub2: fromUrl.sub2 || stored.sub2 || "",
    clickId: fromUrl.clickId || stored.clickId || "",
    transactionId: fromUrl.transactionId || stored.transactionId || "",
    utmSource: fromUrl.utmSource || stored.utmSource || "",
    utmMedium: fromUrl.utmMedium || stored.utmMedium || "",
    utmCampaign: fromUrl.utmCampaign || stored.utmCampaign || "",
    utmTerm: fromUrl.utmTerm || stored.utmTerm || "",
    utmContent: fromUrl.utmContent || stored.utmContent || "",
    referrer: fromUrl.referrer || stored.referrer || "",
    landingPage: fromUrl.landingPage || stored.landingPage || "",
    // Meta click IDs for Conversions API matching (were read above but never returned until 2026-11-05)
    fbc: fromUrl.fbc || stored.fbc || "",
    fbp: fromUrl.fbp || "",
    fbclid: fromUrl.fbclid || stored.fbclid || "",
  };
}

// OpenAI Ads ids the pixel keeps in first-party cookies: oppref (ad click, also in the landing URL) and
// obref (browser). The server passes them on its sale event so OpenAI can credit the ad.
function getCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[1]) : "";
}
function getOppref() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("oppref") || getCookie("__oppref");
}

// Meta's pixel can set _fbp/_fbc after the page loads, so re-read them when the lead is sent
function withMetaIds(form) {
  return {
    ...form,
    fbc: form.fbc || getFbc(),
    fbp: form.fbp || getFbp(),
    oppref: form.oppref || getOppref(),
    obref: form.obref || getCookie("__obref"),
  };
}

const OUR_PIXEL_ID = "1277043514524468";

// After a lead is saved: our pixel gets the event the server picked ("Lead" when the zip has LLR buyers,
// otherwise "SubmitApplication"), with the server's event id so Meta dedupes it with the server's copy.
// Any affiliate pixel on the page still gets "Lead" on every submit. Older server reply → "Lead".
function fireLeadEvent(submitData) {
  if (typeof window === "undefined") return;
  const event = submitData?.metaEvent || "Lead";
  // OpenAI Ads: lead_created only for sellable leads (same rule as Meta's Lead) that came from a ChatGPT ad
  if (event === "Lead" && window.oaiq && getTrafficSource() === "chatgpt") {
    try {
      window.oaiq("measure", "lead_created", { type: "customer_action" },
        submitData?.metaEventId ? { event_id: submitData.metaEventId } : undefined);
    } catch (_) {}
  }
  if (!window.fbq) return;
  const options = submitData?.metaEventId ? { eventID: submitData.metaEventId } : undefined;
  let pixelIds = [];
  try {
    pixelIds = (window.fbq.getState?.().pixels || []).map((p) => String(p.id));
  } catch (_) {}
  if (!pixelIds.length) {
    window.fbq("track", event, { currency: "USD" }, options);
    return;
  }
  for (const id of pixelIds) {
    if (id === OUR_PIXEL_ID) window.fbq("trackSingle", id, event, { currency: "USD" }, options);
    else window.fbq("trackSingle", id, "Lead", { currency: "USD" });
  }
}


function persistTrackingParams() {
  if (typeof window === "undefined") return;

  const params = new URLSearchParams(window.location.search);

  const tracking = {
    affiliateId: params.get("aff") || params.get("affiliate_id") || "",
    sub1: params.get("sub1") || "",
    sub2: params.get("sub2") || "",
    clickId: params.get("click_id") || params.get("clickid") || "",
    transactionId: params.get("transaction_id") || "",
    utmSource: params.get("utm_source") || "",
    utmMedium: params.get("utm_medium") || "",
    utmCampaign: params.get("utm_campaign") || "",
    utmTerm: params.get("utm_term") || "",
    utmContent: params.get("utm_content") || "",
    referrer: document.referrer || "",
    landingPage: getCanonicalLandingPage(),
    fbc: getFbc(),
    fbclid: getFbclid(),
  };

  const hasAnyTracking =
    tracking.affiliateId ||
    tracking.sub1 ||
    tracking.sub2 ||
    tracking.clickId ||
    tracking.transactionId ||
    tracking.utmSource ||
    tracking.utmMedium ||
    tracking.utmCampaign ||
    tracking.utmTerm ||
    tracking.utmContent;

  if (hasAnyTracking) {
    localStorage.setItem("affiliate_tracking", JSON.stringify(tracking));
  } else {
    localStorage.removeItem("affiliate_tracking");
  }
}

function extractAddressParts(place) {
  const components = place?.address_components || [];

  let streetNumber = "";
  let route = "";
  let city = "";
  let state = "";
  let zip = "";

  for (const comp of components) {
    const types = comp.types || [];

    if (types.includes("street_number")) streetNumber = comp.long_name;
    if (types.includes("route")) route = comp.long_name;
    if (types.includes("locality")) city = comp.long_name;
    if (types.includes("postal_town") && !city) city = comp.long_name;
    if (types.includes("administrative_area_level_1")) state = comp.short_name;
    if (types.includes("postal_code")) zip = comp.long_name;
  }

  const street = [streetNumber, route].filter(Boolean).join(" ").trim();

  return {
    street,
    city,
    state,
    zip,
  };
}

function formatPhoneDisplay(value) {
  const digits = String(value || "")
    .replace(/\D/g, "")
    .slice(0, 10);

  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function getTrustedFormCertUrl() {
  if (typeof document === "undefined") return "";
  return (
    document.querySelector('input[name="xxTrustedFormCertUrl"]')?.value || ""
  );
}

function getJornayaLeadId() {
  if (typeof document === "undefined") return "";
  return (
    document.querySelector('input[name="universal_leadid"]')?.value ||
    document.querySelector('input[name="leadid_token"]')?.value ||
    ""
  );
}

function getConsentSessionId() {
  if (typeof window === "undefined") return "";

  return (
    sessionStorage.getItem("rrwebSessionId") ||
    localStorage.getItem("rec_sid") ||
    window?.ConsentRecorder?.getSessionId?.() ||
    ""
  );
}

function getConsentValue() {
  const sessionId = getConsentSessionId();
  return sessionId ? `${sessionId}` : "";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForValue(getter, { timeout = 4000, interval = 200 } = {}) {
  const started = Date.now();

  while (Date.now() - started < timeout) {
    const value = getter();
    if (value) return value;
    await sleep(interval);
  }

  return getter() || "";
}

function syncTrackingFieldsToRecorder() {
  if (typeof window === "undefined") return;

  const trustedFormCertUrl = getTrustedFormCertUrl();
  const jornayaLeadId = getJornayaLeadId();
  const consent = getConsentValue();

  window.__RECORDER_FORMDATA = {
    ...(window.__RECORDER_FORMDATA || {}),
    trustedFormCertUrl,
    jornayaLeadId,
    consent,
  };
}

function generateCouponCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function CrossSellCard({ opt, sharedForm }) {
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const steps = opt.crossSellSteps || [];
  const activeStepIndex = steps.findIndex((step) => answers[step.key] === undefined);
  const allAnswered = steps.length > 0 && activeStepIndex === -1;

  function selectAnswer(key, value) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit() {
    setLoading(true);
    setSubmitError("");
    try {
      const finalForm = {
        ...sharedForm,
        ...answers,
        upsellUrl: sharedForm.landingPage || "",
        landingPage: `https://remodelwiz.com/${opt.slug}`,
      };
      const res = await fetch(`${OTP_API_BASE}/api/leads/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceSlug: opt.slug,
          serviceHeading: opt.serviceHeading || "",
          affiliateSlug: sharedForm.affiliateId || "",
          form: withMetaIds(finalForm),
          honeypot: "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to submit.");
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="cs-card cs-card--done">
        <div className="cs-card-inner cs-card-inner--done">
          <div className="cs-card-check">✓</div>
          <p className="cs-card-done-label">{opt.label}</p>
          <p className="cs-card-done-msg">A specialist will call you shortly!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cs-card">
      <div className="cs-card-inner">
        <div className="cs-card-header">
          <p className="cs-card-title">{opt.label}</p>
          {opt.tagline && <p className="cs-card-tagline">{opt.tagline}</p>}
        </div>
        {steps.map((step, i) => {
          const isVisible = activeStepIndex === -1 || i <= activeStepIndex;
          if (!isVisible) return null;
          return (
            <div key={step.key} className="cs-step">
              <p className="cs-step-question">{step.question}</p>
              <div className="cs-options">
                {step.options.map((option) => {
                  const val = typeof option === "object" ? option.value : option;
                  const lbl = typeof option === "object" ? option.label : option;
                  const selected = answers[step.key] === val;
                  return (
                    <button
                      key={val}
                      className={`cs-option${selected ? " cs-option--selected" : ""}`}
                      onClick={() => selectAnswer(step.key, val)}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {allAnswered && (
          <button className="cs-submit" onClick={handleSubmit} disabled={loading}>
            {loading ? "Submitting…" : "Get My Quote →"}
          </button>
        )}
        {submitError && <p className="cs-error">{submitError}</p>}
      </div>
    </div>
  );
}

function ThankYouScreen({ config, form }) {
  const serviceLabel =
    config?.thankYouServiceLabel ||
    config?.serviceLabel ||
    "home improvement";

  const couponCode = config?.showCouponCode ? generateCouponCode() : null;
  const heading = config?.thankYouHeading || "Thank You!";

  return (
    <section className="thankyou-page" data-rec-finalize="true">
      <div className="thankyou-page-logo">
        <div className="rw-logo">
          <span className="rw-logo-badge">RW</span>
          <div className="rw-logo-text">
            <span className="rw-logo-top">REMODEL</span>
            <span className="rw-logo-bottom">WIZ</span>
          </div>
        </div>
      </div>

      {couponCode ? (
        <>
          <h1 className="thankyou-page-title">Here&apos;s Your Code!</h1>
          <p className="thankyou-coupon-message">Give It To Your Local Contractor To Claim Your No Upfront Cost Offer.</p>
          <div className="thankyou-coupon-code">{couponCode}</div>
          <p className="thankyou-coupon-expiry">Code is Valid for 15 Days</p>
        </>
      ) : (
        <>
          <h1 className="thankyou-page-title">{heading}</h1>
          <p className="thankyou-page-subtitle">
            {config?.thankYouSubtitle || <>Thank you! We&apos;ve received your information.<br />A {serviceLabel} expert will review your details and reach out to you soon.</>}
          </p>
        </>
      )}

      {config?.crossSellOptions && config.crossSellOptions.length > 0 ? (
        <div className="crosssell-section">
          <div className="cs-grid">
            {config.crossSellOptions.map((opt) => (
              <CrossSellCard key={opt.slug} opt={opt} sharedForm={form || {}} />
            ))}
          </div>
        </div>
      ) : (
        <div className="thankyou-page-grid">
          <article className="thankyou-page-card">
            <div className="thankyou-page-icon">🎉</div>
            <div className="thankyou-card-num">1</div>
            <h3 className="thankyou-card-title">You Qualify!</h3>
            <p>
              We&apos;re excited to help you explore your {serviceLabel} options.
              A {serviceLabel} expert will review your information now.
            </p>
          </article>

          <article className="thankyou-page-card">
            <div className="thankyou-page-icon">📞</div>
            <div className="thankyou-card-num">2</div>
            <h3 className="thankyou-card-title">Answer Your Phone</h3>
            <p>
              A {serviceLabel} expert will be calling you shortly from a local number.<br />
              <strong>Please have your phone nearby so we don&apos;t miss you.</strong>
            </p>
          </article>

          <article className="thankyou-page-card">
            <div className="thankyou-page-icon">✍️</div>
            <div className="thankyou-card-num">3</div>
            <h3 className="thankyou-card-title">Get Your Free Quote</h3>
            <p>
              The expert will go over your options, answer your questions, and provide
              your free {serviceLabel} quote.<br />
              <strong>There&apos;s no obligation.</strong>
            </p>
          </article>
        </div>
      )}

      <div className="thankyou-security">
        🛡️ Your information is secure and will never be shared with other companies.
      </div>
    </section>
  );
}

export default function ServiceFunnel({ config }) {
  //const steps = useMemo(() => config?.steps || [], [config]);

  const steps = useMemo(() => {
  const rawSteps = config?.steps || [];
  if (PHONE_VERIFICATION_ENABLED) return rawSteps;
  return rawSteps.filter((step) => step.key !== "verificationCode");
}, [config]);

  const allSteps = useMemo(
    () => [
      ...steps,
      {
        key: "__thankyou__",
        type: "thankyou",
        title: "Thank You!",
      },
      {
        key: "__disqualified__",
        type: "disqualified",
        title: "Thank You!",
      },
      {
        key: "__upsell__",
        type: "upsell",
      },
    ],
    [steps]
  );

  const addressInputRef = useRef(null);
  const autocompleteRef = useRef(null);
  const autocompleteListenerRef = useRef(null);
  const submitLockRef = useRef(false);

  const initialForm = useMemo(() => {
    const obj = {};

    steps.forEach((step) => {
      if (step.defaultValue !== undefined) {
        obj[step.key] = step.defaultValue;
      } else {
        obj[step.key] = "";
      }
    });

    obj.city = "";
    obj.state = "";
    obj.lat = "";
    obj.lng = "";
    obj.addressValidated = false;
    obj.phoneVerified = false;
    obj.verificationToken = "";
    obj.trustedFormCertUrl = "";
    obj.jornayaLeadId = "";
    obj.consent = "";
    obj.affiliateId = "";
    obj.sub1 = "";
    obj.sub2 = "";
    obj.clickId = "";
    obj.utmSource = "";
    obj.utmMedium = "";
    obj.utmCampaign = "";
    obj.utmTerm = "";
    obj.utmContent = "";
    obj.referrer = "";
    obj.landingPage = "";
    obj.roofSun = "No Shade";
    return obj;
  }, [steps]);

  const [stepIndex, setStepIndex] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [userCoords, setUserCoords] = useState(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpInfo, setOtpInfo] = useState("");
  const [dynamicOptions, setDynamicOptions] = useState({});
  const [dynamicOptionsLoading, setDynamicOptionsLoading] = useState(false);
  const [selectSearch, setSelectSearch] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [upsellInfo, setUpsellInfo] = useState(null);
  const [disqualifyInfo, setDisqualifyInfo] = useState({
    title: "Thank You!",
    message: "",
  });
  const [selectOpen, setSelectOpen] = useState(true);

  const currentStep = allSteps[stepIndex];
  const progressSteps = useMemo(
  () => allSteps.filter((step) => step.type !== "disqualified" && step.type !== "thankyou" && step.key !== "verificationCode"),
  [allSteps]
);

const progressPercent = useMemo(() => {
  if (!progressSteps.length) return 0;

  if (currentStep?.type === "thankyou" || currentStep?.type === "disqualified" || currentStep?.progressComplete) {
    return 100;
  }

  const visibleIndex = progressSteps.findIndex(
    (step) => step.key === currentStep?.key
  );

  if (visibleIndex === -1) return 0;

  return ((visibleIndex + 1) / progressSteps.length) * 100;
}, [progressSteps, currentStep]);

  const isAddressStep = currentStep?.key === "address";
  const isZipStep = currentStep?.key === "zip";
  const isPhoneStep = currentStep?.key === "phone";
  const isVerificationStep = currentStep?.key === "verificationCode";
  const isThankYouStep = currentStep?.type === "thankyou";

  const filteredSelectOptions = useMemo(() => {
    if (!currentStep || currentStep.type !== "select") return [];

    const all =
      dynamicOptions[currentStep.key] && dynamicOptions[currentStep.key].length
        ? dynamicOptions[currentStep.key]
        : currentStep.options || [];

    const q = String(selectSearch || "").trim().toLowerCase();
    if (!q) return all;

    return all.filter((item) => item.toLowerCase().includes(q));
  }, [currentStep, selectSearch, dynamicOptions]);

  function updateField(key, value) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function goBack() {
    setError("");
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    }
  }

  useEffect(() => {
  persistTrackingParams();

  const tracking = getTrackingParams();

  setForm((prev) => ({
    ...prev,
    affiliateId: tracking.affiliateId || config?.affiliateSlug || "",
    sub1: tracking.sub1,
    sub2: tracking.sub2,
    clickId: tracking.clickId,
    utmSource: tracking.utmSource,
    utmMedium: tracking.utmMedium,
    utmCampaign: tracking.utmCampaign,
    utmTerm: tracking.utmTerm,
    utmContent: tracking.utmContent,
    referrer: tracking.referrer,
    landingPage: tracking.landingPage,
    fbc: tracking.fbc,
    fbp: tracking.fbp,
    fbclid: tracking.fbclid,
  }));

  // Track page view
  fetch(`${OTP_API_BASE}/api/funnel/step`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      funnel: config?.slug || "",
      step: "pageview",
      sessionId: getVisitId(),
      zip: "",
      state: "",
      affiliateId: tracking.affiliateId || config?.affiliateSlug || "",
      source: getTrafficSource(),
    }),
  }).catch(() => {});
}, []);

  // A landing page (e.g. /solar-savings) can pass ?zip=12345: the visitor already entered it there, so fill it
  // and start on step 2. The zip step is still counted (pixel + funnel report) as if they had clicked through it.
  const urlZipAppliedRef = useRef(false);
  useEffect(() => {
    if (urlZipAppliedRef.current || !steps.length) return;
    urlZipAppliedRef.current = true;
    try {
      const zip = new URLSearchParams(window.location.search).get("zip") || "";
      if (!/^\d{5}$/.test(zip) || sessionStorage.getItem("crossSellPrefill")) return;
      setForm((prev) => ({ ...prev, zip }));
      if (steps[0]?.key !== "zip") return;
      if (window.fbq) {
        window.fbq("trackCustom", "FunnelStep", { step: "zip", funnel: config?.slug || "", content_name: "zip", content_category: config?.slug || "" });
        window.fbq("track", "ViewContent", { content_name: "zip", content_category: config?.slug || "" });
      }
      fetch(`${OTP_API_BASE}/api/funnel/step`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ funnel: config?.slug || "", step: "zip", sessionId: getVisitId(), zip, state: "", affiliateId: "", source: getTrafficSource() }),
      }).catch(() => {});
      setStepIndex(1);
    } catch (_) {}
  }, [steps]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply cross-sell prefill after hydration, once steps are available
  const prefillAppliedRef = useRef(false);
  useEffect(() => {
    if (prefillAppliedRef.current || !steps.length) return;
    try {
      const raw = sessionStorage.getItem("crossSellPrefill");
      console.log("[crossSell] sessionStorage raw:", raw);
      if (!raw) { prefillAppliedRef.current = true; return; }
      prefillAppliedRef.current = true;
      const prefillData = JSON.parse(raw);
      console.log("[crossSell] prefillData:", prefillData);
      sessionStorage.removeItem("crossSellPrefill");
      setForm((prev) => ({ ...prev, ...prefillData }));
      let skipTo = 0;
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        console.log(`[crossSell] step[${i}] key=${step.key} prefillSkip=${step.prefillSkip}`);
        if (!step.prefillSkip) break;
        const keys = step.fields ? step.fields.map((f) => f.key) : [step.key];
        const allFilled = keys.every((k) => {
          const val = prefillData[k];
          console.log(`[crossSell]   field ${k} = "${val}" filled=${val !== undefined && val !== null && String(val).trim() !== ""}`);
          return val !== undefined && val !== null && String(val).trim() !== "";
        });
        if (!allFilled) break;
        skipTo = i + 1;
      }
      console.log("[crossSell] skipTo:", skipTo);
      if (skipTo > 0) setStepIndex(skipTo);
    } catch (_) {}
  }, [steps]);

  function validateCurrentStep() {
    if (!currentStep) return false;
    if (isThankYouStep) return true;

    if (currentStep.fields) {
      for (const field of currentStep.fields) {
        if (!String(form[field.key] || "").trim()) {
          setError(field.errorMessage || "This field is required.");
          return false;
        }
      }
      return true;
    }

    const rawValue = form[currentStep.key];
    const value = String(rawValue || "").trim();

    if (currentStep.type === "options") {
      if (!value) {
        setError("Please choose an option to continue.");
        return false;
      }
      return true;
    }

    if (currentStep.type === "select") {
      if (!value) {
        setError("Please select an option to continue.");
        return false;
      }
      return true;
    }

    if (currentStep.type === "range") {
      if (value === "") {
        setError("Please choose a value to continue.");
        return false;
      }
      return true;
    }

    if (currentStep.key === "zip") {
      if (!isValidZip(value)) {
        setError("Please enter a valid ZIP code.");
        return false;
      }
      return true;
    }

    if (currentStep.key === "address") {
      if (!value) {
        setError("Please enter your address.");
        return false;
      }

      if (!form.addressValidated) {
        setError("Please choose a full address from the dropdown suggestions.");
        return false;
      }

      if (!form.city || !form.state || !form.zip || !form.lat || !form.lng) {
        setError("Please select a complete valid address from the dropdown.");
        return false;
      }

      return true;
    }

    if (currentStep.key === "email") {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      if (!emailOk) {
        setError("Please enter a valid email address.");
        return false;
      }
      return true;
    }

    if (currentStep.key === "phone") {
      const digits = value.replace(/\D/g, "");
      if (digits.startsWith("1")) {
        setError("It looks like your number includes a country code. Please enter your 10-digit number without the leading 1.");
        return false;
      }
      if (digits.length < 10) {
        setError("Please enter a valid phone number.");
        return false;
      }
      return true;
    }

    if (currentStep.key === "verificationCode") {
      if (!/^\d{6}$/.test(value)) {
        setError("Please enter the 6-digit verification code.");
        return false;
      }
      return true;
    }

    if (!value) {
      setError("This field is required.");
      return false;
    }

    return true;
  }

  async function sendOtp() {
    setOtpSending(true);
    setError("");
    setOtpInfo("");

    try {
      const res = await fetch(`${OTP_API_BASE}/api/otp/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: form.phone,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to send verification code.");
      }

      setOtpInfo(
        data.phoneMasked
          ? `Verification code sent to ${data.phoneMasked}`
          : "Verification code sent."
      );

      setStepIndex((prev) => prev + 1);
    } catch (err) {
      setError(err.message || "Failed to send verification code.");
    } finally {
      setOtpSending(false);
    }
  }

  useEffect(() => {
  const t = setTimeout(() => {
    console.log("TF script:", !!document.querySelector('script[src*="trustedform.com"]'));
    console.log("Jornaya script:", !!document.querySelector('script[src*="lidstatic.com"]'));
    console.log("TF input:", document.querySelector('input[name="xxTrustedFormCertUrl"]')?.value);
    console.log("Jornaya universal_leadid:", document.querySelector('input[name="universal_leadid"]')?.value);
    console.log("Jornaya leadid_token:", document.querySelector('input[name="leadid_token"]')?.value);
  }, 5000);

  return () => clearTimeout(t);
}, []);

  async function verifyOtpAndSubmit() {
    setOtpVerifying(true);
    setError("");
    setOtpInfo("");

    try {
      const verifyRes = await fetch(`${OTP_API_BASE}/api/otp/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: form.phone,
          code: form.verificationCode,
        }),
      });

      const verifyData = await verifyRes.json();

      if (!verifyRes.ok) {
        throw new Error(verifyData.error || "Verification failed.");
      }

      if (
        !verifyData.ok ||
        verifyData.verified !== true ||
        !verifyData.verificationToken
      ) {
        throw new Error(verifyData.error || "Verification failed.");
      }

      const trustedFormCertUrl = await waitForValue(getTrustedFormCertUrl, {
        timeout: 4000,
        interval: 200,
      });

      const jornayaLeadId = await waitForValue(getJornayaLeadId, {
        timeout: 4000,
        interval: 200,
      });

      const finalForm = {
        ...form,
        phoneVerified: true,
        verificationToken: verifyData.verificationToken,
        trustedFormCertUrl,
        jornayaLeadId,
        consent: getConsentValue(),
      };

      window.__RECORDER_FORMDATA = {
        ...(window.__RECORDER_FORMDATA || {}),
        trustedFormCertUrl,
        jornayaLeadId,
        consent: finalForm.consent,
      };

      console.log("TrustedFormCertUrl:", trustedFormCertUrl);
      console.log("JornayaLeadId:", jornayaLeadId);
      console.log("Consent:", finalForm.consent);

      const submitRes = await fetch(`${OTP_API_BASE}/api/leads/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceSlug: config?.slug || "",
          serviceHeading: config?.heading || "",
          affiliateSlug: config?.affiliateSlug || "",
          form: withMetaIds(finalForm),
          honeypot: document.getElementById("website")?.value || "",
        }),
      });

      const submitData = await submitRes.json();

      if (!submitRes.ok || !submitData.ok) {
        throw new Error(submitData.error || "Failed to save your information.");
      }

      setForm(finalForm);
      // Store form data for cross-sell prefill — write at submit time so it's ready on card click
      console.log("[crossSell] writing to sessionStorage, zip=", finalForm.zip);
      try {
        sessionStorage.setItem("crossSellPrefill", JSON.stringify({
          zip: finalForm.zip,
          homeowner: finalForm.homeowner,
          propertyType: finalForm.propertyType,
          address: finalForm.address,
          city: finalForm.city,
          state: finalForm.state,
          lat: finalForm.lat,
          lng: finalForm.lng,
          firstName: finalForm.firstName,
          lastName: finalForm.lastName,
          email: finalForm.email,
          creditRating: finalForm.creditRating,
          phone: finalForm.phone,
        }));
      } catch (_) {}
      setStepIndex(allSteps.findIndex((step) => step.type === "thankyou"));

      // Meta: Lead or SubmitApplication, as decided by the server
      fireLeadEvent(submitData);

      console.log("FORM DATA:", finalForm);
      console.log("SERVICE:", config?.heading);
      console.log("LEAD ID:", submitData.leadId);
    } catch (err) {
      setForm((prev) => ({
        ...prev,
        phoneVerified: false,
        verificationToken: "",
      }));
      setError(err.message || "Failed to verify and submit.");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function submitLeadWithoutOtp() {
  setOtpVerifying(true);
  setError("");
  setOtpInfo("");

  try {
    const trustedFormCertUrl = await waitForValue(getTrustedFormCertUrl, {
      timeout: 4000,
      interval: 200,
    });

    const jornayaLeadId = await waitForValue(getJornayaLeadId, {
      timeout: 4000,
      interval: 200,
    });

    const finalForm = {
      ...form,
      phoneVerified: false,
      verificationToken: "",
      trustedFormCertUrl,
      jornayaLeadId,
      consent: getConsentValue(),
    };

    window.__RECORDER_FORMDATA = {
      ...(window.__RECORDER_FORMDATA || {}),
      trustedFormCertUrl,
      jornayaLeadId,
      consent: finalForm.consent,
    };

    const submitRes = await fetch(`${OTP_API_BASE}/api/leads/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        serviceSlug: config?.slug || "",
        serviceHeading: config?.heading || "",
        affiliateSlug: config?.affiliateSlug || "",
        form: withMetaIds(finalForm),
        honeypot: document.getElementById("website")?.value || "",
      }),
    });

    const submitData = await submitRes.json();

    if (!submitRes.ok || !submitData.ok) {
      throw new Error(submitData.error || "Failed to save your information.");
    }

    setForm(finalForm);
    // Store form data for cross-sell prefill
    console.log("[crossSell] writing to sessionStorage, zip=", finalForm.zip);
    try {
      sessionStorage.setItem("crossSellPrefill", JSON.stringify({
        zip: finalForm.zip,
        homeowner: finalForm.homeowner,
        propertyType: finalForm.propertyType,
        address: finalForm.address,
        city: finalForm.city,
        state: finalForm.state,
        lat: finalForm.lat,
        lng: finalForm.lng,
        firstName: finalForm.firstName,
        lastName: finalForm.lastName,
        email: finalForm.email,
        creditRating: finalForm.creditRating,
        phone: finalForm.phone,
      }));
    } catch (_) {}
    setStepIndex(allSteps.findIndex((step) => step.type === "thankyou"));

    // Meta: Lead or SubmitApplication, as decided by the server
    fireLeadEvent(submitData);
  } catch (err) {
    setError(err.message || "Failed to submit lead.");
  } finally {
    setOtpVerifying(false);
  }
}

  async function loadDynamicOptions(step) {
    if (!step?.dynamicOptionsFrom) return;

    if (step.dynamicOptionsFrom === "utilityLookup") {
      try {
        setDynamicOptionsLoading(true);
        setError("");

        const res = await fetch(`${OTP_API_BASE}/api/utilities/search`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            zip: form.zip,
            state: form.state,
            city: form.city,
            address: form.address,
            lat: form.lat,
            lng: form.lng,
          }),
        });

        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Failed to load utility companies.");
        }

        const utilities = data.utilities || ["OTHER PROVIDER"];
        const filtered = utilities.filter(u => u !== "I'm not sure" && u !== "OTHER PROVIDER");
        setDynamicOptions((prev) => ({
          ...prev,
          [step.key]: ["I'm not sure", ...filtered],
        }));
      } catch (err) {
        setError(err.message || "Failed to load utility companies.");
        setDynamicOptions((prev) => ({
          ...prev,
          [step.key]: ["I'm not sure", "OTHER PROVIDER"],
        }));
      } finally {
        setDynamicOptionsLoading(false);
      }
    }
  }

  function trackFunnelStep(stepKey) {
    try {
      fetch(`${OTP_API_BASE}/api/funnel/step`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          funnel: config?.slug || "",
          step: stepKey || "",
          sessionId: getVisitId(),
          zip: form.zip || "",
          state: form.state || "",
          affiliateId: form.affiliateId || "",
          source: getTrafficSource(),
        }),
      }).catch(() => {});
    } catch (_) {}
  }

  async function goNext() {
    setError("");

    const valid = validateCurrentStep();
    if (!valid) return;

    if (typeof window !== "undefined" && window.fbq) {
      window.fbq("trackCustom", "FunnelStep", {
        step: currentStep?.key || "",
        funnel: config?.slug || "",
        content_name: currentStep?.key || "",
        content_category: config?.slug || "",
      });
      window.fbq("track", "ViewContent", {
        content_name: currentStep?.key || "",
        content_category: config?.slug || "",
      });
    }

    trackFunnelStep(currentStep?.key);

    if (
      (currentStep?.type === "options" || currentStep?.type === "image-options") &&
      currentStep?.disqualifyOn?.values?.includes(form[currentStep.key])
    ) {
      if (currentStep.disqualifyOn.redirectSlug) {
        setUpsellInfo(currentStep.disqualifyOn);
        setStepIndex(allSteps.findIndex((step) => step.type === "upsell"));
      } else {
        setDisqualifyInfo({
          title: currentStep.disqualifyOn.title || "Thank You!",
          message:
            currentStep.disqualifyOn.message ||
            "We are unable to continue with this request.",
        });
        setStepIndex(allSteps.findIndex((step) => step.type === "disqualified"));
      }
      return;
    }

    // if (currentStep.key === "phone") {
    //   await sendOtp();
    //   return;
    // }

    if (currentStep.key === "phone") {
  if (submitLockRef.current) return;
  submitLockRef.current = true;
  try {
    await submitLeadWithoutOtp();
  } finally {
    submitLockRef.current = false;
  }
  return;
  }

    if (currentStep.key === "verificationCode") {
      if (submitLockRef.current) return;
      submitLockRef.current = true;
      try {
        await verifyOtpAndSubmit();
      } finally {
        submitLockRef.current = false;
      }
      return;
    }

    if (currentStep?.showAnalyzing) {
      setAnalyzing(true);
      setTimeout(() => {
        setAnalyzing(false);
        setStepIndex((prev) => prev + 1);
      }, 3000);
      return;
    }

    if (stepIndex < allSteps.length - 1) {
      setStepIndex((prev) => prev + 1);
      return;
    }

    console.log("FORM DATA:", form);
    console.log("SERVICE:", config?.heading);
  }

  function selectOption(option) {
    setError("");
    updateField(currentStep.key, option);

    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    if (isMobile) {
      setTimeout(() => goNextWithValue(currentStep.key, option), 120);
    }
  }

  async function goNextWithValue(key, value) {
    setError("");

    if (typeof window !== "undefined" && window.fbq) {
      window.fbq("trackCustom", "FunnelStep", {
        step: currentStep?.key || "",
        funnel: config?.slug || "",
        content_name: currentStep?.key || "",
        content_category: config?.slug || "",
      });
      window.fbq("track", "ViewContent", {
        content_name: currentStep?.key || "",
        content_category: config?.slug || "",
      });
    }

    trackFunnelStep(currentStep?.key);

    const updatedForm = { ...form, [key]: value };

    if (
      (currentStep?.type === "options" || currentStep?.type === "image-options") &&
      currentStep?.disqualifyOn?.values?.includes(value)
    ) {
      if (currentStep.disqualifyOn.redirectSlug) {
        setUpsellInfo(currentStep.disqualifyOn);
        setStepIndex(allSteps.findIndex((step) => step.type === "upsell"));
      } else {
        setDisqualifyInfo({
          title: currentStep.disqualifyOn.title || "Thank You!",
          message: currentStep.disqualifyOn.message || "We are unable to continue with this request.",
        });
        setStepIndex(allSteps.findIndex((step) => step.type === "disqualified"));
      }
      return;
    }

    setStepIndex((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleRegularInputChange(e) {
    const value = e.target.value;

    setError("");
    setOtpInfo("");

    if (currentStep?.key === "phone") {
      const formatted = formatPhoneDisplay(value);
      setForm((prev) => ({
        ...prev,
        phone: formatted,
        phoneVerified: false,
        verificationToken: "",
        verificationCode: "",
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [currentStep.key]: value,
    }));
  }

  function handleAddressChange(e) {
    const value = e.target.value;

    setError("");
    setForm((prev) => ({
      ...prev,
      address: value,
      city: "",
      state: "",
      lat: "",
      lng: "",
      addressValidated: false,
    }));
  }

  function handleRangeChange(e) {
    setError("");
    updateField(currentStep.key, Number(e.target.value));
  }

  function handleSelectChoose(option) {
    setError("");
    updateField(currentStep.key, option);
    setSelectSearch(option);
    setSelectOpen(false);
  }

  useEffect(() => {
    setSelectSearch("");
    setSelectOpen(currentStep?.type === "select");
  }, [stepIndex, currentStep?.type]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 20;

    const pollTrackingFields = () => {
      if (cancelled) return;

      syncTrackingFieldsToRecorder();
      attempts += 1;

      const hasTrustedForm = !!getTrustedFormCertUrl();
      const hasJornaya = !!getJornayaLeadId();

      if ((hasTrustedForm && hasJornaya) || attempts >= maxAttempts) return;

      setTimeout(pollTrackingFields, 500);
    };

    pollTrackingFields();

    const onStorage = () => syncTrackingFieldsToRecorder();
    window.addEventListener("storage", onStorage);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {},
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      }
    );
  }, []);

  useEffect(() => {
    if (!currentStep) return;
    if (currentStep.type !== "select") return;
    if (!currentStep.dynamicOptionsFrom) return;

    loadDynamicOptions(currentStep);
  }, [stepIndex, form.zip, form.state, form.city]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (currentStep?.type !== "thankyou") return;

    const timer = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("recorder:finalize", {
          detail: { reason: "thank-you-step" },
        })
      );
    }, 800);

    return () => clearTimeout(timer);
  }, [currentStep]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (currentStep?.key !== "address") return;
    if (!window.google?.maps?.places) return;
    if (!addressInputRef.current) return;



    const autocomplete = new window.google.maps.places.Autocomplete(
      addressInputRef.current,
      {
        types: ["address"],
        componentRestrictions: { country: "us" },
        fields: ["formatted_address", "address_components", "geometry"],
      }
    );

    if (userCoords && window.google?.maps?.Circle) {
      const circle = new window.google.maps.Circle({
        center: userCoords,
        radius: 50000,
      });

      const bounds = circle.getBounds();
      if (bounds) autocomplete.setBounds(bounds);
    }

    const listener = autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      const parts = extractAddressParts(place);

      const lat = place?.geometry?.location?.lat?.();
      const lng = place?.geometry?.location?.lng?.();

      const isValidSelection = !!(
        place?.formatted_address &&
        parts.street &&
        parts.city &&
        parts.state &&
        parts.zip &&
        lat &&
        lng
      );

      setForm((prev) => ({
        ...prev,
        address: place?.formatted_address || prev.address,
        city: parts.city,
        state: parts.state,
        zip: parts.zip || prev.zip,
        lat: lat || "",
        lng: lng || "",
        addressValidated: isValidSelection,
      }));

      setError(
        isValidSelection
          ? ""
          : "Please choose a full street address from the dropdown."
      );
    });

    autocompleteRef.current = autocomplete;
    autocompleteListenerRef.current = listener;

   return () => {
  try {
    if (autocompleteListenerRef.current?.remove) {
      autocompleteListenerRef.current.remove();
      autocompleteListenerRef.current = null;
    }



    autocompleteRef.current = null;
  } catch (err) {
    console.warn("Autocomplete cleanup error:", err);
  }
};
  }, [currentStep, userCoords]);

  useEffect(() => {
    const handlePopState = () => {
      window.location.href = "/";
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  if (!currentStep) return null;
  if (currentStep.type === "thankyou") {
    return <ThankYouScreen config={config} form={form} />;
  }

  const currentValue = String(form[currentStep.key] || "").trim();

  let nextDisabled = false;

  if (currentStep.fields) {
    nextDisabled = currentStep.fields.some((field) => !String(form[field.key] || "").trim());
  } else if (currentStep.type === "options" || currentStep.type === "select") {
    nextDisabled = !currentValue;
  } else if (currentStep.type === "range") {
    nextDisabled = false;
  } else if (isZipStep) {
    nextDisabled = !isValidZip(form.zip);
  } else if (isAddressStep) {
    nextDisabled = !form.addressValidated;
  } else if (isPhoneStep) {
    nextDisabled = !currentValue || otpSending;
  } else if (isVerificationStep) {
    nextDisabled = !/^\d{6}$/.test(currentValue) || otpVerifying;
  } else {
    nextDisabled = !currentValue;
  }

  // let nextLabel = "Next ›";
  // if (isPhoneStep) nextLabel = otpSending ? "Sending..." : "Send Code ›";
  // if (isVerificationStep) {
  //   nextLabel = otpVerifying ? "Verifying..." : "Verify & Submit";
  // }

  let nextLabel = "Next ›";

if (isPhoneStep) {
  nextLabel = PHONE_VERIFICATION_ENABLED
    ? (otpSending ? "Sending..." : "Send Code ›")
    : (otpVerifying ? "Submitting..." : "Submit");
}

if (isVerificationStep) {
  nextLabel = otpVerifying ? "Verifying..." : "Verify & Submit";
}

if (currentStep?.nextLabel) {
  nextLabel = currentStep.nextLabel;
}

  const rangePrefix =
    currentStep.type === "range" ? currentStep.prefix || "" : "";
  const rangeSuffix =
    currentStep.type === "range" ? currentStep.suffix || "" : "";

  const stateLabel = config?.userState ? `${config.userState} ` : "";
  const withState = (text) => text?.replace?.(/\{state\}\s*/g, stateLabel) ?? text;

  const isUpsellStep = currentStep?.type === "upsell";
  const activeHeading = isUpsellStep ? "" : withState(currentStep?.pageHeading ?? config?.heading);
  const activeDescription = isUpsellStep ? null : withState(currentStep?.pageDescription !== undefined ? currentStep.pageDescription : config?.description);
  const activeSubtitle = isUpsellStep ? "" : withState(currentStep?.pageSubtitle !== undefined ? currentStep.pageSubtitle : (config?.subtitle !== undefined ? config.subtitle : "It only takes 30 seconds."));

  return (
    <>
      <h1 className={`funnel-title${config?.titleClassName ? ` ${config.titleClassName}` : ""}`}>{activeHeading}</h1>
      {activeDescription && <p className="funnel-description">{activeDescription}</p>}
      <p className="funnel-subtitle">{activeSubtitle}</p>
    <form
  className={`funnel-card${config?.noCardBorder ? " funnel-card-no-border" : ""}`}
  onSubmit={(e) => {
    e.preventDefault();
    goNext();
  }}
>

      <input type="hidden" name="leadid_token" id="leadid_token" />
      <input type="hidden" name="universal_leadid" id="universal_leadid" />
      <input type="text" name="website" id="website" value="" onChange={() => {}} autoComplete="off" tabIndex="-1" aria-hidden="true" style={{opacity:0,position:"absolute",top:0,left:0,height:0,width:0,zIndex:-1,pointerEvents:"none"}} />

      {config?.showStepLogo && (
        <div className="step-logo">
          <div className="rw-logo">
            <span className="rw-logo-badge">RW</span>
            <div className="rw-logo-text">
              <span className="rw-logo-top">REMODEL</span>
              <span className="rw-logo-bottom">WIZ</span>
            </div>
          </div>
        </div>
      )}

      <div className="progress-shell">
        <div
          className="progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>


      <div className="funnel-inner">
        {analyzing ? (
          <div className="analyzing-wrap">
            <div className="analyzing-spinner" />
            <p className="analyzing-text">{currentStep?.analyzingText || "Analyzing your roof..."}</p>
          </div>
        ) : (
        <>
        {currentStep.banner && (
          <div className="step-banner">{currentStep.banner}</div>
        )}

        {currentStep.stepHeading && (
          <div className="step-heading">{currentStep.stepHeading}</div>
        )}

        {currentStep.type !== "thankyou" && currentStep.type !== "disqualified" && (
          <>
            <h2 className={`question-title${currentStep.titleClassName ? ` ${currentStep.titleClassName}` : ""}`}>{withState(currentStep.title)}</h2>
            {currentStep.description && (
              <p className="question-description">{currentStep.description}</p>
            )}
          </>
        )}


        {currentStep.type === "disqualified" && (
          <div className="thankyou-step">
            <div className="thankyou-icon">✓</div>

            <h3 className="thankyou-title">{disqualifyInfo.title}</h3>

            <p className="thankyou-text">{disqualifyInfo.message}</p>
          </div>
        )}

        {currentStep.type === "upsell" && upsellInfo && (
          <div className="upsell-step">
            {upsellInfo.badge && (
              <div className="upsell-badge">{upsellInfo.badge}</div>
            )}
            <h2 className="upsell-title">{upsellInfo.title}</h2>
            <p className="upsell-body">{upsellInfo.message}</p>
            {upsellInfo.bullets && (
              <ul className="upsell-bullets">
                {upsellInfo.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="next-btn upsell-cta"
              onClick={() => { window.location.href = `/${upsellInfo.redirectSlug}`; }}
            >
              {upsellInfo.ctaLabel || "Continue →"}
            </button>
          </div>
        )}

        {currentStep.type === "image-options" && (
          <>
            {currentStep.subtitle && (
              <p className="image-options-subtitle">{currentStep.subtitle}</p>
            )}
            <div className="image-options-grid">
              {currentStep.options.map((option) => {
                const selected = form[currentStep.key] === option.label;
                return (
                  <button
                    key={option.label}
                    type="button"
                    className={`image-option-card ${selected ? "selected" : ""}`}
                    onClick={() => selectOption(option.label)}
                  >
                    <div className="image-option-img-wrap">
                      {option.image ? (
                        <Image
                          src={option.image}
                          alt={option.label}
                          className="image-option-img"
                          width={300}
                          height={200}
                          loading="lazy"
                        />
                      ) : (
                        <div className="image-option-icon">{option.icon}</div>
                      )}
                    </div>
                    <span className="radio-circle">{selected ? "◉" : "○"}</span>
                    <span className="image-option-label">{option.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="nav-row">
              {stepIndex > 0 ? (
                <button type="button" className="back-btn" onClick={goBack}>
                  ‹ Back
                </button>
              ) : (
                <div />
              )}
              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {currentStep.type === "options" && (
          <>
            <div
              className={`options-grid ${
                currentStep.layout === "stack"
                  ? "stack-options"
                  : currentStep.options.length <= 3
                  ? "three-options"
                  : "six-options"
              }`}
            >
              {currentStep.options.map((option) => {
                const optionLabel = typeof option === "object" ? option.label : option;
                const optionValue = typeof option === "object" ? option.value : option;
                const selected = form[currentStep.key] === optionValue;

                return (
                  <button
                    key={optionValue}
                    type="button"
                    className={`option-btn ${selected ? "selected" : ""}`}
                    onClick={() => selectOption(optionValue)}
                  >
                    <span className="radio-circle">{selected ? "◉" : "○"}</span>
                    <span>{optionLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="nav-row">
              {stepIndex > 0 ? (
                <button type="button" className="back-btn" onClick={goBack}>
                  ‹ Back
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
                data-rec-finalize={isVerificationStep ? "true" : undefined}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {currentStep.type === "range" && (
          <>
            <div className="range-value-display">
              {(() => {
                const val = Number(form[currentStep.key] || currentStep.defaultValue || 0);
                const isMax = currentStep.maxLabel && val >= (currentStep.max ?? 1000);
                return isMax ? currentStep.maxLabel : `${rangePrefix}${val.toLocaleString()}${rangeSuffix}`;
              })()}
            </div>

            <input
              type="range"
              min={currentStep.min ?? 0}
              max={currentStep.max ?? 1000}
              step={currentStep.step ?? 1}
              value={form[currentStep.key] || currentStep.defaultValue || 0}
              onChange={handleRangeChange}
              className="bill-range"
            />

            {currentStep.markers && (
              <div className="range-markers">
                {currentStep.markers.map((m, i) => {
                  const min = currentStep.min ?? 0;
                  const max = currentStep.max ?? 1000;
                  const pct = ((m - min) / (max - min)) * 100;
                  const label = i === currentStep.markers.length - 1 && currentStep.maxLabel
                    ? currentStep.maxLabel
                    : `$${m}`;
                  return (
                    <span key={i} style={{ left: `calc(${pct}% - ${pct * 0.16}px)` }}>
                      {label}
                    </span>
                  );
                })}
              </div>
            )}


            <div className="nav-row">
              <button type="button" className="back-btn" onClick={goBack}>
                ‹ Back
              </button>

              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {currentStep.type === "select" && (
          <>
            <div className="custom-select-wrap">
              <button
                type="button"
                className="select-selected"
                onClick={() => setSelectOpen((prev) => !prev)}
              >
                {form[currentStep.key] || currentStep.placeholder || "Select one"}
              </button>

              <input
                className="select-search-input"
                value={selectSearch}
                onChange={(e) => setSelectSearch(e.target.value)}
                placeholder={currentStep.searchPlaceholder || "Search..."}
              />

              {dynamicOptionsLoading && (
                <div className="address-help">Loading utility companies...</div>
              )}

              {selectOpen && (
                <div className="select-options-box">
                  {filteredSelectOptions.map((option) => {
                    const selected = form[currentStep.key] === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`select-option-item ${
                          selected ? "active" : ""
                        }`}
                        onClick={() => handleSelectChoose(option)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="nav-row">
              <button type="button" className="back-btn" onClick={goBack}>
                ‹ Back
              </button>

              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {currentStep.type === "input" && currentStep.fields && (
          <>
            <div className="dual-input-row">
              {currentStep.fields.map((field) => (
                <input
                  key={field.key}
                  className="text-input"
                  value={form[field.key] || ""}
                  placeholder={field.placeholder}
                  onChange={(e) => {
                    setError("");
                    updateField(field.key, e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      goNext();
                    }
                  }}
                />
              ))}
            </div>

            <div className="nav-row">
              {stepIndex > 0 ? (
                <button type="button" className="back-btn" onClick={goBack}>
                  ‹ Back
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {currentStep.type === "input" && !currentStep.fields && !isAddressStep && (
          <>
            <input
              className="text-input"
              value={form[currentStep.key]}
              placeholder={currentStep.placeholder}
              onChange={handleRegularInputChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  goNext();
                }
              }}
            />

            {isZipStep && form.zip && !isValidZip(form.zip) && (
              <div className="address-help error-text">
                Enter ZIP like 12345 or 12345-6789.
              </div>
            )}

            {isPhoneStep && (
              <div className="address-help consent-copy">
                By clicking Submit, I agree to the{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer">
                  Terms Of Use
                </a>{" "}
                and{" "}
                <a
                  href="/privacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Privacy Policy
                </a>{" "}
                and authorize up to{" "}
                <a
                  href="/marketing-partners"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  4 home improvement companies, their contractors and partners
                </a>{" "}
                to contact me with offers about home improvement products or
                services by telephone calls, emails, artificial voice, and
                pre-recorded/text messages, using an automated telephone
                technology, to the number and email I provided above, even if my
                number is a mobile number or is currently listed on any state,
                federal or corporate Do Not Call list. I understand that my
                consent here is not a condition of purchase of any goods or
                services. Message and data rates may apply.{" "}
                <a
                  href="/privacy-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  California Residents
                </a>
                . (or{" "}
                <a
                  href="/do-not-sell-my-personal-information"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Do Not Contact
                </a>
                ).
              </div>
            )}

            {isVerificationStep && otpInfo && (
              <div className="address-help">{otpInfo}</div>
            )}

            <div className={`nav-row${stepIndex === 0 ? " nav-row-centered" : ""}`}>
              {stepIndex > 0 && (
                <button type="button" className="back-btn" onClick={goBack}>
                  ‹ Back
                </button>
              )}

              <button
                type="button"
                className={`next-btn${currentStep.nextButtonClassName ? ` ${currentStep.nextButtonClassName}` : ""}`}
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>

            {currentStep.trustBadges && (
              <div className="trust-badges">
                <p className="trust-line">🔒 Takes 60 seconds &bull; No commitment required</p>
                <div className="trust-logos">
                  <div className="bbb-badge">
                    <svg viewBox="0 0 24 24" width="34" height="34" fill="#1f3c88">
                      <path d="M12 2c1.2 1.8 2.4 2.6 4 2.6-.3 1.4-1 2.2-2.2 2.7 1.4.2 2.3 1 2.7 2.4-1.6.1-2.7.7-3.5 2 1.5.6 2.2 1.7 2.3 3.3H8.7c.1-1.6.8-2.7 2.3-3.3-.8-1.3-1.9-1.9-3.5-2 .4-1.4 1.3-2.2 2.7-2.4-1.2-.5-1.9-1.3-2.2-2.7 1.6 0 2.8-.8 4-2.6z" />
                      <rect x="9.5" y="15.5" width="5" height="1.3" />
                      <rect x="8.5" y="17.2" width="7" height="1.3" />
                    </svg>
                    <span className="bbb-label">BBB</span>
                  </div>
                  <div className="google-badge">
                    <span className="google-logo">
                      <span style={{ color: "#4285F4" }}>G</span>
                      <span style={{ color: "#EA4335" }}>o</span>
                      <span style={{ color: "#FBBC05" }}>o</span>
                      <span style={{ color: "#4285F4" }}>g</span>
                      <span style={{ color: "#34A853" }}>l</span>
                      <span style={{ color: "#EA4335" }}>e</span>
                    </span>
                    <span className="google-stars">★★★★★</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {currentStep.type === "input" && isAddressStep && (
          <>
            <input
              ref={addressInputRef}
              className="text-input"
              value={form.address}
              placeholder={currentStep.placeholder || "Start typing your full address"}
              onChange={handleAddressChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            />

            <div className="address-help">
              {form.address && !form.addressValidated
                ? "Please choose a full address from the dropdown suggestions."
                : !currentStep.description && !currentStep.hideLocationHint && (userCoords
                ? "Nearby address suggestions are enabled."
                : "Allow location for faster nearby suggestions.")}
            </div>

            <div className="nav-row">
              <button type="button" className="back-btn" onClick={goBack}>
                ‹ Back
              </button>

              <button
                type="button"
                className="next-btn"
                onClick={goNext}
                disabled={nextDisabled}
              >
                {nextLabel}
              </button>
            </div>
          </>
        )}

        {error && <div className="address-help error-text">{error}</div>}
        </>
        )}
      </div>
    </form>
    </>
  );
}