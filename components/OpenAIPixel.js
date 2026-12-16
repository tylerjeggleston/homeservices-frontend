"use client";

import Script from "next/script";

// OpenAI (ChatGPT) Ads Measurement Pixel. Captures the oppref click id from ad links into the
// __oppref cookie; lead_created is sent from ServiceFunnel's fireLeadEvent.
export const OPENAI_PIXEL_ID = "S6RwjZ12xUTGBprpxTiDyj";

export default function OpenAIPixel() {
  return (
    <Script
      id="openai-pixel"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `!function(w,d,s,u){if(w.oaiq)return;var q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;var j=d.createElement(s);j.async=1;j.src=u;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(j,f);}(window,document,"script","https://bzrcdn.openai.com/sdk/oaiq.min.js");oaiq("init",{pixelId:"${OPENAI_PIXEL_ID}"});`,
      }}
    />
  );
}
